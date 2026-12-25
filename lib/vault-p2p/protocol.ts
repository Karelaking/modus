"use client";

import { deflate, Inflate } from "pako";
import { computeContentSha256 } from "@/lib/vault-sync-channel";

export const P2P_PROTOCOL_VERSION = 1;
export const P2P_DATA_CHANNEL_LABEL = "modus-vault-sync-v1";
export const P2P_DB_NAME = "modus-vault-p2p-db";

/** Largest single application message (25 MB matches the vault canvas/database cap). */
export const MAX_MESSAGE_BYTES = 25 * 1024 * 1024;
export const CHUNK_SIZE = 16 * 1024;
export const MAX_BUFFERED_BYTES = 1024 * 1024;
export const MAX_IN_FLIGHT_MESSAGES = 4;
export const MAX_INCOMING_MESSAGES_PER_SEC = 60;
export const ICE_GATHER_TIMEOUT_MS = 8000;
export const MESSAGE_TIMEOUT_MS = 30000;
export const MAX_SEND_RETRIES = 2;
export const SYNC_INTERVAL_MS = 20000;
export const SYNC_DEBOUNCE_MS = 700;
export const RECONNECT_BACKOFF_BASE_MS = 5000;
export const RECONNECT_BACKOFF_MAX_MS = 60000;
export const MAX_PEERS = 8;
export const MAX_CONFLICT_COPIES_PER_SYNC = 50;
export const MAX_PAIRING_CODE_CHARS = 64 * 1024;
export const MAX_COMPRESSED_SDP_BYTES = 32 * 1024;
export const MAX_SDP_BYTES = 128 * 1024;
export const MAX_PENDING_REMOTE_DELTAS = 16;
export const MAX_PENDING_REMOTE_BYTES = 16 * 1024 * 1024;

export const PROTOCOL_INFO = new TextEncoder().encode(`modus-vault-p2p-v${P2P_PROTOCOL_VERSION}`);

export type PairingRole = "offer" | "answer";

export interface PairingPayload {
  v: typeof P2P_PROTOCOL_VERSION;
  role: PairingRole;
  vaultId: string;
  deviceId: string;
  deviceName: string;
  /** Base64url-encoded raw ECDH P-256 public key (65 bytes). */
  pub: string;
  /** Deflated + base64url-encoded SDP (keeps QR codes scannable). */
  sdp: string;
}

export interface FrameHeader {
  id: string;
  index: number;
  count: number;
  size: number;
  iv: string;
}

const BASE32_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function base64UrlToBytes(input: string): Uint8Array {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function encodePairingCode(payload: PairingPayload): string {
  const sdpBytes = deflate(new TextEncoder().encode(payload.sdp), { level: 9 });
  return `MBP1:${bytesToBase64Url(new TextEncoder().encode(JSON.stringify({ ...payload, sdp: bytesToBase64Url(sdpBytes) })))}`;
}

export function decodePairingCode(code: string): PairingPayload {
  const trimmed = code.trim();
  if (trimmed.length > MAX_PAIRING_CODE_CHARS) {
    throw new Error("Pairing code is too large.");
  }
  if (!trimmed.startsWith("MBP1:")) {
    throw new Error("Unrecognized pairing code format.");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(base64UrlToBytes(trimmed.slice(5))));
  } catch {
    throw new Error("Pairing code is corrupted or incomplete.");
  }
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Invalid pairing code payload.");
  }
  const candidate = parsed as Record<string, unknown>;
  if (
    candidate.v !== P2P_PROTOCOL_VERSION ||
    (candidate.role !== "offer" && candidate.role !== "answer") ||
    typeof candidate.vaultId !== "string" ||
    typeof candidate.deviceId !== "string" ||
    typeof candidate.deviceName !== "string" ||
    typeof candidate.pub !== "string" ||
    typeof candidate.sdp !== "string"
  ) {
    throw new Error("Incompatible or incomplete pairing code.");
  }
  let sdpBytes: Uint8Array;
  try {
    const compressed = base64UrlToBytes(candidate.sdp);
    if (compressed.byteLength === 0 || compressed.byteLength > MAX_COMPRESSED_SDP_BYTES) {
      throw new Error("Compressed SDP out of bounds.");
    }
    const inflator = new Inflate();
    // Feed in small slices so oversized zip-bomb payloads abort before allocating gigabytes.
    let produced = 0;
    const chunks: Uint8Array[] = [];
    const sliceSize = 4096;
    for (let offset = 0; offset < compressed.byteLength; offset += sliceSize) {
      const end = Math.min(offset + sliceSize, compressed.byteLength);
      inflator.push(compressed.subarray(offset, end), end === compressed.byteLength);
      if (inflator.err) throw new Error("Inflate failed.");
      const out = inflator.result;
      if (out instanceof Uint8Array && out.byteLength > 0) {
        produced += out.byteLength;
        if (produced > MAX_SDP_BYTES) throw new Error("Decompressed SDP exceeds limit.");
        chunks.push(out);
      }
    }
    sdpBytes = new Uint8Array(produced);
    let writeOffset = 0;
    for (const chunk of chunks) {
      sdpBytes.set(chunk, writeOffset);
      writeOffset += chunk.byteLength;
    }
  } catch {
    throw new Error("Pairing code SDP could not be decompressed.");
  }
  const sdp = new TextDecoder().decode(sdpBytes);
  if (!sdp.includes("v=0") || sdp.length > MAX_SDP_BYTES) {
    throw new Error("Pairing code contains an invalid session description.");
  }
  return {
    v: P2P_PROTOCOL_VERSION,
    role: candidate.role,
    vaultId: candidate.vaultId,
    deviceId: candidate.deviceId,
    deviceName: candidate.deviceName.slice(0, 48),
    pub: candidate.pub,
    sdp,
  };
}

export function normalizeSas(input: string): string {
  return input.replace(/[\s-]+/g, "").toUpperCase();
}

/** Short authentication string from both public keys; users compare it out of band. */
export async function computeSas(
  pubA: Uint8Array,
  pubB: Uint8Array,
  vaultId: string,
): Promise<string> {
  const ordered = [pubA, pubB].sort((a, b) => {
    const len = Math.min(a.length, b.length);
    for (let i = 0; i < len; i++) {
      if (a[i] !== b[i]) return a[i] - b[i];
    }
    return a.length - b.length;
  });
  const combined = new Uint8Array(
    ordered[0].length + ordered[1].length + new TextEncoder().encode(vaultId).length,
  );
  combined.set(ordered[0], 0);
  combined.set(ordered[1], ordered[0].length);
  combined.set(new TextEncoder().encode(vaultId), ordered[0].length + ordered[1].length);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", combined));
  let value = BigInt(0);
  for (let i = 0; i < 5; i++) {
    value = (value << BigInt(8)) | BigInt(digest[i]);
  }
  let chars = "";
  for (let i = 0; i < 8; i++) {
    chars += BASE32_ALPHABET[Number(value % BigInt(32))];
    value >>= BigInt(5);
  }
  return `${chars.slice(0, 4)}-${chars.slice(4)}`;
}

export function shortDeviceId(deviceId: string): string {
  return deviceId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toLowerCase() || "peer";
}

/** Stafford-style conflict copy path that stays inside the safe vault path rules. */
export function buildConflictPath(originalPath: string, peerId: string, timestamp: string): string {
  const dot = originalPath.lastIndexOf(".");
  const stem = dot > 0 ? originalPath.slice(0, dot) : originalPath;
  const ext = dot > 0 ? originalPath.slice(dot) : "";
  const stamp = timestamp.replace(/[:.]/g, "-").slice(0, 19);
  return `${stem}.conflict-${shortDeviceId(peerId)}-${stamp}${ext}`;
}

export { computeContentSha256 };

/**
 * Local Network Access permission lookup with progressive fallback for browsers that
 * do not expose the granular permission names.
 */
export async function queryLnaPermissionSafe(
  permissionName: "local-network" | "loopback-network",
): Promise<PermissionState> {
  if (typeof navigator === "undefined" || !navigator.permissions?.query) return "prompt";
  try {
    const status = await navigator.permissions.query(
      { name: permissionName } as unknown as PermissionDescriptor,
    );
    return status.state;
  } catch {
    return "prompt";
  }
}
