"use client";

import {
  buildChunkAad,
  openChunk,
  sealChunk,
  type P2PIdentity,
} from "@/lib/vault-p2p/crypto";
import {
  base64UrlToBytes,
  bytesToBase64Url,
  CHUNK_SIZE,
  ICE_GATHER_TIMEOUT_MS,
  MAX_BUFFERED_BYTES,
  MAX_IN_FLIGHT_MESSAGES,
  MAX_MESSAGE_BYTES,
  MAX_SEND_RETRIES,
  MESSAGE_TIMEOUT_MS,
  P2P_DATA_CHANNEL_LABEL,
  PROTOCOL_INFO,
} from "@/lib/vault-p2p/protocol";

export type LinkState = "connecting" | "connected" | "disconnected" | "failed";

export interface PeerLinkCallbacks {
  onMessage: (payload: Uint8Array) => void;
  onStateChange: (state: LinkState) => void;
}

interface FrameHeader {
  id: string;
  index: number;
  count: number;
  size: number;
  iv: string;
}

interface IncomingMessage {
  id: string;
  count: number;
  size: number;
  chunks: Array<{ iv: Uint8Array; ciphertext: Uint8Array } | undefined>;
  received: number;
  createdAt: number;
}

const MAX_HEADER_BYTES = 512;
const MAX_COMPLETED_IDS = 500;
const MAX_RATE_WINDOW_MS = 1000;
const MAX_MESSAGES_PER_WINDOW = 120;
const MAX_BYTES_PER_WINDOW = 32 * 1024 * 1024;
const MAX_INCOMING_AGE_MS = 60000;

function waitForIceGathering(pc: RTCPeerConnection, timeoutMs: number): Promise<void> {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      pc.removeEventListener("icegatheringstatechange", onChange);
      clearTimeout(timer);
      resolve();
    };
    const onChange = () => {
      if (pc.iceGatheringState === "complete") finish();
    };
    const timer = setTimeout(finish, timeoutMs);
    pc.addEventListener("icegatheringstatechange", onChange);
  });
}

function nextMessageId(): string {
  return typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

/** Authenticated, chunked, backpressure-aware message transport over one WebRTC DataChannel. */
export class EncryptedPeerLink {
  private readonly pc: RTCPeerConnection;
  private readonly identity: P2PIdentity;
  private peerDeviceId: string;
  private readonly callbacks: PeerLinkCallbacks;
  private channel: RTCDataChannel | null = null;
  private sharedKey: CryptoKey | null = null;
  private openWaiters: Array<() => void> = [];
  private inFlight = 0;
  private incoming = new Map<string, IncomingMessage>();
  private completedIds = new Set<string>();
  private rateWindowStart = 0;
  private rateMessageCount = 0;
  private rateByteCount = 0;
  private state: LinkState = "connecting";
  private closed = false;

  constructor(
    identity: P2PIdentity,
    peerDeviceId: string,
    callbacks: PeerLinkCallbacks,
  ) {
    this.identity = identity;
    this.peerDeviceId = peerDeviceId;
    this.callbacks = callbacks;
    this.pc = new RTCPeerConnection({ iceServers: [] });
    this.pc.addEventListener("connectionstatechange", () => {
      const next: LinkState =
        this.closed
          ? "failed"
          : this.pc.connectionState === "connected"
            ? "connected"
            : this.pc.connectionState === "failed"
              ? "failed"
              : "disconnected";
      if (next !== this.state) {
        this.state = next;
        this.callbacks.onStateChange(next);
      }
    });
    this.pc.addEventListener("datachannel", (event) => {
      this.attachChannel(event.channel);
    });
  }

  setSharedKey(key: CryptoKey): void {
    this.sharedKey = key;
  }

  /** Set once the initiator learns the peer's real device ID from the answer code. */
  setPeerDeviceId(peerDeviceId: string): void {
    if (this.isConnected()) throw new Error("Cannot change peer ID on an active link.");
    this.peerDeviceId = peerDeviceId;
  }

  getPeerDeviceId(): string {
    return this.peerDeviceId;
  }

  get currentState(): LinkState {
    return this.state;
  }

  isConnected(): boolean {
    return !this.closed && this.channel?.readyState === "open" && this.sharedKey !== null;
  }

  private attachChannel(channel: RTCDataChannel): void {
    if (this.channel && this.channel !== channel) {
      this.channel.close();
    }
    this.channel = channel;
    channel.binaryType = "arraybuffer";
    channel.bufferedAmountLowThreshold = CHUNK_SIZE;
    channel.addEventListener("open", () => {
      this.state = "connected";
      this.callbacks.onStateChange("connected");
      for (const resolve of this.openWaiters.splice(0)) resolve();
    });
    channel.addEventListener("close", () => {
      if (!this.closed) {
        this.state = "disconnected";
        this.callbacks.onStateChange("disconnected");
      }
    });
    channel.addEventListener("message", (event) => {
      void this.handleFrame(event.data);
    });
    if (channel.readyState === "open") {
      this.state = "connected";
      this.callbacks.onStateChange("connected");
      for (const resolve of this.openWaiters.splice(0)) resolve();
    }
  }

  private waitForOpen(timeoutMs: number): Promise<void> {
    if (this.isConnected()) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.openWaiters = this.openWaiters.filter((fn) => fn !== done);
        reject(new Error("Peer data channel did not open in time."));
      }, timeoutMs);
      const done = () => {
        clearTimeout(timer);
        resolve();
      };
      this.openWaiters.push(done);
    });
  }

  /** Creates the data channel and returns a compressed-ready local SDP offer. */
  async createOffer(): Promise<string> {
    const channel = this.pc.createDataChannel(P2P_DATA_CHANNEL_LABEL, { ordered: true });
    this.attachChannel(channel);
    const offer = await this.pc.createOffer();
    await this.pc.setLocalDescription(offer);
    await waitForIceGathering(this.pc, ICE_GATHER_TIMEOUT_MS);
    return this.pc.localDescription?.sdp ?? offer.sdp ?? "";
  }

  /** Consumes a remote offer and returns the local SDP answer. */
  async acceptOffer(offerSdp: string): Promise<string> {
    await this.pc.setRemoteDescription({ type: "offer", sdp: offerSdp });
    const answer = await this.pc.createAnswer();
    await this.pc.setLocalDescription(answer);
    await waitForIceGathering(this.pc, ICE_GATHER_TIMEOUT_MS);
    return this.pc.localDescription?.sdp ?? answer.sdp ?? "";
  }

  /** Completes initiator-side handshake with the peer's SDP answer. */
  async acceptAnswer(answerSdp: string): Promise<void> {
    await this.pc.setRemoteDescription({ type: "answer", sdp: answerSdp });
    await this.waitForOpen(ICE_GATHER_TIMEOUT_MS + 5000);
  }

  private async waitForBufferDrain(): Promise<void> {
    const channel = this.channel;
    if (!channel || channel.readyState !== "open") {
      throw new Error("Peer data channel is not open.");
    }
    if (channel.bufferedAmount <= MAX_BUFFERED_BYTES) return;
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        cleanup();
        resolve();
      }, 2000);
      const onDrain = () => {
        if (channel.bufferedAmount <= MAX_BUFFERED_BYTES >> 1) {
          cleanup();
          resolve();
        }
      };
      const onClose = () => {
        cleanup();
        reject(new Error("Peer data channel closed during transfer."));
      };
      const cleanup = () => {
        clearTimeout(timer);
        channel.removeEventListener("bufferedamountlow", onDrain);
        channel.removeEventListener("close", onClose);
      };
      channel.addEventListener("bufferedamountlow", onDrain);
      channel.addEventListener("close", onClose);
      if (channel.bufferedAmount <= MAX_BUFFERED_BYTES) {
        cleanup();
        resolve();
      }
    });
  }

  private encodeFrame(header: FrameHeader, ciphertext: Uint8Array): ArrayBuffer {
    const headerBytes = new TextEncoder().encode(JSON.stringify(header));
    if (headerBytes.length > MAX_HEADER_BYTES) {
      throw new Error("Sync frame header exceeds limit.");
    }
    const frame = new Uint8Array(2 + headerBytes.length + ciphertext.length);
    frame[0] = (headerBytes.length >> 8) & 0xff;
    frame[1] = headerBytes.length & 0xff;
    frame.set(headerBytes, 2);
    frame.set(ciphertext, 2 + headerBytes.length);
    return frame.buffer;
  }

  private async sendChunk(header: FrameHeader, chunk: Uint8Array): Promise<void> {
    if (!this.sharedKey || !this.channel) throw new Error("Encrypted link is not ready.");
    const aad = buildChunkAad({
      vaultId: this.identity.vaultId,
      fromDeviceId: this.identity.deviceId,
      toDeviceId: this.peerDeviceId,
      messageId: header.id,
      index: header.index,
      count: header.count,
    });
    const { iv, ciphertext } = await sealChunk(this.sharedKey, chunk, aad);
    await this.waitForBufferDrain();
    if (this.channel.readyState !== "open" || this.closed) {
      throw new Error("Peer data channel closed during transfer.");
    }
    this.channel.send(this.encodeFrame({ ...header, iv: bytesToBase64Url(iv) }, ciphertext));
  }

  async send(payload: Uint8Array): Promise<void> {
    if (!this.isConnected() || !this.sharedKey) {
      throw new Error("Peer link is not connected.");
    }
    if (payload.byteLength > MAX_MESSAGE_BYTES) {
      throw new Error("Sync payload exceeds the 25 MB limit.");
    }
    while (this.inFlight >= MAX_IN_FLIGHT_MESSAGES) {
      await new Promise((r) => setTimeout(r, 40));
      if (this.closed || !this.isConnected()) throw new Error("Peer link closed.");
    }
    this.inFlight++;
    const messageId = nextMessageId();
    const count = Math.max(1, Math.ceil(payload.byteLength / CHUNK_SIZE));
    try {
      for (let attempt = 0; attempt <= MAX_SEND_RETRIES; attempt++) {
        let timeoutId: ReturnType<typeof setTimeout> | null = null;
        try {
          await Promise.race([
            (async () => {
              for (let index = 0; index < count; index++) {
                const start = index * CHUNK_SIZE;
                const chunk = payload.subarray(
                  start,
                  Math.min(start + CHUNK_SIZE, payload.byteLength),
                );
                await this.sendChunk(
                  { id: messageId, index, count, size: payload.byteLength, iv: "" },
                  chunk,
                );
              }
            })(),
            new Promise<never>((_, reject) => {
              timeoutId = setTimeout(
                () => reject(new Error("Peer transfer timed out.")),
                MESSAGE_TIMEOUT_MS,
              );
            }),
          ]);
          return;
        } catch (err) {
          if (attempt === MAX_SEND_RETRIES || this.closed || !this.isConnected()) throw err;
          await new Promise((r) => setTimeout(r, 200 * (attempt + 1)));
        } finally {
          if (timeoutId !== null) clearTimeout(timeoutId);
        }
      }
    } finally {
      this.inFlight--;
    }
  }

  private async handleFrame(data: unknown): Promise<void> {
    if (this.closed || !this.sharedKey) return;
    if (!(data instanceof ArrayBuffer)) return;
    const view = new Uint8Array(data);
    if (view.byteLength < 3 || view.byteLength > 2 + MAX_HEADER_BYTES + CHUNK_SIZE + 64) return;
    const headerLength = (view[0] << 8) | view[1];
    if (headerLength === 0 || headerLength > MAX_HEADER_BYTES || view.byteLength <= 2 + headerLength) {
      return;
    }
    let header: FrameHeader;
    try {
      header = JSON.parse(new TextDecoder().decode(view.subarray(2, 2 + headerLength))) as FrameHeader;
    } catch {
      return;
    }
    const maxChunks = Math.ceil(MAX_MESSAGE_BYTES / CHUNK_SIZE) + 1;
    if (
      typeof header.id !== "string" ||
      header.id.length > 64 ||
      !Number.isInteger(header.index) ||
      !Number.isInteger(header.count) ||
      !Number.isInteger(header.size) ||
      header.index < 0 ||
      header.count < 1 ||
      header.count > maxChunks ||
      header.index >= header.count ||
      header.size < 0 ||
      header.size > MAX_MESSAGE_BYTES ||
      typeof header.iv !== "string"
    ) {
      return;
    }
    let iv: Uint8Array;
    try {
      iv = base64UrlToBytes(header.iv);
    } catch {
      return;
    }
    if (iv.length !== 12) return;

    const now = Date.now();
    if (now - this.rateWindowStart > MAX_RATE_WINDOW_MS) {
      this.rateWindowStart = now;
      this.rateMessageCount = 0;
      this.rateByteCount = 0;
    }
    let message = this.incoming.get(header.id);
    if (!message) {
      if (this.completedIds.has(header.id)) return;
      for (const [id, pending] of this.incoming) {
        if (now - pending.createdAt > MAX_INCOMING_AGE_MS) {
          this.incoming.delete(id);
        }
      }
      if (this.incoming.size >= MAX_IN_FLIGHT_MESSAGES * 4) return;
      if (this.rateMessageCount >= MAX_MESSAGES_PER_WINDOW) return;
      this.rateMessageCount++;
      message = {
        id: header.id,
        count: header.count,
        size: header.size,
        chunks: new Array(header.count),
        received: 0,
        createdAt: now,
      };
      this.incoming.set(header.id, message);
    }
    if (
      message.count !== header.count ||
      message.size !== header.size ||
      now - message.createdAt > MAX_INCOMING_AGE_MS
    ) {
      this.incoming.delete(header.id);
      return;
    }
    if (message.chunks[header.index]) return;
    const ciphertext = view.subarray(2 + headerLength);
    if (this.rateByteCount + ciphertext.byteLength > MAX_BYTES_PER_WINDOW) return;
    this.rateByteCount += ciphertext.byteLength;
    message.chunks[header.index] = { iv, ciphertext };
    message.received++;
    if (message.received < message.count) return;

    this.incoming.delete(header.id);
    this.rememberCompleted(message.id);
    try {
      // AAD binds index/count, so decrypt each chunk with its exact index.
      const parts = await Promise.all(
        message.chunks.map((chunk, index) => {
          if (!chunk) throw new Error("Missing sync chunk.");
          return openChunk(
            this.sharedKey!,
            chunk.iv,
            chunk.ciphertext,
            buildChunkAad({
              vaultId: this.identity.vaultId,
              fromDeviceId: this.peerDeviceId,
              toDeviceId: this.identity.deviceId,
              messageId: message.id,
              index,
              count: message.count,
            }),
          );
        }),
      );
      const plaintext = new Uint8Array(message.size);
      let offset = 0;
      for (const part of parts) {
        plaintext.set(part, offset);
        offset += part.byteLength;
      }
      if (offset !== message.size) throw new Error("Reassembled sync message length mismatch.");
      this.callbacks.onMessage(plaintext);
    } catch {
      // Authenticated decryption failed: drop the entire message.
    }
  }

  private rememberCompleted(id: string): void {
    this.completedIds.add(id);
    if (this.completedIds.size > MAX_COMPLETED_IDS) {
      const oldest = this.completedIds.values().next().value;
      if (oldest) this.completedIds.delete(oldest);
    }
  }

  get protocolInfo(): Uint8Array {
    return PROTOCOL_INFO;
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.incoming.clear();
    this.openWaiters = [];
    this.channel?.close();
    this.pc.close();
    this.state = "failed";
    this.callbacks.onStateChange("failed");
  }
}
