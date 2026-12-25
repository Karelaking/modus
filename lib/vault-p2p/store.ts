"use client";

import { openDB, type IDBPDatabase } from "idb";
import { generateIdentity, type P2PIdentity } from "@/lib/vault-p2p/crypto";
import { P2P_DB_NAME } from "@/lib/vault-p2p/protocol";

export interface P2PPeerRecord {
  deviceId: string;
  vaultId: string;
  deviceName: string;
  fingerprint: string;
  publicKeyRaw: Uint8Array;
  pinnedAt: string;
  lastSeenAt: string;
  lastSyncAt: string | null;
}

interface StoredIdentity extends P2PIdentity {
  key: "self";
}

interface StoredMeta {
  key: string;
  value: unknown;
}

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb(): Promise<IDBPDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = openDB(P2P_DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains("identity")) {
        db.createObjectStore("identity", { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains("peers")) {
        db.createObjectStore("peers", { keyPath: "deviceId" });
      }
      if (!db.objectStoreNames.contains("meta")) {
        db.createObjectStore("meta", { keyPath: "key" });
      }
    },
    terminated() {
      dbPromise = null;
    },
  });
  return dbPromise;
}

function defaultDeviceName(): string {
  if (typeof navigator === "undefined") return "This device";
  const platform = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData
    ?.platform;
  return platform || navigator.platform || "This device";
}

export async function loadOrCreateIdentity(vaultId: string): Promise<P2PIdentity> {
  const db = await getDb();
  const existing = (await db.get("identity", "self")) as StoredIdentity | undefined;
  if (existing && existing.vaultId === vaultId && existing.keyPair?.privateKey) {
    return {
      deviceId: existing.deviceId,
      vaultId: existing.vaultId,
      deviceName: existing.deviceName,
      keyPair: existing.keyPair,
      publicKeyRaw: existing.publicKeyRaw,
      fingerprint: existing.fingerprint,
    };
  }
  const created = await generateIdentity(vaultId, defaultDeviceName());
  await db.put("identity", { ...created, key: "self" } satisfies StoredIdentity);
  return created;
}

export async function listPinnedPeers(vaultId: string): Promise<P2PPeerRecord[]> {
  const db = await getDb();
  const all = (await db.getAll("peers")) as P2PPeerRecord[];
  return all.filter((peer) => peer.vaultId === vaultId);
}

export async function pinPeer(peer: P2PPeerRecord): Promise<void> {
  const db = await getDb();
  await db.put("peers", peer);
}

export async function touchPeer(deviceId: string, lastSyncAt?: string): Promise<void> {
  const db = await getDb();
  const peer = (await db.get("peers", deviceId)) as P2PPeerRecord | undefined;
  if (!peer) return;
  await db.put("peers", {
    ...peer,
    lastSeenAt: new Date().toISOString(),
    lastSyncAt: lastSyncAt ?? peer.lastSyncAt,
  });
}

export async function removePinnedPeer(deviceId: string): Promise<void> {
  const db = await getDb();
  await db.delete("peers", deviceId);
}

async function metaKey(vaultId: string, name: string): Promise<string> {
  return `${vaultId}:${name}`;
}

export async function loadBaseHashes(vaultId: string): Promise<Record<string, string>> {
  const db = await getDb();
  const record = (await db.get("meta", await metaKey(vaultId, "baseHashes"))) as
    | StoredMeta
    | undefined;
  if (!record || !record.value || typeof record.value !== "object") return {};
  return record.value as Record<string, string>;
}

export async function saveBaseHashes(
  vaultId: string,
  hashes: Record<string, string>,
): Promise<void> {
  const db = await getDb();
  await db.put("meta", { key: await metaKey(vaultId, "baseHashes"), value: hashes });
}

export async function closeP2PDb(): Promise<void> {
  if (!dbPromise) return;
  const db = await dbPromise;
  dbPromise = null;
  db.close();
}
