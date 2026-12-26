"use client";

import * as React from "react";
import QRCode from "qrcode";
import { PikaIcon } from "@pikaicons/react";
import { QrIcon } from "@pikaicons/core-free";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { QrCodeScanner } from "@/components/vault/qr-code-scanner";
import { vaultP2P, type PairingSession, type P2PState } from "@/lib/vault-p2p/manager";
import { decodePairingCode } from "@/lib/vault-p2p/protocol";

interface VaultP2PSyncDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vaultId: string | null;
}

type PairMode = "choose" | "create-offer" | "join-offer";

export function VaultP2PSyncDialog({ open, onOpenChange, vaultId }: VaultP2PSyncDialogProps) {
  const [p2pState, setP2PState] = React.useState<P2PState>(() => vaultP2P.getState());
  const [pairMode, setPairMode] = React.useState<PairMode>("choose");
  const [session, setSession] = React.useState<PairingSession | null>(null);
  const [inputCode, setInputCode] = React.useState("");
  const [sasInput, setSasInput] = React.useState("");
  const [qrState, setQrState] = React.useState<{
    code: string;
    url: string | null;
    error: boolean;
  } | null>(null);
  const qrUrl = session?.code && qrState?.code === session.code ? qrState.url : null;
  const qrError = Boolean(session?.code && qrState?.code === session.code && qrState.error);
  const [showRawCode, setShowRawCode] = React.useState(false);
  const [scannerOpen, setScannerOpen] = React.useState(false);
  const [showManualInput, setShowManualInput] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [roleSwitchNotice, setRoleSwitchNotice] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => vaultP2P.subscribe(setP2PState), []);

  React.useEffect(() => {
    if (!open || !vaultId) return;
    if (
      p2pState.status === "idle" ||
      (p2pState.status !== "starting" && p2pState.vaultId !== vaultId)
    ) {
      void vaultP2P.start(vaultId);
    }
  }, [open, vaultId, p2pState.status, p2pState.vaultId]);

  React.useEffect(() => {
    if (!open || !vaultId || p2pState.status !== "ready") return;
    let cancelled = false;
    void vaultP2P.refreshLnaPermission().then(() => {
      if (!cancelled) setP2PState(vaultP2P.getState());
    });
    return () => {
      cancelled = true;
    };
  }, [open, vaultId, p2pState.status]);

  React.useEffect(() => {
    const code = session?.code;
    if (!code) return;
    let cancelled = false;
    void QRCode.toDataURL(code, {
      width: 512,
      margin: 2,
      errorCorrectionLevel: "L",
      color: { dark: "#111111", light: "#ffffff" },
    })
      .then((url) => {
        if (!cancelled) {
          setQrState({ code, url, error: false });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrState({ code, url: null, error: true });
          setShowRawCode(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [session?.code]);

  const resetPairing = () => {
    vaultP2P.cancelPairing();
    setPairMode("choose");
    setSession(null);
    setInputCode("");
    setSasInput("");
    setQrState(null);
    setShowRawCode(false);
    setScannerOpen(false);
    setShowManualInput(false);
    setError(null);
    setRoleSwitchNotice(null);
    setCopied(false);
  };

  const runStep = async (action: () => Promise<PairingSession>, notice?: string | null) => {
    setBusy(true);
    setError(null);
    setRoleSwitchNotice(null);
    setScannerOpen(false);
    setShowManualInput(false);
    try {
      const next = await action();
      setSession(next);
      setInputCode("");
      setSasInput("");
      if (notice) setRoleSwitchNotice(notice);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pairing failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleScannedOrPastedAnswer = (rawCode: string) => {
    let decodedRole: "offer" | "answer" | null = null;
    let decodedDeviceId: string | null = null;
    try {
      const parsed = decodePairingCode(rawCode);
      decodedRole = parsed.role;
      decodedDeviceId = parsed.deviceId;
    } catch {
      // Fall through so acceptAnswerCode surfaces the exact validation error.
    }

    const currentDeviceId = vaultP2P.getState().deviceId ?? p2pState.deviceId;
    if (decodedRole === "offer" && decodedDeviceId && decodedDeviceId !== currentDeviceId) {
      setPairMode("join-offer");
      void runStep(
        () => vaultP2P.acceptOfferCode(rawCode),
        "Both devices showed an offer QR code, so this device switched to answer mode. Scan this answer QR code on the other device to finish pairing.",
      );
      return;
    }

    void runStep(() => vaultP2P.acceptAnswerCode(rawCode));
  };

  const copyCode = async () => {
    if (!session?.code) return;
    try {
      await navigator.clipboard.writeText(session.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Clipboard access denied; select and copy the code manually.");
    }
  };

  const confirm = async () => {
    if (!session?.sas) return;
    setBusy(true);
    setError(null);
    try {
      await vaultP2P.confirmPairing(sasInput);
      setPairMode("choose");
      setSession(null);
      setInputCode("");
      setSasInput("");
      setQrState(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not verify the safety code.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) resetPairing();
      }}
    >
      <DialogContent className="flex max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-md flex-col gap-0 overflow-hidden p-0 sm:max-h-[85dvh] sm:w-full sm:max-w-lg">
        <div className="min-w-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">
          <div className="flex min-w-0 flex-col gap-4">
            <DialogHeader className="pr-9 text-left">
              <DialogTitle className="leading-snug">Device-to-device sync</DialogTitle>
              <DialogDescription className="text-xs leading-relaxed sm:text-sm">
                Direct encrypted WebRTC sync between your own devices on the same network. No
                account, relay, or cloud database.
              </DialogDescription>
            </DialogHeader>

            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-muted-foreground">
              <Badge variant={p2pState.status === "ready" ? "secondary" : "outline"}>
                {p2pState.status === "ready"
                  ? "Engine active"
                  : p2pState.status === "starting" || p2pState.status === "idle"
                    ? "Starting…"
                    : "Error"}
              </Badge>
              {!p2pState.isOnline && <Badge variant="outline">Offline — queuing edits</Badge>}
              <span className="font-mono text-[11px]">
                {p2pState.fingerprint.slice(0, 12) || "—"}
              </span>
              {p2pState.lastSyncAt && (
                <span className="tabular-nums">
                  Last sync: {new Date(p2pState.lastSyncAt).toLocaleTimeString()}
                </span>
              )}
            </div>

            {p2pState.lnaPermission === "denied" && (
              <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs leading-relaxed">
                Local network access is blocked. Enable <strong>Local network</strong> for this site
                in browser site settings, then pair again.
              </div>
            )}

            {(p2pState.lastError || error) && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs leading-relaxed wrap-break-word text-destructive"
              >
                <span className="min-w-0 flex-1">{error ?? p2pState.lastError}</span>
                {p2pState.status === "error" && vaultId && (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => void vaultP2P.start(vaultId)}
                  >
                    Retry
                  </Button>
                )}
              </div>
            )}

            {roleSwitchNotice && (
              <output className="block rounded-lg border border-border bg-muted/50 p-3 text-xs leading-relaxed text-foreground">
                {roleSwitchNotice}
              </output>
            )}

            {pairMode === "choose" && (
              <div className="flex min-w-0 flex-col gap-4">
                <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
                  <Button
                    type="button"
                    className="h-10 w-full sm:h-9 sm:w-auto"
                    disabled={busy || p2pState.status !== "ready"}
                    onClick={() => {
                      setPairMode("create-offer");
                      void runStep(() => vaultP2P.createOfferCode());
                    }}
                  >
                    Pair a new device
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 w-full sm:h-9 sm:w-auto"
                    disabled={busy || p2pState.status !== "ready"}
                    onClick={() => setPairMode("join-offer")}
                  >
                    Join another device
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-10 w-full sm:h-9 sm:w-auto"
                    disabled={busy || p2pState.status !== "ready"}
                    onClick={() => void vaultP2P.syncAll()}
                  >
                    Sync now
                  </Button>
                </div>

                <div className="min-w-0 space-y-2">
                  <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Paired devices ({p2pState.peers.length})
                  </h3>
                  {p2pState.peers.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border/80 bg-surface/40 p-3 text-xs leading-relaxed text-muted-foreground">
                      No devices paired yet. Open this vault on a second device and scan one QR code
                      to pair.
                    </p>
                  ) : (
                    <div className="flex min-w-0 flex-col gap-2">
                      {p2pState.peers.map((peer) => (
                        <div
                          key={peer.deviceId}
                          className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-surface/35 p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex min-w-0 flex-wrap items-center gap-1.5 font-medium">
                              <span className="truncate">{peer.deviceName}</span>
                              <Badge variant={peer.state === "connected" ? "secondary" : "outline"}>
                                {peer.state}
                              </Badge>
                              {peer.pendingChanges > 0 && (
                                <Badge variant="outline" className="tabular-nums">
                                  {peer.pendingChanges} queued
                                </Badge>
                              )}
                            </div>
                            <div className="font-mono text-[11px] wrap-break-word text-muted-foreground">
                              {peer.fingerprint.slice(0, 16)} ·{" "}
                              {peer.lastSyncAt
                                ? `synced ${new Date(peer.lastSyncAt).toLocaleTimeString()}`
                                : "waiting for connection"}
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label={`Remove ${peer.deviceName}`}
                            onClick={() => void vaultP2P.removePeer(peer.deviceId)}
                            className="h-9 w-full shrink-0 sm:h-8 sm:w-auto sm:border-transparent sm:bg-transparent sm:hover:bg-muted"
                          >
                            Remove
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {p2pState.conflicts.length > 0 && (
                  <div className="min-w-0 rounded-lg border border-border bg-surface/40 p-3 text-xs">
                    <h3 className="font-semibold">
                      Conflict copies written ({p2pState.conflicts.length})
                    </h3>
                    <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-muted-foreground">
                      {p2pState.conflicts.map((path) => (
                        <li key={path} className="font-mono text-[11px] break-all">
                          {path}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  Files are encrypted end-to-end (ECDH P-256 + AES-256-GCM). Offline edits stay in
                  the local CRDT cache and catch up automatically when both devices reconnect; if a
                  full restart changes network addresses, scan a fresh pairing QR code.
                </p>
              </div>
            )}

            {pairMode !== "choose" && (
              <div className="flex min-w-0 flex-col gap-3">
                <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2">
                  <span className="min-w-0 truncate text-sm font-medium">
                    {pairMode === "create-offer" ? "Pair new device" : "Join another device"}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={resetPairing}
                    className="h-9 shrink-0 px-3 sm:h-8"
                  >
                    Cancel
                  </Button>
                </div>

                {pairMode === "join-offer" && !session && (
                  <div className="flex min-w-0 flex-col gap-3">
                    {scannerOpen ? (
                      <QrCodeScanner
                        label="Scan offer QR code"
                        onDetected={(code) => {
                          void runStep(() => vaultP2P.acceptOfferCode(code));
                        }}
                        onCancel={() => setScannerOpen(false)}
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-surface/40 p-4 text-center">
                        <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
                          Point your camera at the QR code shown on the other device to join this
                          vault.
                        </p>
                        <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:justify-center">
                          <Button
                            type="button"
                            className="h-10 w-full gap-1.5 sm:h-9 sm:w-auto"
                            disabled={busy}
                            onClick={() => {
                              setError(null);
                              setScannerOpen(true);
                            }}
                          >
                            <PikaIcon icon={QrIcon} className="size-4" aria-hidden="true" />
                            <span>{busy ? "Connecting…" : "Scan QR code"}</span>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            className="h-10 w-full sm:h-9 sm:w-auto"
                            disabled={busy}
                            onClick={() => setShowManualInput((v) => !v)}
                          >
                            {showManualInput ? "Hide text input" : "Paste text code"}
                          </Button>
                        </div>
                      </div>
                    )}

                    {showManualInput && !scannerOpen && (
                      <div className="flex min-w-0 flex-col gap-2.5">
                        <Textarea
                          aria-label="Offer code"
                          value={inputCode}
                          onChange={(e) => setInputCode(e.target.value)}
                          rows={3}
                          placeholder="MBP1:..."
                          className="min-w-0 font-mono text-xs break-all"
                        />
                        <Button
                          type="button"
                          className="h-10 w-full sm:h-9 sm:w-auto sm:self-start"
                          disabled={busy || !inputCode.trim()}
                          onClick={() => void runStep(() => vaultP2P.acceptOfferCode(inputCode))}
                        >
                          {busy ? "Working…" : "Generate answer QR"}
                        </Button>
                      </div>
                    )}
                  </div>
                )}

                {pairMode === "create-offer" && !session && busy && (
                  <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-surface/50 p-4">
                    <div className="aspect-square w-full max-w-[min(15rem,62vw)] animate-pulse rounded-xl bg-muted motion-reduce:animate-none" />
                    <p className="text-xs text-muted-foreground">Generating pairing QR code…</p>
                  </div>
                )}

                {session?.code && (
                  <div className="flex min-w-0 flex-col items-center gap-3 rounded-xl border border-border bg-surface/50 p-3.5 sm:p-4">
                    <p className="max-w-xs text-center text-xs leading-relaxed text-muted-foreground">
                      {pairMode === "create-offer"
                        ? "Scan this QR code with your other device to pair."
                        : "Scan this answer QR code on the first device to finish pairing."}
                    </p>

                    {qrUrl ? (
                      <div className="w-full max-w-[min(16.25rem,68vw)] rounded-xl border border-border/60 bg-white p-2.5 shadow-xs">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={qrUrl}
                          alt={
                            pairMode === "create-offer"
                              ? "Device pairing offer QR code"
                              : "Device pairing answer QR code"
                          }
                          width={512}
                          height={512}
                          className="block aspect-square h-auto w-full [image-rendering:pixelated]"
                        />
                      </div>
                    ) : qrError ? (
                      <p className="text-center text-xs leading-relaxed text-muted-foreground">
                        This pairing payload was too large for a QR code — use the text code below.
                      </p>
                    ) : (
                      <div className="aspect-square w-full max-w-[min(15rem,62vw)] animate-pulse rounded-xl bg-muted motion-reduce:animate-none" />
                    )}

                    <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:justify-center">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-9 w-full sm:h-8 sm:w-auto"
                        onClick={() => void copyCode()}
                      >
                        {copied ? "Copied" : "Copy code"}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-9 w-full sm:h-8 sm:w-auto"
                        onClick={() => setShowRawCode((v) => !v)}
                      >
                        {showRawCode ? "Hide text" : "Show text"}
                      </Button>
                    </div>

                    {(showRawCode || qrError) && (
                      <Textarea
                        readOnly
                        aria-label={
                          pairMode === "create-offer"
                            ? "Offer code to share"
                            : "Answer code to share"
                        }
                        value={session.code}
                        rows={3}
                        className="min-w-0 font-mono text-xs break-all"
                      />
                    )}
                  </div>
                )}

                {pairMode === "create-offer" && session && !session.sas && (
                  <div className="flex min-w-0 flex-col gap-3 border-t border-border/60 pt-3">
                    {scannerOpen ? (
                      <QrCodeScanner
                        label="Scan answer QR code"
                        onDetected={handleScannedOrPastedAnswer}
                        onCancel={() => setScannerOpen(false)}
                      />
                    ) : (
                      <>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          On the second device, choose <strong>Join another device</strong> and scan
                          this QR code first — then scan its answer QR code here. (If both devices
                          showed an offer QR, scanning it here switches automatically.)
                        </p>
                        <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:flex-wrap">
                          <Button
                            type="button"
                            className="h-10 w-full gap-1.5 sm:h-9 sm:w-auto"
                            disabled={busy}
                            onClick={() => {
                              setError(null);
                              setScannerOpen(true);
                            }}
                          >
                            <PikaIcon icon={QrIcon} className="size-4" aria-hidden="true" />
                            <span>{busy ? "Verifying…" : "Scan answer QR"}</span>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            className="h-10 w-full sm:h-9 sm:w-auto"
                            disabled={busy}
                            onClick={() => setShowManualInput((v) => !v)}
                          >
                            {showManualInput ? "Hide text input" : "Paste text code"}
                          </Button>
                        </div>
                      </>
                    )}

                    {showManualInput && !scannerOpen && (
                      <div className="flex min-w-0 flex-col gap-2.5">
                        <Textarea
                          aria-label="Answer code from peer"
                          value={inputCode}
                          onChange={(e) => setInputCode(e.target.value)}
                          rows={3}
                          placeholder="Paste answer code (MBP1:...)"
                          className="min-w-0 font-mono text-xs break-all"
                        />
                        <Button
                          type="button"
                          className="h-10 w-full sm:h-9 sm:w-auto sm:self-start"
                          disabled={busy || !inputCode.trim()}
                          onClick={() => handleScannedOrPastedAnswer(inputCode)}
                        >
                          {busy ? "Working…" : "Verify answer"}
                        </Button>
                      </div>
                    )}
                  </div>
                )}

                {session?.sas && (
                  <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-muted/40 p-3.5 sm:p-4">
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Compare this safety code with the other device. Only confirm if both show the
                      exact same code.
                    </p>
                    <div className="text-center font-mono text-xl font-semibold tracking-[0.18em] text-foreground select-all sm:text-2xl sm:tracking-widest">
                      {session.sas}
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Input
                        aria-label="Safety code from other device"
                        value={sasInput}
                        onChange={(e) => setSasInput(e.target.value.toUpperCase())}
                        placeholder="ABCD-EFGH"
                        autoComplete="off"
                        autoCorrect="off"
                        spellCheck={false}
                        className="h-10 min-w-0 flex-1 text-center font-mono text-sm uppercase sm:h-9 sm:text-left"
                      />
                      <Button
                        type="button"
                        className="h-10 w-full shrink-0 sm:h-9 sm:w-auto"
                        disabled={busy || sasInput.trim().length < 8}
                        onClick={() => void confirm()}
                      >
                        {busy ? "Verifying…" : "Confirm"}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
