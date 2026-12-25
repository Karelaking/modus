"use client";

import { bytesToBase64Url, base64UrlToBytes, PROTOCOL_INFO } from "@/lib/vault-p2p/protocol";

const ECDH_PARAMS: EcKeyGenParams = { name: "ECDH", namedCurve: "P-256" };

export interface P2PIdentity {
  deviceId: string;
  vaultId: string;
  deviceName: string;
  keyPair: CryptoKeyPair;
  publicKeyRaw: Uint8Array;
  fingerprint: string;
}

export function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export async function fingerprintPublicKey(publicRaw: Uint8Array): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", toArrayBuffer(publicRaw)));
  return Array.from(digest.slice(0, 16))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function generateIdentity(vaultId: string, deviceName: string): Promise<P2PIdentity> {
  const pair = await crypto.subtle.generateKey(ECDH_PARAMS, true, ["deriveBits"]);
  const publicKeyRaw = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  const privatePkcs8 = await crypto.subtle.exportKey("pkcs8", pair.privateKey);

  const privateKey = await crypto.subtle.importKey(
    "pkcs8",
    privatePkcs8,
    ECDH_PARAMS,
    false,
    ["deriveBits"],
  );
  const publicKey = await crypto.subtle.importKey("raw", publicKeyRaw, ECDH_PARAMS, true, []);
  const fingerprint = await fingerprintPublicKey(publicKeyRaw);
  const deviceId =
    typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `dev_${Date.now().toString(36)}_${bytesToBase64Url(publicKeyRaw.slice(0, 8))}`;

  return {
    deviceId,
    vaultId,
    deviceName: deviceName.slice(0, 48),
    keyPair: { privateKey, publicKey },
    publicKeyRaw,
    fingerprint,
  };
}

export async function importPeerPublicKey(publicKeyBase64: string): Promise<{
  key: CryptoKey;
  raw: Uint8Array;
  fingerprint: string;
}> {
  const raw = base64UrlToBytes(publicKeyBase64);
  if (raw.length !== 65 || raw[0] !== 0x04) {
    throw new Error("Invalid peer public key.");
  }
  const key = await crypto.subtle.importKey("raw", toArrayBuffer(raw), ECDH_PARAMS, false, []);
  return { key, raw, fingerprint: await fingerprintPublicKey(raw) };
}

/** ECDH P-256 + HKDF-SHA256 → per-peer AES-256-GCM key bound to the vault ID. */
export async function derivePeerKey(
  identity: P2PIdentity,
  peerPublicKey: CryptoKey,
): Promise<CryptoKey> {
  const secretBits = await crypto.subtle.deriveBits(
    { name: "ECDH", public: peerPublicKey },
    identity.keyPair.privateKey,
    256,
  );
  const hkdfBase = await crypto.subtle.importKey("raw", secretBits, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: new TextEncoder().encode(identity.vaultId),
      info: PROTOCOL_INFO,
    },
    hkdfBase,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export function buildChunkAad(params: {
  vaultId: string;
  fromDeviceId: string;
  toDeviceId: string;
  messageId: string;
  index: number;
  count: number;
}): Uint8Array {
  return new TextEncoder().encode(
    [
      `modus-p2p-v1`,
      params.vaultId,
      params.fromDeviceId,
      params.toDeviceId,
      params.messageId,
      String(params.index),
      String(params.count),
    ].join("\0"),
  );
}

export async function sealChunk(
  key: CryptoKey,
  plaintext: Uint8Array,
  aad: Uint8Array,
): Promise<{ iv: Uint8Array; ciphertext: Uint8Array }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: toArrayBuffer(iv), additionalData: toArrayBuffer(aad) },
      key,
      toArrayBuffer(plaintext),
    ),
  );
  return { iv, ciphertext };
}

export async function openChunk(
  key: CryptoKey,
  iv: Uint8Array,
  ciphertext: Uint8Array,
  aad: Uint8Array,
): Promise<Uint8Array> {
  if (iv.length !== 12) throw new Error("Invalid frame IV.");
  return new Uint8Array(
    await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: toArrayBuffer(iv), additionalData: toArrayBuffer(aad) },
      key,
      toArrayBuffer(ciphertext),
    ),
  );
}
