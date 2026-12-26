"use client";

import * as Y from "yjs";
import { subscribeLocalVaultSyncEvents, type VaultSyncEvent } from "@/lib/vault-sync-channel";
import {
  derivePeerKey,
  importPeerPublicKey,
  toArrayBuffer,
  type P2PIdentity,
} from "@/lib/vault-p2p/crypto";
import { VaultDocMirror } from "@/lib/vault-p2p/doc";
import {
  base64UrlToBytes,
  bytesToBase64Url,
  computeSas,
  decodePairingCode,
  encodePairingCode,
  MAX_PEERS,
  MAX_PENDING_REMOTE_BYTES,
  MAX_PENDING_REMOTE_DELTAS,
  normalizeSas,
  queryLnaPermissionSafe,
  RECONNECT_BACKOFF_BASE_MS,
  RECONNECT_BACKOFF_MAX_MS,
  SYNC_DEBOUNCE_MS,
  SYNC_INTERVAL_MS,
  type PairingPayload,
  type PairingRole,
} from "@/lib/vault-p2p/protocol";
import {
  listPinnedPeers,
  loadOrCreateIdentity,
  pinPeer,
  removePinnedPeer,
  touchPeer,
  type P2PPeerRecord,
} from "@/lib/vault-p2p/store";
import { EncryptedPeerLink, type LinkState } from "@/lib/vault-p2p/transport";

export type P2PManagerStatus = "idle" | "starting" | "ready" | "error";
export type PeerLinkStatus = "paired" | LinkState;

export interface PeerStatus {
  deviceId: string;
  deviceName: string;
  fingerprint: string;
  state: PeerLinkStatus;
  lastSyncAt: string | null;
  pendingChanges: number;
}

export interface P2PState {
  status: P2PManagerStatus;
  vaultId: string | null;
  deviceId: string | null;
  deviceName: string;
  fingerprint: string;
  peers: PeerStatus[];
  lastSyncAt: string | null;
  lastError: string | null;
  conflicts: string[];
  lnaPermission: PermissionState;
  isOnline: boolean;
}

export interface PairingSession {
  code: string;
  sas: string;
  role: PairingRole;
  peerDeviceId?: string;
  peerDeviceName?: string;
}

interface PendingPairing {
  role: PairingRole;
  link: EncryptedPeerLink;
  payload: PairingPayload;
  peerPublicRaw: Uint8Array;
  peerFingerprint: string;
  sas: string;
  localSdp: string;
}

interface PeerMessage {
  t: "hello" | "delta" | "ack";
  deviceId: string;
  vaultId: string;
  fingerprint: string;
  stateVector?: string;
  update?: string;
  appliedAt?: string;
}

const EMPTY_STATE_VECTOR = new Uint8Array([0, 0]);
const MAX_CONFLICTS_REPORTED = 20;

function initialState(): P2PState {
  return {
    status: "idle",
    vaultId: null,
    deviceId: null,
    deviceName: "This device",
    fingerprint: "",
    peers: [],
    lastSyncAt: null,
    lastError: null,
    conflicts: [],
    lnaPermission: "prompt",
    isOnline: typeof navigator === "undefined" ? true : navigator.onLine !== false,
  };
}

class VaultP2PManager {
  private state: P2PState = initialState();
  private readonly listeners = new Set<(state: P2PState) => void>();
  private identity: P2PIdentity | null = null;
  private mirror: VaultDocMirror | null = null;
  private readonly peers = new Map<string, P2PPeerRecord>();
  private readonly links = new Map<string, EncryptedPeerLink>();
  private readonly stateVectors = new Map<string, Uint8Array>();
  private readonly incomingQueues = new Map<string, Promise<void>>();
  private readonly pendingIncomingUpdates = new Map<string, Uint8Array[]>();
  private readonly pendingIncomingBytes = new Map<string, number>();
  private pendingPairing: PendingPairing | null = null;
  private unsubscribeLocal: (() => void) | null = null;
  private syncTimer: ReturnType<typeof setInterval> | null = null;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private deferredSyncTimer: ReturnType<typeof setTimeout> | null = null;
  private deferredAttempts = 0;
  private syncInFlight: Promise<void> | null = null;
  private reconcileQueue: Promise<void> = Promise.resolve();
  private draftPendingChecker: () => boolean = () => false;
  private boundOnWake: (() => void) | null = null;
  private boundOnVisibility: (() => void) | null = null;
  private boundOnOnline: (() => void) | null = null;
  private boundOnOffline: (() => void) | null = null;

  getState(): P2PState {
    return this.state;
  }

  subscribe(listener: (state: P2PState) => void): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(patch: Partial<P2PState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener(this.state);
  }

  setDraftPendingChecker(checker: () => boolean): void {
    this.draftPendingChecker = checker;
  }

  async start(vaultId: string): Promise<void> {
    if (
      this.state.vaultId === vaultId &&
      (this.state.status === "ready" || this.state.status === "starting")
    ) {
      return;
    }
    this.stop();
    this.emit({ status: "starting", vaultId, lastError: null });
    try {
      this.identity = await loadOrCreateIdentity(vaultId);
      this.mirror = await VaultDocMirror.open(vaultId, this.identity);
      const pinned = await listPinnedPeers(vaultId);
      this.peers.clear();
      for (const peer of pinned) this.peers.set(peer.deviceId, peer);
      const lnaPermission = await queryLnaPermissionSafe("local-network");

      this.unsubscribeLocal = subscribeLocalVaultSyncEvents((event) => {
        if (event.vaultId !== vaultId) return;
        this.onLocalMutation(event);
      });

      this.boundOnWake = () => {
        if (typeof navigator !== "undefined" && navigator.onLine === false) return;
        this.scheduleSync(250);
      };
      this.boundOnVisibility = () => {
        if (document.visibilityState === "visible") {
          this.boundOnWake?.();
        }
      };
      this.boundOnOnline = () => {
        this.deferredAttempts = 0;
        this.emit({ isOnline: true });
        for (const [peerId, link] of this.links) {
          if (link.isConnected()) {
            this.stateVectors.delete(peerId);
            void this.sendHelloTo(peerId);
          }
        }
        this.scheduleSync(200);
      };
      this.boundOnOffline = () => {
        this.emit({ isOnline: false });
      };
      window.addEventListener("focus", this.boundOnWake);
      window.addEventListener("online", this.boundOnOnline);
      window.addEventListener("offline", this.boundOnOffline);
      document.addEventListener("visibilitychange", this.boundOnVisibility);

      this.syncTimer = setInterval(() => {
        if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
        if (typeof navigator !== "undefined" && navigator.onLine === false) return;
        void this.syncAll();
      }, SYNC_INTERVAL_MS);

      this.emit({
        status: "ready",
        deviceId: this.identity.deviceId,
        deviceName: this.identity.deviceName,
        fingerprint: this.identity.fingerprint,
        peers: this.peerStatuses(),
        conflicts: [],
        lnaPermission,
        isOnline: typeof navigator === "undefined" ? true : navigator.onLine !== false,
      });
      this.scheduleSync(400);
    } catch (err) {
      this.emit({
        status: "error",
        lastError: err instanceof Error ? err.message : "Could not initialize device sync.",
      });
    }
  }

  stop(): void {
    this.unsubscribeLocal?.();
    this.unsubscribeLocal = null;
    if (this.syncTimer !== null) clearInterval(this.syncTimer);
    if (this.debounceTimer !== null) clearTimeout(this.debounceTimer);
    if (this.deferredSyncTimer !== null) clearTimeout(this.deferredSyncTimer);
    this.syncTimer = null;
    this.debounceTimer = null;
    this.deferredSyncTimer = null;
    if (this.boundOnWake) {
      window.removeEventListener("focus", this.boundOnWake);
      this.boundOnWake = null;
    }
    if (this.boundOnOnline) {
      window.removeEventListener("online", this.boundOnOnline);
      this.boundOnOnline = null;
    }
    if (this.boundOnOffline) {
      window.removeEventListener("offline", this.boundOnOffline);
      this.boundOnOffline = null;
    }
    if (this.boundOnVisibility) {
      document.removeEventListener("visibilitychange", this.boundOnVisibility);
      this.boundOnVisibility = null;
    }
    for (const link of this.links.values()) link.close();
    this.links.clear();
    this.pendingPairing?.link.close();
    this.pendingPairing = null;
    this.stateVectors.clear();
    this.incomingQueues.clear();
    this.pendingIncomingUpdates.clear();
    this.pendingIncomingBytes.clear();
    this.mirror?.destroy();
    this.mirror = null;
    this.identity = null;
    this.peers.clear();
    this.emit(initialState());
  }

  private peerStatuses(): PeerStatus[] {
    return Array.from(this.peers.values()).map((peer) => ({
      deviceId: peer.deviceId,
      deviceName: peer.deviceName,
      fingerprint: peer.fingerprint,
      state: this.links.get(peer.deviceId)?.currentState ?? "paired",
      lastSyncAt: peer.lastSyncAt,
      pendingChanges: this.pendingIncomingUpdates.get(peer.deviceId)?.length ?? 0,
    }));
  }

  private requireReady(): { identity: P2PIdentity; mirror: VaultDocMirror } {
    if (!this.identity || !this.mirror || this.state.status !== "ready") {
      throw new Error("Device sync is not initialized for the active vault.");
    }
    return { identity: this.identity, mirror: this.mirror };
  }

  private createLink(initialPeerDeviceId: string): EncryptedPeerLink {
    const { identity } = this.requireReady();
    // Resolve the peer ID dynamically because the initiator learns the real ID after accepting the answer.
    const link: EncryptedPeerLink = new EncryptedPeerLink(identity, initialPeerDeviceId, {
      onMessage: (payload) => {
        const peerId = link.getPeerDeviceId();
        this.enqueueIncoming(peerId, payload);
      },
      onStateChange: (nextState) => {
        const peerId = link.getPeerDeviceId();
        if (nextState === "disconnected" || nextState === "failed") {
          this.stateVectors.delete(peerId);
        }
        this.emit({ peers: this.peerStatuses() });
        if (nextState === "connected" && this.links.get(peerId)?.isConnected()) {
          void this.sendHelloTo(peerId);
          this.scheduleSync(150);
        }
      },
    });
    return link;
  }

  /** Step 1 (initiator): generate an offer code to display on the second device. */
  async createOfferCode(): Promise<PairingSession> {
    const { identity } = this.requireReady();
    this.assertPeerCapacity();
    this.pendingPairing?.link.close();
    const link = this.createLink("pending-offer");
    const localSdp = await link.createOffer();
    const payload: PairingPayload = {
      v: 1,
      role: "offer",
      vaultId: identity.vaultId,
      deviceId: identity.deviceId,
      deviceName: identity.deviceName,
      pub: bytesToBase64Url(identity.publicKeyRaw),
      sdp: localSdp,
    };
    this.pendingPairing = {
      role: "offer",
      link,
      payload,
      peerPublicRaw: new Uint8Array(),
      peerFingerprint: "",
      sas: "",
      localSdp,
    };
    return { code: encodePairingCode(payload), sas: "", role: "offer" };
  }

  /** Step 2 (joiner): consume the offer code and return an answer code + SAS. */
  async acceptOfferCode(code: string): Promise<PairingSession> {
    const { identity } = this.requireReady();
    this.assertPeerCapacity();
    const payload = decodePairingCode(code);
    if (payload.role !== "offer") {
      throw new Error(
        "You scanned an answer QR code, not an offer QR code. Open 'Pair a new device' on the first device and use 'Scan answer QR' there.",
      );
    }
    if (payload.vaultId !== identity.vaultId) {
      throw new Error("That pairing code is for a different vault.");
    }
    if (payload.deviceId === identity.deviceId) {
      throw new Error(
        "You scanned a QR code from this same browser profile. Open Threadboard on a second device (or a separate browser/private window) to pair.",
      );
    }
    const peerPub = await importPeerPublicKey(payload.pub);
    const peerFingerprint = peerPub.fingerprint;
    const existing = this.peers.get(payload.deviceId);
    if (existing && existing.fingerprint && existing.fingerprint !== peerFingerprint) {
      throw new Error("Peer identity changed; remove the saved device before re-pairing.");
    }
    const sas = await computeSas(identity.publicKeyRaw, peerPub.raw, identity.vaultId);
    this.pendingPairing?.link.close();
    const link = this.createLink(payload.deviceId);
    const localSdp = await link.acceptOffer(payload.sdp);
    const answerPayload: PairingPayload = {
      v: 1,
      role: "answer",
      vaultId: identity.vaultId,
      deviceId: identity.deviceId,
      deviceName: identity.deviceName,
      pub: bytesToBase64Url(identity.publicKeyRaw),
      sdp: localSdp,
    };
    this.pendingPairing = {
      role: "answer",
      link,
      payload: answerPayload,
      peerPublicRaw: peerPub.raw,
      peerFingerprint,
      sas,
      localSdp,
    };
    return {
      code: encodePairingCode(answerPayload),
      sas,
      role: "answer",
      peerDeviceId: payload.deviceId,
      peerDeviceName: payload.deviceName,
    };
  }

  /** Step 3 (initiator): consume the answer code and derive the SAS for confirmation. */
  async acceptAnswerCode(code: string): Promise<PairingSession> {
    const { identity } = this.requireReady();
    const pending = this.pendingPairing;
    if (!pending || pending.role !== "offer") {
      throw new Error("Generate an offer code before pasting an answer code.");
    }
    const payload = decodePairingCode(code);
    if (payload.role !== "answer") {
      throw new Error(
        "You scanned an offer QR code instead of an answer QR code. On the other device, choose 'Join another device' and scan this QR code first, then scan its answer QR code here.",
      );
    }
    if (payload.vaultId !== identity.vaultId) {
      throw new Error("That answer code is for a different vault.");
    }
    if (payload.deviceId === identity.deviceId) {
      throw new Error(
        "You scanned a QR code from this same browser profile. Open Threadboard on a second device (or a separate browser/private window) to pair.",
      );
    }
    const peerPub = await importPeerPublicKey(payload.pub);
    const existing = this.peers.get(payload.deviceId);
    if (existing && existing.fingerprint && existing.fingerprint !== peerPub.fingerprint) {
      throw new Error("Peer identity changed; remove the saved device before re-pairing.");
    }
    const sas = await computeSas(identity.publicKeyRaw, peerPub.raw, identity.vaultId);
    pending.link.setPeerDeviceId(payload.deviceId);
    await pending.link.acceptAnswer(payload.sdp);
    pending.peerPublicRaw = peerPub.raw;
    pending.peerFingerprint = peerPub.fingerprint;
    pending.sas = sas;
    pending.payload = payload;
    return {
      code: "",
      sas,
      role: "offer",
      peerDeviceId: payload.deviceId,
      peerDeviceName: payload.deviceName,
    };
  }

  /** Final step on both devices: verify the SAS out of band, then pin the peer key. */
  async confirmPairing(sas: string): Promise<void> {
    const { identity } = this.requireReady();
    const pending = this.pendingPairing;
    if (!pending) throw new Error("No pairing session is waiting for confirmation.");
    const normalized = normalizeSas(sas);
    if (!normalized || normalized !== normalizeSas(pending.sas)) {
      throw new Error("Safety code mismatch. Re-pair only after verifying the code out of band.");
    }
    this.assertPeerCapacity();
    const peerDeviceId = pending.payload.deviceId;
    const peerKey = await crypto.subtle.importKey(
      "raw",
      toArrayBuffer(pending.peerPublicRaw),
      { name: "ECDH", namedCurve: "P-256" },
      false,
      [],
    );
    const sharedKey = await derivePeerKey(identity, peerKey);
    const now = new Date().toISOString();
    const record: P2PPeerRecord = {
      deviceId: peerDeviceId,
      vaultId: identity.vaultId,
      deviceName: pending.payload.deviceName,
      fingerprint: pending.peerFingerprint,
      publicKeyRaw: pending.peerPublicRaw,
      pinnedAt: now,
      lastSeenAt: now,
      lastSyncAt: null,
    };
    await pinPeer(record);
    this.peers.set(peerDeviceId, record);
    pending.link.setSharedKey(sharedKey);
    this.links.get(peerDeviceId)?.close();
    this.links.set(peerDeviceId, pending.link);
    this.stateVectors.delete(peerDeviceId);
    this.pendingPairing = null;
    this.emit({ peers: this.peerStatuses(), lastError: null });
    if (pending.link.isConnected()) {
      void this.sendHelloTo(peerDeviceId);
    }
    this.scheduleSync(150);
  }

  cancelPairing(): void {
    this.pendingPairing?.link.close();
    this.pendingPairing = null;
  }

  private assertPeerCapacity(): void {
    if (this.peers.size >= MAX_PEERS) {
      throw new Error(`Maximum of ${MAX_PEERS} paired devices reached.`);
    }
  }

  private enqueueIncoming(peerDeviceId: string, payload: Uint8Array): void {
    const previous = this.incomingQueues.get(peerDeviceId) ?? Promise.resolve();
    const next = previous
      .catch(() => undefined)
      .then(() => this.handleIncoming(peerDeviceId, payload))
      .catch((err) => {
        this.emit({
          lastError: err instanceof Error ? err.message : "Failed to process a peer message.",
        });
      });
    this.incomingQueues.set(peerDeviceId, next);
  }

  private async handleIncoming(peerDeviceId: string, payload: Uint8Array): Promise<void> {
    const { identity, mirror } = this.requireReady();
    const peer = this.peers.get(peerDeviceId);
    if (!peer) return;
    let message: PeerMessage;
    try {
      message = JSON.parse(new TextDecoder().decode(payload)) as PeerMessage;
    } catch {
      return;
    }
    if (
      !message ||
      typeof message.t !== "string" ||
      message.deviceId !== peerDeviceId ||
      message.vaultId !== identity.vaultId ||
      message.fingerprint !== peer.fingerprint
    ) {
      return;
    }

    if (message.t === "hello") {
      if (typeof message.stateVector !== "string") return;
      const vector = base64UrlToBytes(message.stateVector);
      this.stateVectors.set(peerDeviceId, vector);
      await this.sendDeltaTo(peerDeviceId, vector);
      return;
    }
    if (message.t === "ack") {
      if (typeof message.stateVector === "string") {
        this.stateVectors.set(peerDeviceId, base64UrlToBytes(message.stateVector));
      }
      if (message.appliedAt) {
        await touchPeer(peerDeviceId, message.appliedAt);
        peer.lastSyncAt = message.appliedAt;
        this.emit({ peers: this.peerStatuses(), lastSyncAt: message.appliedAt });
      }
      return;
    }
    if (message.t === "delta") {
      if (typeof message.update !== "string") return;
      if (typeof message.stateVector === "string") {
        this.stateVectors.set(peerDeviceId, base64UrlToBytes(message.stateVector));
      }
      const update = base64UrlToBytes(message.update);
      if (update.byteLength < 2 || update.byteLength > 25 * 1024 * 1024) return;
      if (this.draftPendingChecker()) {
        this.queuePendingIncomingUpdate(peerDeviceId, update);
        this.deferSync();
        return;
      }
      await this.applyQueuedAndCurrentUpdate(peerDeviceId, mirror, peer, update);
    }
  }

  private queuePendingIncomingUpdate(peerDeviceId: string, update: Uint8Array): void {
    const queue = this.pendingIncomingUpdates.get(peerDeviceId) ?? [];
    const currentBytes = this.pendingIncomingBytes.get(peerDeviceId) ?? 0;
    if (currentBytes + update.byteLength > MAX_PENDING_REMOTE_BYTES) {
      // Compact existing queued updates to keep memory bounded under bursty edits while typing.
      if (queue.length > 1) {
        const merged = Y.mergeUpdates(queue);
        if (merged.byteLength + update.byteLength <= MAX_PENDING_REMOTE_BYTES) {
          this.pendingIncomingUpdates.set(peerDeviceId, [merged, update]);
          this.pendingIncomingBytes.set(peerDeviceId, merged.byteLength + update.byteLength);
          this.emit({ peers: this.peerStatuses() });
        }
      }
      return;
    }
    if (queue.length >= MAX_PENDING_REMOTE_DELTAS) {
      const merged = Y.mergeUpdates(queue);
      queue.length = 0;
      queue.push(merged);
      this.pendingIncomingBytes.set(peerDeviceId, merged.byteLength);
    }
    queue.push(update);
    this.pendingIncomingUpdates.set(peerDeviceId, queue);
    this.pendingIncomingBytes.set(
      peerDeviceId,
      (this.pendingIncomingBytes.get(peerDeviceId) ?? 0) + update.byteLength,
    );
    this.emit({ peers: this.peerStatuses() });
  }

  private async applyQueuedAndCurrentUpdate(
    peerDeviceId: string,
    mirror: VaultDocMirror,
    peer: P2PPeerRecord,
    current?: Uint8Array,
  ): Promise<void> {
    const queued = this.pendingIncomingUpdates.get(peerDeviceId) ?? [];
    this.pendingIncomingUpdates.delete(peerDeviceId);
    this.pendingIncomingBytes.delete(peerDeviceId);
    const updates = current ? [...queued, current] : queued;
    if (updates.length === 0) return;
    const merged = updates.length === 1 ? updates[0] : Y.mergeUpdates(updates);
    const result = await mirror.applyRemoteUpdate(merged, peerDeviceId);
    const now = new Date().toISOString();
    if (result.conflicts.length > 0) {
      this.emit({
        conflicts: Array.from(new Set([...this.state.conflicts, ...result.conflicts])).slice(
          0,
          MAX_CONFLICTS_REPORTED,
        ),
      });
    }
    await touchPeer(peerDeviceId, now);
    peer.lastSyncAt = now;
    this.emit({ peers: this.peerStatuses(), lastSyncAt: now });
    await this.sendAckTo(peerDeviceId);
  }

  private async sendHelloTo(peerDeviceId: string): Promise<void> {
    const { identity, mirror } = this.requireReady();
    const link = this.links.get(peerDeviceId);
    if (!link?.isConnected()) return;
    await link.send(
      new TextEncoder().encode(
        JSON.stringify({
          t: "hello",
          deviceId: identity.deviceId,
          vaultId: identity.vaultId,
          fingerprint: identity.fingerprint,
          stateVector: bytesToBase64Url(mirror.encodeStateVector()),
        } satisfies PeerMessage),
      ),
    );
  }

  private async sendDeltaTo(peerDeviceId: string, vector: Uint8Array): Promise<void> {
    const { identity, mirror } = this.requireReady();
    const link = this.links.get(peerDeviceId);
    if (!link?.isConnected()) return;
    const delta = mirror.encodeDelta(vector);
    if (delta.byteLength > 2) {
      await link.send(
        new TextEncoder().encode(
          JSON.stringify({
            t: "delta",
            deviceId: identity.deviceId,
            vaultId: identity.vaultId,
            fingerprint: identity.fingerprint,
            stateVector: bytesToBase64Url(mirror.encodeStateVector()),
            update: bytesToBase64Url(delta),
          } satisfies PeerMessage),
        ),
      );
    }
  }

  private async sendAckTo(peerDeviceId: string): Promise<void> {
    const { identity, mirror } = this.requireReady();
    const link = this.links.get(peerDeviceId);
    if (!link?.isConnected()) return;
    await link.send(
      new TextEncoder().encode(
        JSON.stringify({
          t: "ack",
          deviceId: identity.deviceId,
          vaultId: identity.vaultId,
          fingerprint: identity.fingerprint,
          stateVector: bytesToBase64Url(mirror.encodeStateVector()),
          appliedAt: new Date().toISOString(),
        } satisfies PeerMessage),
      ),
    );
  }

  private enqueueReconcile(event?: VaultSyncEvent): Promise<void> {
    const next = this.reconcileQueue
      .catch(() => undefined)
      .then(async () => {
        if (!this.mirror) return;
        await this.mirror.reconcileFromDisk(event);
      })
      .catch((err) => {
        this.emit({
          lastError:
            err instanceof Error ? err.message : "Failed to reconcile local vault changes.",
        });
      });
    this.reconcileQueue = next;
    return next;
  }

  private onLocalMutation(event: VaultSyncEvent): void {
    if (event.source === "p2p") return;
    void this.enqueueReconcile(event);
    this.scheduleSync(SYNC_DEBOUNCE_MS);
  }

  private scheduleSync(delayMs: number): void {
    if (this.debounceTimer !== null) clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      void this.syncAll();
    }, delayMs);
  }

  private deferSync(): void {
    if (this.deferredSyncTimer !== null) return;
    this.deferredAttempts++;
    if (this.deferredAttempts > 10) return;
    this.deferredSyncTimer = setTimeout(() => {
      this.deferredSyncTimer = null;
      void this.syncAll();
    }, 1000);
  }

  /** Single-flight, bounded-concurrency delta exchange with all connected peers. */
  async syncAll(): Promise<void> {
    if (this.syncInFlight) return this.syncInFlight;
    this.syncInFlight = (async () => {
      try {
        const { mirror } = this.requireReady();
        if (this.draftPendingChecker()) {
          this.deferSync();
          return;
        }
        this.deferredAttempts = 0;

        // Flush any remote deltas that arrived while the user was actively typing.
        for (const peerId of Array.from(this.pendingIncomingUpdates.keys())) {
          const peer = this.peers.get(peerId);
          if (!peer) {
            this.pendingIncomingUpdates.delete(peerId);
            this.pendingIncomingBytes.delete(peerId);
            continue;
          }
          await this.applyQueuedAndCurrentUpdate(peerId, mirror, peer);
        }

        await this.enqueueReconcile();

        if (typeof navigator !== "undefined" && navigator.onLine === false) return;
        const connected = Array.from(this.links.entries()).filter(([, link]) => link.isConnected());
        let index = 0;
        const workers = Array.from({ length: Math.min(4, connected.length) }, async () => {
          while (index < connected.length) {
            const [peerId] = connected[index++];
            const vector = this.stateVectors.get(peerId) ?? EMPTY_STATE_VECTOR;
            try {
              await this.sendDeltaTo(peerId, vector);
            } catch {
              // Transient transfer failures retry on the next periodic/focus sync.
            }
          }
        });
        await Promise.all(workers);
      } catch {
        // Manager not ready; no background error noise.
      }
    })().finally(() => {
      this.syncInFlight = null;
    });
    return this.syncInFlight;
  }

  async removePeer(deviceId: string): Promise<void> {
    this.links.get(deviceId)?.close();
    this.links.delete(deviceId);
    this.stateVectors.delete(deviceId);
    this.incomingQueues.delete(deviceId);
    this.pendingIncomingUpdates.delete(deviceId);
    this.pendingIncomingBytes.delete(deviceId);
    await removePinnedPeer(deviceId);
    this.peers.delete(deviceId);
    this.emit({ peers: this.peerStatuses() });
  }

  async refreshLnaPermission(): Promise<PermissionState> {
    const permission = await queryLnaPermissionSafe("local-network");
    this.emit({ lnaPermission: permission });
    return permission;
  }

  getReconnectBackoffMs(attempt: number): number {
    return Math.min(RECONNECT_BACKOFF_MAX_MS, RECONNECT_BACKOFF_BASE_MS * 2 ** attempt);
  }
}

export const vaultP2P = new VaultP2PManager();
