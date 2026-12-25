"use client";

import * as React from "react";
import Link from "next/link";
import { PikaIcon } from "@pikaicons/react";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  CheckTickCircleIcon,
  File02Icon,
  FolderIcon,
  LockCloseIcon,
  RefreshIcon,
  Settings01Icon,
} from "@pikaicons/core-free";

import { BrandLogo } from "@/components/brand-logo";
import { CtaUnderlineWord, VaultOnboardingIllustration } from "@/components/notion-visuals";
import { FooterHeroEchoDoodle } from "@/components/site-footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CONFIG_DISPLAY_PATH,
  connectDiskVault,
  grantSavedVaultPermission,
  isFileSystemAccessSupported,
  listSavedVaults,
  type SavedVaultSummary,
  switchSavedVault,
  type VaultConnectionState,
} from "@/lib/modus-vault";
import { isStaticAppTarget } from "@/lib/platform";

interface VaultOnboardingProps {
  state: VaultConnectionState;
  onConnected: (next: VaultConnectionState) => void;
  onCancel?: () => void;
}

const EMPTY_SUBSCRIBE = () => () => {};

/**
 * Minimal top bar for first-run onboarding: gives every state a real way back to the
 * marketing site (the vault gate previously had no escape hatch) and keeps the workspace
 * return action in one predictable place.
 */
function OnboardingTopBar({ onCancel }: { onCancel?: () => void }) {
  const isAppBuild = React.useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    isStaticAppTarget,
    () => process.env.NEXT_PUBLIC_BUILD_TARGET === "tauri",
  );
  return (
    <header className="site-container relative z-10 flex w-full items-center justify-between gap-3 pt-1">
      {isAppBuild ? (
        <div
          aria-label="Threadboard"
          className="macos-glass flex h-10 items-center rounded-full px-2.5 text-foreground"
        >
          <BrandLogo size={28} priority className="size-7 rounded-full" />
        </div>
      ) : (
        <Link
          href="/"
          aria-label="Threadboard — back to the landing page"
          className="macos-glass flex h-10 items-center rounded-full px-2.5 text-foreground transition-colors hover:bg-card/45 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <BrandLogo size={28} priority className="size-7 rounded-full" />
        </Link>
      )}
      {onCancel && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onCancel}
          className="h-9 rounded-full px-3 text-xs text-muted-foreground hover:text-foreground"
        >
          Back to workspace
        </Button>
      )}
    </header>
  );
}

const SAMPLE_VAULT_FILES = [
  {
    path: "Welcome to Threadboard.md",
    title: "Welcome to Threadboard",
    content: `# Welcome to Threadboard\n\nA small sample vault to explore how Threadboard turns portable Markdown into editable blocks.\n\n## Try it out\n\n- Type [[ to link a related note\n- Use / on a new line to insert a block\n- Your real notes stay in the local folder you choose`,
  },
  {
    path: "Planning/Weekly Roadmap.md",
    title: "Weekly Roadmap",
    content: `# Weekly Roadmap\n\n## This week\n\n- [ ] Gather project ideas\n- [ ] Turn the best idea into a short outline\n- [x] Keep the plan in plain Markdown\n\nRelated: [[Welcome to Threadboard]]`,
  },
  {
    path: "Ideas/Canvas & Blocks.md",
    title: "Canvas & Blocks",
    content: `# Canvas & Blocks\n\nBreak a big idea into smaller pieces, then connect related notes with [[Welcome to Threadboard]].\n\n> [!TIP]\n> Markdown remains readable and portable outside Threadboard, too.`,
  },
] as const;

function SampleVaultPreview() {
  const [open, setOpen] = React.useState(false);
  const [activePath, setActivePath] = React.useState<(typeof SAMPLE_VAULT_FILES)[number]["path"]>(
    SAMPLE_VAULT_FILES[0].path,
  );
  const activeFile = SAMPLE_VAULT_FILES.find((file) => file.path === activePath)!;

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="lg"
        onClick={() => setOpen(true)}
        className="min-h-11 w-full rounded-full border-border/80 bg-surface/50"
      >
        <PikaIcon
          data-icon="inline-start"
          icon={File02Icon}
          className="size-4"
          aria-hidden="true"
        />
        <span>Preview a sample vault</span>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[min(42rem,calc(100dvh-2rem))] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Explore a sample vault</DialogTitle>
            <DialogDescription>
              Browse a few example Markdown files. This preview is read-only and does not need
              folder access.
            </DialogDescription>
          </DialogHeader>
          <div className="grid min-h-0 gap-4 md:grid-cols-[minmax(12rem,0.8fr)_minmax(0,1.6fr)]">
            <nav aria-label="Sample vault files" className="flex flex-col gap-1">
              {SAMPLE_VAULT_FILES.map((file) => (
                <button
                  key={file.path}
                  type="button"
                  aria-pressed={activePath === file.path}
                  onClick={() => setActivePath(file.path)}
                  className={`flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-brand-purple ${
                    activePath === file.path
                      ? "bg-brand-purple-soft font-medium text-brand-purple"
                      : "text-muted-foreground hover:bg-surface hover:text-foreground"
                  }`}
                >
                  <PikaIcon icon={File02Icon} className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 truncate">{file.path}</span>
                </button>
              ))}
            </nav>
            <article className="min-w-0 rounded-xl border border-border bg-background p-4">
              <p className="mb-3 truncate font-mono text-[11px] text-muted-foreground">
                {activeFile.path}
              </p>
              <h3 className="mb-3 font-heading text-lg font-semibold text-foreground">
                {activeFile.title}
              </h3>
              <pre className="max-h-72 overflow-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-foreground/85">
                {activeFile.content}
              </pre>
            </article>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/**
 * Obsidian-like Vault onboarding view: connects a real local drive folder via the File System
 * Access API and initializes the site-managed `.modus/config.json` file on disk.
 */
export function VaultOnboarding({ state, onConnected, onCancel }: VaultOnboardingProps) {
  const [vaultPathLabel, setVaultPathLabel] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [savedVaults, setSavedVaults] = React.useState<SavedVaultSummary[]>([]);
  const supportsDiskApi = React.useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    () => isFileSystemAccessSupported(),
    () => false,
  );

  React.useEffect(() => {
    let cancelled = false;
    void listSavedVaults().then((list) => {
      if (!cancelled) setSavedVaults(list);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleOpenSavedVault = async (vaultId: string) => {
    setBusy(true);
    setError(null);
    try {
      const next = await switchSavedVault(vaultId);
      onConnected(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open saved vault.");
    } finally {
      setBusy(false);
    }
  };

  const handleOpenDiskVault = async () => {
    setBusy(true);
    setError(null);
    try {
      const next = await connectDiskVault(vaultPathLabel);
      onConnected(next);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setError(null);
      } else {
        setError(err instanceof Error ? err.message : "Could not connect local vault folder.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRegrantPermission = async () => {
    setBusy(true);
    setError(null);
    try {
      const next = await grantSavedVaultPermission();
      onConnected(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Permission prompt was dismissed.");
    } finally {
      setBusy(false);
    }
  };

  if (state.status === "needs-permission") {
    return (
      <div className="relative flex min-h-dvh w-full flex-col justify-between overflow-x-clip bg-background pt-4 pb-0 text-foreground lg:pt-6">
        <div aria-hidden="true" className="hero-white-gradient pointer-events-none fixed inset-0" />
        <div
          aria-hidden="true"
          className="notion-grid-corner pointer-events-none fixed inset-0 opacity-65"
        />
        <OnboardingTopBar />
        <main className="site-container relative z-10 my-auto grid min-h-0 w-full items-stretch gap-4 py-2 lg:grid-cols-12 lg:gap-12 lg:py-4">
          <div className="flex flex-col items-center justify-center gap-3 text-center lg:col-span-7 lg:items-start lg:gap-4 lg:text-left">
            <h1 className="font-heading text-3xl leading-[1.08] font-bold tracking-[-0.03em] text-balance text-foreground sm:text-5xl lg:text-[3.5rem] lg:leading-[1.06]">
              <CtaUnderlineWord variant="underline">Reconnect</CtaUnderlineWord> your vault.
            </h1>
            <p className="type-body max-w-lg text-muted-foreground">
              Browser security requires a quick confirmation to resume reading and writing{" "}
              <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[0.88em] text-foreground">
                .md
              </code>{" "}
              files and syncing{" "}
              <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[0.88em] text-foreground">
                {CONFIG_DISPLAY_PATH}
              </code>{" "}
              inside <strong className="font-medium text-foreground">{state.vaultName}</strong> (
              {state.vaultPath}).
            </p>
            <ul className="hidden max-w-lg flex-col gap-2.5 text-sm leading-relaxed text-muted-foreground lg:flex">
              <li className="flex items-start gap-3">
                <PikaIcon
                  icon={CheckTickCircleIcon}
                  className="mt-1 size-4 shrink-0 text-brand-purple"
                  aria-hidden="true"
                />
                <span>Your existing Markdown notes, folders, and edits remain intact on disk.</span>
              </li>
              <li className="flex items-start gap-3">
                <PikaIcon
                  icon={LockCloseIcon}
                  className="mt-1 size-4 shrink-0 text-brand-purple"
                  aria-hidden="true"
                />
                <span>
                  Site-managed{" "}
                  <code className="font-mono text-xs text-foreground">{CONFIG_DISPLAY_PATH}</code>{" "}
                  restores theme and editor overrides automatically.
                </span>
              </li>
            </ul>
          </div>

          <Card className="flex h-full flex-col justify-between overflow-hidden rounded-xl border border-border bg-card shadow-none ring-0 lg:col-span-5">
            <div className="flex flex-col gap-1 border-b border-border/80 px-5 py-4 sm:px-6">
              <h2 className="font-heading text-lg font-semibold tracking-[-0.02em] text-card-foreground">
                {state.vaultName}
              </h2>
              <p className="hidden font-mono text-xs text-muted-foreground lg:block">
                {state.vaultPath}
              </p>
            </div>
            <CardContent className="flex flex-1 flex-col justify-between gap-4 p-5 sm:p-6">
              <p className="type-body-sm hidden text-muted-foreground lg:block">
                Grant read &amp; write permission once to continue editing Notion-style blocks
                directly inside your local vault folder.
              </p>
              <div className="flex flex-col gap-2.5">
                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs text-destructive"
                  >
                    <PikaIcon
                      icon={AlertCircleIcon}
                      className="mt-0.5 size-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{error}</span>
                  </div>
                )}
                <Button
                  type="button"
                  size="lg"
                  disabled={busy}
                  onClick={handleRegrantPermission}
                  className="min-h-11 w-full rounded-full bg-brand-purple px-6 text-brand-purple-foreground shadow-[0_10px_28px_-10px_color-mix(in_oklab,var(--brand-purple)_65%,transparent)] hover:bg-brand-purple/92"
                >
                  <PikaIcon
                    data-icon="inline-start"
                    icon={RefreshIcon}
                    className="size-4"
                    aria-hidden="true"
                  />
                  <span>{busy ? "Authorizing..." : "Grant Folder Access"}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  disabled={busy}
                  onClick={handleOpenDiskVault}
                  className="min-h-11 w-full rounded-full px-5"
                >
                  <span>Choose another folder</span>
                </Button>
                <SampleVaultPreview />
              </div>
            </CardContent>
          </Card>
        </main>

        <footer className="site-container relative z-10 w-full shrink-0 max-sm:px-0 [&>div]:mt-0 [&_svg]:h-12 sm:[&_svg]:h-[88px] md:[&_svg]:h-[96px]">
          <FooterHeroEchoDoodle />
        </footer>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-dvh w-full flex-col justify-between overflow-x-clip bg-background pt-4 pb-0 text-foreground lg:pt-6">
      <div aria-hidden="true" className="hero-white-gradient pointer-events-none fixed inset-0" />
      <div
        aria-hidden="true"
        className="notion-grid-corner pointer-events-none fixed inset-0 opacity-65"
      />
      <div aria-hidden="true" className="faq-ellipse-glow pointer-events-none fixed inset-0" />
      <OnboardingTopBar onCancel={onCancel} />

      <main className="site-container relative z-10 my-auto grid min-h-0 w-full items-stretch gap-3.5 py-2 lg:grid-cols-12 lg:gap-12 lg:py-4">
        {/* Left Side: Bold Heading on all devices; subtext & bullet points on desktop */}
        <div className="flex flex-col items-center justify-between gap-3 py-0.5 text-center lg:col-span-7 lg:items-start lg:gap-5 lg:py-1 lg:text-left">
          <div className="flex flex-col gap-2 lg:gap-3">
            <h1 className="font-heading text-[1.85rem] leading-[1.08] font-bold tracking-[-0.03em] text-balance text-foreground sm:text-5xl lg:text-[3.5rem] lg:leading-[1.06]">
              Open your <CtaUnderlineWord variant="underline">local</CtaUnderlineWord> Threadboard{" "}
              <CtaUnderlineWord variant="loop">vault</CtaUnderlineWord>.
            </h1>
            <p className="type-body max-w-lg text-muted-foreground">
              Just like Obsidian, every{" "}
              <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[0.88em] text-foreground">
                .md
              </code>{" "}
              note stays directly on your local drive—fast, portable, and completely yours.
            </p>
          </div>

          <ul className="hidden max-w-lg flex-col gap-3 text-sm leading-relaxed text-muted-foreground lg:flex">
            <li className="flex items-start gap-3">
              <PikaIcon
                icon={CheckTickCircleIcon}
                className="mt-1 size-4 shrink-0 text-brand-purple"
                aria-hidden="true"
              />
              <span>
                Opens right alongside Obsidian, VS Code, or any plain Markdown tool with zero vendor
                lock-in.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <PikaIcon
                icon={LockCloseIcon}
                className="mt-1 size-4 shrink-0 text-brand-purple"
                aria-hidden="true"
              />
              <span>
                Site-managed{" "}
                <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-xs text-foreground">
                  {CONFIG_DISPLAY_PATH}
                </code>{" "}
                automatically stores default settings, overrides, and vault path metadata without
                manual edits.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <PikaIcon
                icon={Settings01Icon}
                className="mt-1 size-4 shrink-0 text-brand-purple"
                aria-hidden="true"
              />
              <span>
                Every Markdown section parses into Notion-style blocks you can drag, reorder,
                convert via <code className="font-mono text-xs text-foreground">/</code> commands,
                and link with{" "}
                <code className="font-mono text-xs text-foreground">[[WikiLinks]]</code>.
              </span>
            </li>
          </ul>

          {error && (
            <div
              role="alert"
              className="flex w-full max-w-lg items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              <PikaIcon
                icon={AlertCircleIcon}
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Right Side: Compact Card Matching Left Text Column Height */}
        <Card className="flex h-full flex-col justify-between overflow-hidden rounded-xl border border-border bg-card shadow-none ring-0 lg:col-span-5">
          <div className="flex flex-col gap-1 border-b border-border/80 px-4 py-3 sm:px-6 sm:py-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-base font-semibold tracking-[-0.02em] text-card-foreground sm:text-lg">
                Select Local Vault Folder
              </h2>
              <div className="flex items-center gap-2">
                <PikaIcon
                  icon={FolderIcon}
                  className="size-4 text-brand-purple"
                  aria-hidden="true"
                />
              </div>
            </div>
            <p className="hidden text-xs leading-relaxed text-muted-foreground lg:block">
              Store standard <code className="rounded bg-surface px-1 font-mono">.md</code> notes
              and <code className="rounded bg-surface px-1 font-mono">{CONFIG_DISPLAY_PATH}</code>{" "}
              on disk.
            </p>
          </div>

          <CardContent className="flex flex-1 flex-col justify-between gap-2.5 p-3.5 sm:gap-3.5 sm:p-6">
            <div className="[&_svg]:h-20 sm:[&_svg]:h-28">
              <VaultOnboardingIllustration />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="disk-path-label" className="text-xs text-muted-foreground">
                Vault path label (optional)
              </Label>
              <Input
                id="disk-path-label"
                name="vaultPathLabel"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={vaultPathLabel}
                onChange={(e) => setVaultPathLabel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && supportsDiskApi && !busy) {
                    e.preventDefault();
                    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                    void handleOpenDiskVault();
                  }
                }}
                placeholder="e.g. Course notes"
                aria-describedby="disk-path-label-help"
                className="h-9 bg-surface/60 text-xs"
              />
              <p
                id="disk-path-label-help"
                className="text-[11px] leading-relaxed text-muted-foreground"
              >
                A friendly label shown in your workspace. You pick the real folder next.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <Button
                type="button"
                size="lg"
                disabled={busy || !supportsDiskApi}
                aria-describedby={!supportsDiskApi ? "vault-picker-unavailable" : undefined}
                onClick={handleOpenDiskVault}
                className="group/vault-cta relative flex h-12 w-full cursor-pointer items-center justify-between gap-3 overflow-hidden rounded-full border border-brand-purple/20 bg-brand-purple p-1.5 ps-4 text-sm font-medium text-brand-purple-foreground shadow-[0_14px_34px_-12px_color-mix(in_oklab,var(--brand-purple)_70%,transparent),inset_0_1px_0_color-mix(in_oklab,white_28%,transparent)] transition-all duration-200 hover:bg-brand-purple/94 hover:shadow-[0_18px_40px_-12px_color-mix(in_oklab,var(--brand-purple)_82%,transparent),inset_0_1px_0_color-mix(in_oklab,white_35%,transparent)] active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:cursor-not-allowed disabled:opacity-55"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/20 to-transparent opacity-0 transition-all duration-700 group-hover/vault-cta:left-[120%] group-hover/vault-cta:opacity-100 motion-reduce:hidden"
                />
                <span className="relative z-10 flex items-center gap-2.5">
                  <span className="flex size-7 items-center justify-center rounded-full bg-white/16 dark:bg-black/15">
                    <PikaIcon
                      data-icon="inline-start"
                      icon={FolderIcon}
                      className="size-3.5"
                      aria-hidden="true"
                    />
                  </span>
                  <span className="font-heading text-sm font-semibold tracking-[-0.01em]">
                    {supportsDiskApi
                      ? busy
                        ? "Connecting folder..."
                        : "Choose Local Vault Folder"
                      : "Folder picker unavailable"}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className="relative z-10 flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-brand-purple shadow-xs transition-transform duration-300 ease-out group-hover/vault-cta:scale-105 group-hover/vault-cta:-rotate-45 dark:bg-background dark:text-brand-purple motion-reduce:transition-none motion-reduce:group-hover/vault-cta:transform-none"
                >
                  <PikaIcon data-icon="inline-start" icon={ArrowRightIcon} className="size-4" />
                </span>
              </Button>
              <SampleVaultPreview />
              {savedVaults.length > 0 && (
                <div className="flex flex-col gap-1.5 border-t border-border/70 pt-2">
                  <span className="text-xs font-medium text-muted-foreground">Existing Vaults</span>
                  <div className="flex max-h-28 flex-col gap-1 overflow-y-auto">
                    {savedVaults.slice(0, 5).map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        disabled={busy}
                        aria-busy={busy}
                        onClick={() => void handleOpenSavedVault(entry.id)}
                        className="flex min-h-9 cursor-pointer items-center justify-between gap-2 rounded-lg border border-border/75 bg-surface/55 px-2.5 py-1.5 text-left text-xs transition-colors hover:border-brand-purple/40 hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand-purple disabled:opacity-50 [@media(pointer:coarse)]:min-h-11"
                      >
                        <span className="flex min-w-0 items-center gap-2 font-medium text-foreground">
                          <PikaIcon
                            icon={FolderIcon}
                            className="size-3.5 shrink-0 text-brand-purple"
                            aria-hidden="true"
                          />
                          <span className="truncate">{entry.vaultName}</span>
                        </span>
                        <span className="shrink-0 text-[11px] font-medium text-brand-purple">
                          Open
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {!supportsDiskApi && (
                <p
                  id="vault-picker-unavailable"
                  className="text-xs leading-relaxed text-destructive"
                >
                  Your current browser environment does not expose the File System Access directory
                  picker (<code>showDirectoryPicker</code>). Open Threadboard in a Chromium desktop
                  browser (Chrome or Edge) over localhost or HTTPS to connect your local drive
                  folder.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </main>

      {/* Bottom full-width Notion workspace horizon illustration anchored without scroll */}
      <footer className="site-container relative z-10 w-full shrink-0 max-sm:px-0 [&>div]:mt-0 [&_svg]:h-12 sm:[&_svg]:h-[88px] md:[&_svg]:h-[96px]">
        <FooterHeroEchoDoodle />
      </footer>
    </div>
  );
}
