"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { PikaIcon } from "@pikaicons/react";
import {
  CheckTickCircleIcon,
  ChevronDownIcon,
  RefreshIcon,
  Settings01Icon,
} from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  isOriginStoragePersisted,
  type ModusGlobalConfig,
  type ModusVaultConfig,
  requestOriginStoragePersistence,
  resetConfigOverrides,
  resetOnboardingState,
  resolveEffectiveSettings,
  restoreFactoryDefaults,
  saveCurrentAsVaultDefaults,
  updateConfigOverrides,
  updateGlobalConfig,
  updateVaultPathLabel,
  type VaultConnectionState,
  type VaultEditorSettings,
} from "@/lib/modus-vault";

interface VaultSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  config: ModusVaultConfig;
  globalConfig: ModusGlobalConfig;
  vaultState: VaultConnectionState;
  onConfigUpdated: (next: ModusVaultConfig) => void;
  onGlobalConfigUpdated: (next: ModusGlobalConfig) => void;
  onSyncDisk: () => void;
  onOpenOnboarding: () => void;
}

/**
 * Vault & Global Configuration Dialog:
 * - Project tab: manages per-vault theme, font, width, and defaults in `.modus/config.json`.
 * - Global tab: manages onboarding, browser cache, and persistent origin permissions in browser storage.
 */
export function VaultSettingsDialog({
  open,
  onOpenChange,
  config,
  globalConfig,
  vaultState,
  onConfigUpdated,
  onGlobalConfigUpdated,
  onSyncDisk,
  onOpenOnboarding,
}: VaultSettingsDialogProps) {
  const { setTheme } = useTheme();
  const effective = resolveEffectiveSettings(config);
  const [activeScope, setActiveScope] = React.useState<"project" | "global">("project");
  const [nameDraft, setNameDraft] = React.useState<string | null>(null);
  const [pathDraft, setPathDraft] = React.useState<string | null>(null);
  const [isSubmitting, setSubmitting] = React.useState(false);
  const [originPersisted, setOriginPersisted] = React.useState<boolean | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const resolvedNameDraft = nameDraft ?? config.vaultName;
  const resolvedPathDraft = pathDraft ?? config.vaultPath;

  React.useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void isOriginStoragePersisted().then((persisted) => {
      if (!cancelled) setOriginPersisted(persisted);
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setNameDraft(null);
      setPathDraft(null);
      setError(null);
      setStatusMessage(null);
    }
    onOpenChange(nextOpen);
  };

  const applyGlobalPatch = (patch: Partial<ModusGlobalConfig>, message?: string) => {
    const next = updateGlobalConfig(patch);
    onGlobalConfigUpdated(next);
    setError(null);
    if (message) setStatusMessage(message);
  };

  const handleEnableOriginPersistence = async () => {
    setSubmitting(true);
    setError(null);
    setStatusMessage(null);
    try {
      const granted = await requestOriginStoragePersistence();
      setOriginPersisted(granted);
      setStatusMessage(
        granted
          ? "Origin storage persistence enabled in browser storage."
          : "Browser declined automatic storage persistence; IndexedDB cache remains active.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const applyOverride = async <K extends keyof VaultEditorSettings>(
    key: K,
    value: VaultEditorSettings[K],
  ) => {
    setSubmitting(true);
    setError(null);
    setStatusMessage(null);
    try {
      const next = await updateConfigOverrides({ [key]: value });
      if (key === "theme") {
        setTheme(value as VaultEditorSettings["theme"]);
      }
      onConfigUpdated(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save vault settings.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSavePath = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = resolvedNameDraft.trim();
    const cleanPath = resolvedPathDraft.trim();
    if (!cleanPath && !cleanName) return;
    if (cleanPath === config.vaultPath && cleanName === config.vaultName) return;
    setSubmitting(true);
    setError(null);
    setStatusMessage(null);
    try {
      const next = await updateVaultPathLabel(cleanPath || config.vaultPath, cleanName);
      onConfigUpdated(next);
      setNameDraft(null);
      setPathDraft(null);
      setStatusMessage("Updated vault identity in .modus/config.json.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update vault metadata.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveAsDefaults = async () => {
    setSubmitting(true);
    setError(null);
    setStatusMessage(null);
    try {
      const next = await saveCurrentAsVaultDefaults();
      onConfigUpdated(next);
      setStatusMessage("Saved current preferences as permanent Vault Defaults.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save vault defaults.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async () => {
    setSubmitting(true);
    setError(null);
    setStatusMessage(null);
    try {
      const next = await resetConfigOverrides();
      setTheme(next.defaults.theme);
      onConfigUpdated(next);
      setStatusMessage("Reverted overrides back to this vault's saved defaults.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset vault settings.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRestoreFactory = async () => {
    setSubmitting(true);
    setError(null);
    setStatusMessage(null);
    try {
      const next = await restoreFactoryDefaults();
      setTheme(next.defaults.theme);
      onConfigUpdated(next);
      setStatusMessage("Restored Threadboard factory defaults.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to restore factory defaults.");
    } finally {
      setSubmitting(false);
    }
  };

  const overrideCount = Object.keys(config.overrides).length;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader className="flex flex-col gap-3 pr-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-purple-soft text-brand-purple">
              <PikaIcon icon={Settings01Icon} className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <DialogTitle className="font-heading text-base sm:text-lg">
                Workspace Settings
              </DialogTitle>
              <DialogDescription className="truncate text-xs">
                {activeScope === "project"
                  ? `Project rules in ${config.vaultName}/.modus/config.json`
                  : "Global browser preferences across all vaults"}
              </DialogDescription>
            </div>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={
                activeScope === "project"
                  ? `Project: ${config.vaultName} — Select settings scope`
                  : "Global: Browser — Select settings scope"
              }
              className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-foreground transition-colors outline-none hover:bg-surface/80 focus-visible:ring-2 focus-visible:ring-brand-purple"
            >
              <span className="max-w-44 truncate">
                {activeScope === "project" ? `Project: ${config.vaultName}` : "Global: Browser"}
              </span>
              <PikaIcon
                icon={ChevronDownIcon}
                className="size-3.5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={6} className="w-60 p-1.5">
              <DropdownMenuItem
                onClick={() => {
                  setActiveScope("project");
                  setStatusMessage(null);
                }}
                className="flex cursor-pointer items-center justify-between gap-2 px-2 py-1.5"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium text-foreground">
                    Project ({config.vaultName})
                  </div>
                  <div className="truncate font-mono text-[10px] text-muted-foreground">
                    .modus/config.json
                  </div>
                </div>
                {activeScope === "project" && (
                  <PikaIcon
                    icon={CheckTickCircleIcon}
                    className="size-4 shrink-0 text-brand-purple"
                    aria-hidden="true"
                  />
                )}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  setActiveScope("global");
                  setStatusMessage(null);
                }}
                className="flex cursor-pointer items-center justify-between gap-2 px-2 py-1.5"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium text-foreground">
                    Global (Browser Storage)
                  </div>
                  <div className="truncate font-mono text-[10px] text-muted-foreground">
                    localStorage &amp; IndexedDB
                  </div>
                </div>
                {activeScope === "global" && (
                  <PikaIcon
                    icon={CheckTickCircleIcon}
                    className="size-4 shrink-0 text-brand-purple"
                    aria-hidden="true"
                  />
                )}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </DialogHeader>

        <div className="flex flex-col justify-between gap-3 pt-1 sm:min-h-[404px]">
          {activeScope === "project" ? (
            <>
              <div className="flex flex-col gap-3">
                {/* Compact Vault Identity Bar */}
                <form
                  onSubmit={handleSavePath}
                  aria-busy={isSubmitting}
                  className="grid items-center gap-2 rounded-xl border border-border bg-surface/60 p-2.5 sm:grid-cols-[1fr_1fr_auto]"
                >
                  <Input
                    id="settings-vault-name"
                    name="vaultName"
                    aria-label="Vault name"
                    required
                    minLength={1}
                    value={resolvedNameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    placeholder="Vault Name"
                    className="h-8 bg-background text-xs"
                  />
                  <Input
                    id="settings-vault-path"
                    name="vaultPathLabel"
                    aria-label="Vault display label"
                    required
                    minLength={1}
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={resolvedPathDraft}
                    onChange={(e) => setPathDraft(e.target.value)}
                    placeholder="local://Vault"
                    className="h-8 bg-background font-mono text-xs"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    variant="outline"
                    disabled={
                      isSubmitting ||
                      (resolvedPathDraft.trim() === config.vaultPath &&
                        resolvedNameDraft.trim() === config.vaultName)
                    }
                    className="h-8 px-3 text-xs"
                  >
                    {isSubmitting ? "Saving…" : "Update"}
                  </Button>
                </form>

                {/* Compact Project Preferences Grid (Zero Scrollbar) */}
                <div className="grid gap-x-4 gap-y-2.5 rounded-xl border border-border bg-card p-3.5 sm:grid-cols-2">
                  <fieldset className="flex flex-col gap-1">
                    <legend className="mb-1 text-xs font-medium text-foreground">Theme</legend>
                    <div className="grid grid-cols-3 gap-1 rounded-lg bg-surface p-1">
                      {(["system", "light", "dark"] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          aria-pressed={effective.theme === t}
                          onClick={() => applyOverride("theme", t)}
                          className={`min-h-7 cursor-pointer rounded-md px-2 py-1 text-xs font-medium capitalize transition-colors focus-visible:ring-2 focus-visible:ring-brand-purple/50 focus-visible:outline-none [@media(pointer:coarse)]:min-h-9 ${
                            effective.theme === t
                              ? "bg-brand-purple text-brand-purple-foreground"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <fieldset className="flex flex-col gap-1">
                    <legend className="mb-1 text-xs font-medium text-foreground">
                      Font Family
                    </legend>
                    <div className="grid grid-cols-3 gap-1 rounded-lg bg-surface p-1">
                      {(["sans", "serif", "mono"] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          aria-pressed={effective.fontStyle === f}
                          onClick={() => applyOverride("fontStyle", f)}
                          className={`min-h-7 cursor-pointer rounded-md px-2 py-1 text-xs font-medium capitalize transition-colors focus-visible:ring-2 focus-visible:ring-brand-purple/50 focus-visible:outline-none [@media(pointer:coarse)]:min-h-9 ${
                            effective.fontStyle === f
                              ? "bg-brand-purple text-brand-purple-foreground"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <fieldset className="flex flex-col gap-1">
                    <legend className="mb-1 text-xs font-medium text-foreground">Font Size</legend>
                    <div className="grid grid-cols-3 gap-1 rounded-lg bg-surface p-1">
                      {(["sm", "md", "lg"] as const).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          aria-pressed={effective.fontSize === sz}
                          onClick={() => applyOverride("fontSize", sz)}
                          className={`min-h-7 cursor-pointer rounded-md px-2 py-1 text-xs font-medium uppercase transition-colors focus-visible:ring-2 focus-visible:ring-brand-purple/50 focus-visible:outline-none [@media(pointer:coarse)]:min-h-9 ${
                            effective.fontSize === sz
                              ? "bg-brand-purple text-brand-purple-foreground"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <fieldset className="flex flex-col gap-1">
                    <legend className="mb-1 text-xs font-medium text-foreground">Page Width</legend>
                    <div className="grid grid-cols-2 gap-1 rounded-lg bg-surface p-1">
                      {(["readable", "wide"] as const).map((w) => (
                        <button
                          key={w}
                          type="button"
                          aria-pressed={effective.editorWidth === w}
                          onClick={() => applyOverride("editorWidth", w)}
                          className={`min-h-7 cursor-pointer rounded-md px-2 py-1 text-xs font-medium capitalize transition-colors focus-visible:ring-2 focus-visible:ring-brand-purple/50 focus-visible:outline-none [@media(pointer:coarse)]:min-h-9 ${
                            effective.editorWidth === w
                              ? "bg-brand-purple text-brand-purple-foreground"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {w}
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <fieldset className="flex flex-col gap-1 sm:col-span-2">
                    <legend className="mb-1 text-xs font-medium text-foreground">
                      Auto-Save Delay
                    </legend>
                    <div className="grid grid-cols-3 gap-1 rounded-lg bg-surface p-1">
                      {([300, 600, 1500] as const).map((ms) => (
                        <button
                          key={ms}
                          type="button"
                          aria-pressed={effective.autoSaveMs === ms}
                          onClick={() => applyOverride("autoSaveMs", ms)}
                          className={`min-h-7 cursor-pointer rounded-md px-2 py-1 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-brand-purple/50 focus-visible:outline-none [@media(pointer:coarse)]:min-h-9 ${
                            effective.autoSaveMs === ms
                              ? "bg-brand-purple text-brand-purple-foreground"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {ms < 1000 ? `${ms}ms` : `${ms / 1000}s`}
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <div className="grid gap-3 border-t border-border/70 pt-2.5 sm:col-span-2 sm:grid-cols-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <Label
                          htmlFor="settings-show-outline"
                          className="cursor-pointer text-xs font-medium text-foreground"
                        >
                          Outline Panel
                        </Label>
                        <div className="truncate text-[11px] text-muted-foreground">
                          Headings &amp; WikiLinks
                        </div>
                      </div>
                      <Switch
                        id="settings-show-outline"
                        checked={effective.showOutline}
                        onCheckedChange={(checked) => applyOverride("showOutline", checked)}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <Label
                          htmlFor="settings-show-word-count"
                          className="cursor-pointer text-xs font-medium text-foreground"
                        >
                          Word Counts
                        </Label>
                        <div className="truncate text-[11px] text-muted-foreground">
                          Top editor stats strip
                        </div>
                      </div>
                      <Switch
                        id="settings-show-word-count"
                        checked={effective.showWordCount}
                        onCheckedChange={(checked) => applyOverride("showWordCount", checked)}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="min-h-4 text-[11px]">
                  {error ? (
                    <span role="alert" className="text-destructive">
                      {error}
                    </span>
                  ) : statusMessage ? (
                    <output className="text-brand-purple">{statusMessage}</output>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isSubmitting || overrideCount === 0}
                      onClick={handleReset}
                      className="h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                    >
                      <PikaIcon
                        data-icon="inline-start"
                        icon={RefreshIcon}
                        className="size-3.5"
                        aria-hidden="true"
                      />
                      <span>Reset ({overrideCount})</span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isSubmitting}
                      onClick={handleRestoreFactory}
                      className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                    >
                      Factory defaults
                    </Button>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    disabled={isSubmitting || overrideCount === 0}
                    onClick={handleSaveAsDefaults}
                    className="h-8 rounded-full bg-brand-purple px-3.5 text-xs text-brand-purple-foreground hover:bg-brand-purple/90"
                  >
                    Save as Vault Defaults
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-3">
                {/* Onboarding & Startup Scope */}
                <div className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex flex-col">
                      <Label
                        htmlFor="settings-skip-onboarding"
                        className="cursor-pointer text-xs font-medium text-foreground"
                      >
                        Skip Onboarding on Startup
                      </Label>
                      <span className="text-[11px] text-muted-foreground">
                        Saved in browser storage to auto-resume across all projects.
                      </span>
                    </div>
                    <Switch
                      id="settings-skip-onboarding"
                      checked={globalConfig.onboardingCompleted}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          applyGlobalPatch(
                            {
                              onboardingCompleted: true,
                              onboardingDismissedAt: new Date().toISOString(),
                            },
                            "Onboarding marked complete in browser storage.",
                          );
                        } else {
                          const next = resetOnboardingState();
                          onGlobalConfigUpdated(next);
                          setStatusMessage("Onboarding will display again on fresh setup.");
                        }
                      }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5">
                    <span className="text-[11px] text-muted-foreground">
                      Status:{" "}
                      <strong className="font-medium text-foreground">
                        {globalConfig.onboardingCompleted
                          ? "Completed (Global)"
                          : "First-run setup"}
                      </strong>
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={onOpenOnboarding}
                      className="h-7 px-2.5 text-xs"
                    >
                      Open Onboarding
                    </Button>
                  </div>
                </div>

                {/* Browser Vault Cache & Delete Confirmation */}
                <div className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex flex-col">
                      <Label
                        htmlFor="settings-browser-cache"
                        className="cursor-pointer text-xs font-medium text-foreground"
                      >
                        Persistent Browser Vault Cache
                      </Label>
                      <span className="text-[11px] text-muted-foreground">
                        Loads IndexedDB snapshots immediately across Back navigation and reloads.
                      </span>
                    </div>
                    <Switch
                      id="settings-browser-cache"
                      checked={globalConfig.rememberVaultCacheInBrowser}
                      onCheckedChange={(checked) =>
                        applyGlobalPatch(
                          { rememberVaultCacheInBrowser: checked },
                          checked
                            ? "Enabled seamless browser vault cache across navigations."
                            : "Disabled browser vault cache.",
                        )
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-border/70 pt-2.5">
                    <div className="flex flex-col">
                      <Label
                        htmlFor="settings-confirm-delete"
                        className="cursor-pointer text-xs font-medium text-foreground"
                      >
                        Confirm Before Deleting Pages &amp; Folders
                      </Label>
                      <span className="text-[11px] text-muted-foreground">
                        Global delete prompt setting across every vault.
                      </span>
                    </div>
                    <Switch
                      id="settings-confirm-delete"
                      checked={globalConfig.confirmBeforeDelete}
                      onCheckedChange={(checked) =>
                        applyGlobalPatch(
                          { confirmBeforeDelete: checked },
                          "Updated global delete confirmation preference.",
                        )
                      }
                    />
                  </div>
                </div>

                {/* Origin Storage & Sync */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/80 bg-surface/60 p-3">
                  <div className="flex flex-col gap-0.5 text-[11px]">
                    <span className="font-medium text-foreground">
                      Origin Storage &amp; Disk Access
                    </span>
                    <span className="text-muted-foreground">
                      Origin:{" "}
                      <strong className="font-mono text-foreground">
                        {originPersisted === null
                          ? "Checking..."
                          : originPersisted
                            ? "Persisted"
                            : "Standard"}
                      </strong>{" "}
                      · Sync:{" "}
                      <strong className="font-mono text-foreground">
                        {vaultState.syncSource === "browser-cache"
                          ? "Browser Cache"
                          : vaultState.permissionState === "granted"
                            ? "Live Read/Write"
                            : "Read/Prompt"}
                      </strong>
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {vaultState.syncSource === "browser-cache" && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={onSyncDisk}
                        className="h-8 rounded-full bg-brand-purple px-3 text-xs text-brand-purple-foreground hover:bg-brand-purple/90"
                      >
                        Authorize &amp; Sync
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isSubmitting || originPersisted === true}
                      onClick={() => void handleEnableOriginPersistence()}
                      className="h-8 text-xs"
                    >
                      {originPersisted ? "Origin Persisted" : "Persist Storage"}
                    </Button>
                  </div>
                </div>
              </div>

              <div className="min-h-4 text-[11px]">
                {error ? (
                  <span role="alert" className="text-destructive">
                    {error}
                  </span>
                ) : statusMessage ? (
                  <output className="text-brand-purple">{statusMessage}</output>
                ) : null}
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
