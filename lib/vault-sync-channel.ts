"use client";

type VaultSyncEventPayload =
  | { type: "file-saved"; vaultId: string; path: string }
  | { type: "file-deleted"; vaultId: string; path: string }
  | { type: "file-renamed"; vaultId: string; oldPath: string; newPath: string }
  | { type: "folder-changed"; vaultId: string; folder: string }
  | { type: "permission-granted"; vaultId: string }
  | { type: "vault-switched"; vaultId: string };

export type VaultSyncEvent = VaultSyncEventPayload & {
  updatedAt: string;
  originTabId: string;
  /** Set when the change originated from device-to-device P2P sync. */
  source?: "p2p";
};

export type VaultSyncEventInput =
  | { type: "file-saved"; vaultId: string; path: string; updatedAt?: string; source?: "p2p" }
  | { type: "file-deleted"; vaultId: string; path: string; updatedAt?: string; source?: "p2p" }
  | {
      type: "file-renamed";
      vaultId: string;
      oldPath: string;
      newPath: string;
      updatedAt?: string;
      source?: "p2p";
    }
  | { type: "folder-changed"; vaultId: string; folder: string; updatedAt?: string; source?: "p2p" }
  | { type: "permission-granted"; vaultId: string; updatedAt?: string; source?: "p2p" }
  | { type: "vault-switched"; vaultId: string; updatedAt?: string; source?: "p2p" };

const CHANNEL_NAME = "modus-vault-sync";

const TAB_ID =
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

let sharedChannel: BroadcastChannel | null = null;
const localListeners = new Set<(event: VaultSyncEvent) => void>();

/** Subscribes to vault mutations published by this tab (including P2P-applied changes). */
export function subscribeLocalVaultSyncEvents(
  handler: (event: VaultSyncEvent) => void,
): () => void {
  localListeners.add(handler);
  return () => {
    localListeners.delete(handler);
  };
}

function getChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return null;
  }
  if (!sharedChannel) {
    try {
      sharedChannel = new BroadcastChannel(CHANNEL_NAME);
    } catch {
      return null;
    }
  }
  return sharedChannel;
}

/** Broadcasts a vault mutation to all other open tabs on the same origin. */
export function publishVaultSyncEvent(event: VaultSyncEventInput): void {
  const channel = getChannel();
  if (!channel) return;
  const payload = {
    ...event,
    updatedAt: event.updatedAt ?? new Date().toISOString(),
    originTabId: TAB_ID,
  } as VaultSyncEvent;
  try {
    channel.postMessage(payload);
  } catch {
    // Non-fatal if channel is closing or blocked
  }
  for (const listener of localListeners) {
    try {
      listener(payload);
    } catch {
      // Listener failures must not break vault writes
    }
  }
}

/** Subscribes to vault mutation events originating from *other* tabs. */
export function subscribeVaultSyncEvents(handler: (event: VaultSyncEvent) => void): () => void {
  const channel = getChannel();
  if (!channel) return () => {};

  const onMessage = (msg: MessageEvent<unknown>) => {
    const data = msg.data as Partial<VaultSyncEvent> | null;
    if (!data || typeof data !== "object" || typeof data.type !== "string") return;
    if (typeof data.vaultId !== "string" || !data.vaultId) return;
    if (data.originTabId === TAB_ID) return;
    handler(data as VaultSyncEvent);
  };

  channel.addEventListener("message", onMessage);
  return () => {
    channel.removeEventListener("message", onMessage);
  };
}

// ---------------------------------------------------------------------------
// Bidirectional Sync Manifest Helpers (ready for future LAN Wi-Fi WebRTC sync)
// ---------------------------------------------------------------------------

export interface VaultManifestEntry {
  path: string;
  updatedAt: string;
  size: number;
  hash: string;
}

export interface VaultManifestDiff {
  /** Paths missing on the remote peer or newer locally with different content. */
  toSend: string[];
  /** Paths missing locally or newer on the remote peer with different content. */
  toReceive: string[];
  /** Paths edited on both sides with different content and identical timestamps. */
  conflicts: string[];
}

export async function computeContentSha256(content: string): Promise<string> {
  const bytes = new TextEncoder().encode(content);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Pure bidirectional diff between two device vault manifests.
 * Compares SHA-256 content hashes first, then timestamps, so identical copies are skipped
 * and both devices receive every file they do not already have.
 */
export function diffVaultManifests(
  localEntries: readonly VaultManifestEntry[],
  remoteEntries: readonly VaultManifestEntry[],
): VaultManifestDiff {
  const localMap = new Map(localEntries.map((entry) => [entry.path, entry]));
  const remoteMap = new Map(remoteEntries.map((entry) => [entry.path, entry]));
  const allPaths = new Set([...localMap.keys(), ...remoteMap.keys()]);

  const toSend: string[] = [];
  const toReceive: string[] = [];
  const conflicts: string[] = [];

  for (const path of allPaths) {
    const local = localMap.get(path);
    const remote = remoteMap.get(path);

    if (local && !remote) {
      toSend.push(path);
      continue;
    }
    if (!local && remote) {
      toReceive.push(path);
      continue;
    }
    if (!local || !remote || local.hash === remote.hash) {
      continue;
    }

    const localMs = Date.parse(local.updatedAt);
    const remoteMs = Date.parse(remote.updatedAt);
    if (Number.isFinite(localMs) && Number.isFinite(remoteMs)) {
      if (localMs > remoteMs) toSend.push(path);
      else if (remoteMs > localMs) toReceive.push(path);
      else conflicts.push(path);
    } else {
      conflicts.push(path);
    }
  }

  return {
    toSend: toSend.sort(),
    toReceive: toReceive.sort(),
    conflicts: conflicts.sort(),
  };
}
