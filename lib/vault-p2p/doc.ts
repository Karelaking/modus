"use client";

import * as Y from "yjs";
import { IndexeddbPersistence } from "y-indexeddb";
import type { VaultSyncEvent } from "@/lib/vault-sync-channel";
import { applyRemoteVaultChange, getCachedVaultSnapshot, loadVaultSnapshot } from "@/lib/modus-vault";
import type { P2PIdentity } from "@/lib/vault-p2p/crypto";
import {
  buildConflictPath,
  computeContentSha256 as hashText,
  MAX_CONFLICT_COPIES_PER_SYNC,
} from "@/lib/vault-p2p/protocol";
import { loadBaseHashes, saveBaseHashes } from "@/lib/vault-p2p/store";

export interface FileMeta {
  hash: string;
  updatedAt: string;
  deviceId: string;
  deleted?: boolean;
}

export interface RemoteApplyResult {
  changedPaths: string[];
  conflicts: string[];
}

const MAX_RECONCILE_FILES = 5000;
const MATERIALIZE_CONCURRENCY = 4;

/** Yjs-backed mirror of the plain `.md` vault: state-vector deltas, offline IDB persistence. */
export class VaultDocMirror {
  readonly doc: Y.Doc;
  private readonly vaultId: string;
  private readonly identity: P2PIdentity;
  private readonly persistence: IndexeddbPersistence;
  private readonly files: Y.Map<string>;
  private readonly meta: Y.Map<FileMeta>;
  private baseHashes: Record<string, string> = {};

  private constructor(vaultId: string, identity: P2PIdentity) {
    this.vaultId = vaultId;
    this.identity = identity;
    this.doc = new Y.Doc({ guid: `modus-vault-p2p-${vaultId}` });
    this.files = this.doc.getMap<string>("files");
    this.meta = this.doc.getMap<FileMeta>("meta");
    this.persistence = new IndexeddbPersistence(this.doc.guid, this.doc);
  }

  static async open(vaultId: string, identity: P2PIdentity): Promise<VaultDocMirror> {
    const mirror = new VaultDocMirror(vaultId, identity);
    await mirror.persistence.whenSynced;
    mirror.baseHashes = await loadBaseHashes(vaultId);
    await mirror.seedFromDisk();
    return mirror;
  }

  private async seedFromDisk(): Promise<void> {
    const snapshot = await loadVaultSnapshot();
    if (snapshot.status !== "ready") return;
    const boundedFiles = snapshot.files.slice(0, MAX_RECONCILE_FILES);
    const diskPaths = new Set(snapshot.files.map((f) => f.path));
    const pendingHashes = new Map<string, string>();
    for (const file of boundedFiles) {
      if (this.files.get(file.path) === file.content && this.meta.get(file.path)) continue;
      pendingHashes.set(file.path, await hashText(file.content));
    }
    let changed = false;

    this.doc.transact(() => {
      for (const file of boundedFiles) {
        if (!pendingHashes.has(file.path)) continue;
        this.files.set(file.path, file.content);
        this.meta.set(file.path, {
          hash: pendingHashes.get(file.path) ?? "",
          updatedAt: file.updatedAt,
          deviceId: this.identity.deviceId,
        });
        changed = true;
      }
      for (const path of Array.from(this.files.keys())) {
        if (diskPaths.has(path)) continue;
        const existingMeta = this.meta.get(path);
        if (existingMeta?.deleted) continue;
        this.files.delete(path);
        this.meta.set(path, {
          hash: "",
          updatedAt: new Date().toISOString(),
          deviceId: this.identity.deviceId,
          deleted: true,
        });
        changed = true;
      }
    }, "local-seed");

    if (changed) {
      await this.refreshBaseHashes();
    }
  }

  encodeStateVector(): Uint8Array {
    return Y.encodeStateVector(this.doc);
  }

  encodeDelta(remoteStateVector: Uint8Array): Uint8Array {
    return Y.encodeStateAsUpdate(this.doc, remoteStateVector);
  }

  /** Reconciles current disk state into the CRDT so local edits are ready to push. */
  async reconcileFromDisk(event?: VaultSyncEvent): Promise<boolean> {
    if (event?.source === "p2p") return false;
    const cached = getCachedVaultSnapshot();
    const snapshot = cached ?? (await loadVaultSnapshot());
    if (snapshot.status !== "ready" || !snapshot.config) return false;

    const boundedFiles = snapshot.files.slice(0, MAX_RECONCILE_FILES);
    const diskPaths = new Set(snapshot.files.map((f) => f.path));
    const pendingHashes = new Map<string, string>();
    for (const file of boundedFiles) {
      const existingMeta = this.meta.get(file.path);
      if (this.files.get(file.path) === file.content && existingMeta?.deleted !== true) {
        continue;
      }
      pendingHashes.set(file.path, await hashText(file.content));
    }
    let changed = false;

    this.doc.transact(() => {
      if (event?.type === "file-deleted") {
        const path = event.path;
        if (this.files.has(path)) {
          this.files.delete(path);
          this.meta.set(path, {
            hash: "",
            updatedAt: event.updatedAt,
            deviceId: this.identity.deviceId,
            deleted: true,
          });
          changed = true;
        }
      }
      if (event?.type === "file-renamed" && this.files.has(event.oldPath)) {
        this.files.delete(event.oldPath);
        this.meta.set(event.oldPath, {
          hash: "",
          updatedAt: event.updatedAt,
          deviceId: this.identity.deviceId,
          deleted: true,
        });
        changed = true;
      }
      for (const file of boundedFiles) {
        if (!pendingHashes.has(file.path)) continue;
        this.files.set(file.path, file.content);
        this.meta.set(file.path, {
          hash: pendingHashes.get(file.path) ?? "",
          updatedAt: file.updatedAt,
          deviceId: this.identity.deviceId,
        });
        changed = true;
      }
      for (const path of Array.from(this.files.keys())) {
        if (diskPaths.has(path)) continue;
        const existingMeta = this.meta.get(path);
        if (existingMeta?.deleted) continue;
        this.files.delete(path);
        this.meta.set(path, {
          hash: "",
          updatedAt: event?.updatedAt ?? new Date().toISOString(),
          deviceId: this.identity.deviceId,
          deleted: true,
        });
        changed = true;
      }
    }, "local-disk");

    return changed;
  }

  /**
   * Applies an authenticated CRDT delta from one peer and materializes differences to disk,
   * writing a conflict copy instead of silently discarding either side on concurrent edits.
   */
  async applyRemoteUpdate(update: Uint8Array, peerDeviceId: string): Promise<RemoteApplyResult> {
    const beforeFiles = new Map(this.files.entries());
    const beforeMeta = new Map(this.meta.entries());
    const cached = getCachedVaultSnapshot();
    const snapshot = cached ?? (await loadVaultSnapshot());
    const diskByPath = new Map(snapshot.files.map((file) => [file.path, file]));

    Y.applyUpdate(this.doc, update, "remote-p2p");

    const candidatePaths = new Set<string>([...beforeFiles.keys(), ...this.files.keys()]);
    const changedPaths: string[] = [];
    const conflicts: string[] = [];
    const failedPaths = new Set<string>();
    const actions: Array<{ type: "put" | "delete"; path: string; content?: string }> = [];

    for (const path of candidatePaths) {
      const beforeContent = beforeFiles.get(path);
      const afterContent = this.files.get(path);
      const beforeHash = beforeContent === undefined ? "" : await hashText(beforeContent);
      const afterHash = afterContent === undefined ? "" : await hashText(afterContent);
      if (beforeHash === afterHash) continue;
      changedPaths.push(path);

      const diskFile = diskByPath.get(path);
      const diskContent = diskFile?.content;
      const diskHash = diskContent === undefined ? "" : await hashText(diskContent);
      const baseHash = this.baseHashes[path] ?? "";

      if (diskHash === afterHash) continue;

      const isConflictFile = path.includes(".conflict-");
      const localEdited = baseHash.length > 0 && diskHash !== baseHash && diskContent !== undefined;
      const remoteDeleted = afterContent === undefined;
      const remoteEdited = afterHash.length > 0 && afterHash !== baseHash && diskHash !== afterHash;

      // Preserve local edits if a peer deleted the file while this device was offline.
      if (localEdited && remoteDeleted && !isConflictFile) {
        this.doc.transact(() => {
          this.files.set(path, diskContent);
          this.meta.set(path, {
            hash: diskHash,
            updatedAt: diskFile?.updatedAt ?? new Date().toISOString(),
            deviceId: this.identity.deviceId,
          });
        }, "local-preserve");
        conflicts.push(path);
        continue;
      }

      if (
        localEdited &&
        remoteEdited &&
        !isConflictFile &&
        conflicts.length < MAX_CONFLICT_COPIES_PER_SYNC &&
        diskContent !== undefined &&
        afterContent !== undefined
      ) {
        const localUpdatedAt = diskFile?.updatedAt ?? beforeMeta.get(path)?.updatedAt ?? "";
        const remoteUpdatedAt = this.meta.get(path)?.updatedAt ?? "";
        const remoteWins = remoteUpdatedAt >= localUpdatedAt;
        const stamp = new Date().toISOString();
        const conflictPath = buildConflictPath(path, peerDeviceId, stamp);
        if (remoteWins) {
          actions.push({ type: "put", path, content: afterContent });
          actions.push({ type: "put", path: conflictPath, content: diskContent });
        } else {
          actions.push({ type: "put", path: conflictPath, content: afterContent });
        }
        conflicts.push(path);
      } else {
        actions.push(
          afterContent === undefined
            ? { type: "delete", path }
            : { type: "put", path, content: afterContent },
        );
      }
    }

    let index = 0;
    const workers = Array.from(
      { length: Math.min(MATERIALIZE_CONCURRENCY, actions.length) },
      async () => {
        while (index < actions.length) {
          const action = actions[index++];
          try {
            await applyRemoteVaultChange(action);
          } catch {
            // A rejected remote write leaves the local file intact and keeps baseHashes behind.
            failedPaths.add(action.path);
          }
        }
      },
    );
    await Promise.all(workers);

    if (changedPaths.length > 0) {
      await this.refreshBaseHashes(failedPaths);
    }
    return { changedPaths, conflicts };
  }

  private async refreshBaseHashes(skipPaths?: Set<string>): Promise<void> {
    const next: Record<string, string> = {};
    for (const [path, content] of this.files.entries()) {
      if (skipPaths?.has(path)) {
        if (this.baseHashes[path]) next[path] = this.baseHashes[path];
        continue;
      }
      next[path] = await hashText(content);
    }
    this.baseHashes = next;
    await saveBaseHashes(this.vaultId, next);
  }

  destroy(): void {
    void this.persistence.destroy();
    this.doc.destroy();
  }
}
