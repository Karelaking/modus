"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { PikaIcon } from "@pikaicons/react";
import { RefreshIcon, Settings01Icon } from "@pikaicons/core-free";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  type ModusVaultConfig,
  resetConfigOverrides,
  resolveEffectiveSettings,
  updateConfigOverrides,
  updateVaultPathLabel,
  type VaultEditorSettings,
} from "@/lib/modus-vault";

interface VaultSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  config: ModusVaultConfig;
  onConfigUpdated: (next: ModusVaultConfig) => void;
}

/**
 * Vault Configuration Dialog: manages default-setting overrides written to `.modus/config.json`
 * while displaying a read-only live preview of the site-managed configuration file.
 */
export function VaultSettingsDialog({
  open,
  onOpenChange,
  config,
  onConfigUpdated,
}: VaultSettingsDialogProps) {
  const { setTheme } = useTheme();
  const effective = resolveEffectiveSettings(config);
  const [pathDraft, setPathDraft] = React.useState(config.vaultPath);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setPathDraft(config.vaultPath);
      setError(null);
    }
    onOpenChange(nextOpen);
  };

  const applyOverride = async <K extends keyof VaultEditorSettings>(
    key: K,
    value: VaultEditorSettings[K],
  ) => {
    setSaving(true);
    setError(null);
    try {
      const next = await updateConfigOverrides({ [key]: value });
      if (key === "theme") {
        setTheme(value as VaultEditorSettings["theme"]);
      }
      onConfigUpdated(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save vault settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleSavePath = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pathDraft.trim() || pathDraft.trim() === config.vaultPath) return;
    setSaving(true);
    setError(null);
    try {
      const next = await updateVaultPathLabel(pathDraft.trim());
      onConfigUpdated(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update display label.");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    setError(null);
    try {
      const next = await resetConfigOverrides();
      setTheme(next.defaults.theme);
      onConfigUpdated(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset vault settings.");
    } finally {
      setSaving(false);
    }
  };

  const overrideCount = Object.keys(config.overrides).length;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-brand-purple-soft text-brand-purple">
              <PikaIcon icon={Settings01Icon} className="size-4" aria-hidden="true" />
            </span>
            <div>
              <DialogTitle className="font-heading text-lg">Vault Settings</DialogTitle>
              <DialogDescription className="text-xs">
                Customize your workspace display label and editor preferences.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex flex-col gap-5 pt-2">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {error}
            </div>
          )}

          {/* Vault Display Label */}
          <form
            onSubmit={handleSavePath}
            className="flex flex-col gap-2 rounded-xl border border-border bg-surface/60 p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="settings-vault-path" className="text-xs font-medium text-foreground">
                Vault Display Label
              </Label>
              <span className="rounded-full bg-card px-2 py-0.5 font-mono text-[11px] text-muted-foreground ring-1 ring-border">
                Local Folder: {config.vaultName}
              </span>
            </div>
            <div className="flex gap-2">
              <Input
                id="settings-vault-path"
                name="vaultPathLabel"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={pathDraft}
                onChange={(e) => setPathDraft(e.target.value)}
                className="h-9 font-mono text-xs"
              />
              <Button
                type="submit"
                size="sm"
                variant="outline"
                disabled={saving || pathDraft.trim() === config.vaultPath}
                className="h-9 shrink-0"
              >
                Update
              </Button>
            </div>
          </form>

          {/* Editable Overrides */}
          <div className="grid gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-foreground">Theme Override</span>
              <fieldset className="grid grid-cols-3 gap-1 rounded-lg bg-surface p-1">
                <legend className="sr-only">Theme override</legend>
                {(["system", "light", "dark"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={effective.theme === t}
                    onClick={() => applyOverride("theme", t)}
                    className={`cursor-pointer rounded-md px-2 py-1.5 text-xs font-medium capitalize transition-colors focus-visible:ring-2 focus-visible:ring-brand-purple/40 focus-visible:outline-none ${
                      effective.theme === t
                        ? "bg-brand-purple text-brand-purple-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </fieldset>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-foreground">Editor Typography</span>
              <fieldset className="grid grid-cols-3 gap-1 rounded-lg bg-surface p-1">
                <legend className="sr-only">Editor typography</legend>
                {(["sans", "serif", "mono"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={effective.fontStyle === f}
                    onClick={() => applyOverride("fontStyle", f)}
                    className={`cursor-pointer rounded-md px-2 py-1.5 text-xs font-medium capitalize transition-colors focus-visible:ring-2 focus-visible:ring-brand-purple/40 focus-visible:outline-none ${
                      effective.fontStyle === f
                        ? "bg-brand-purple text-brand-purple-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </fieldset>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-foreground">Font Size</span>
              <fieldset className="grid grid-cols-3 gap-1 rounded-lg bg-surface p-1">
                <legend className="sr-only">Font size</legend>
                {(["sm", "md", "lg"] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    aria-pressed={effective.fontSize === sz}
                    onClick={() => applyOverride("fontSize", sz)}
                    className={`cursor-pointer rounded-md px-2 py-1.5 text-xs font-medium uppercase transition-colors focus-visible:ring-2 focus-visible:ring-brand-purple/40 focus-visible:outline-none ${
                      effective.fontSize === sz
                        ? "bg-brand-purple text-brand-purple-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </fieldset>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-foreground">Page Width</span>
              <fieldset className="grid grid-cols-2 gap-1 rounded-lg bg-surface p-1">
                <legend className="sr-only">Page width</legend>
                {(["readable", "wide"] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    aria-pressed={effective.editorWidth === w}
                    onClick={() => applyOverride("editorWidth", w)}
                    className={`cursor-pointer rounded-md px-2 py-1.5 text-xs font-medium capitalize transition-colors focus-visible:ring-2 focus-visible:ring-brand-purple/40 focus-visible:outline-none ${
                      effective.editorWidth === w
                        ? "bg-brand-purple text-brand-purple-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </fieldset>
            </div>

            <div className="flex items-center justify-between gap-3 sm:col-span-2">
              <div className="flex flex-col">
                <span className="text-xs font-medium text-foreground">Show Outline Panel</span>
                <span className="text-[11px] text-muted-foreground">
                  Display document headings &amp; [[WikiLinks]] beside the block editor
                </span>
              </div>
              <Switch
                checked={effective.showOutline}
                onCheckedChange={(checked) => applyOverride("showOutline", checked)}
                aria-label="Show outline panel"
              />
            </div>

            <div className="flex items-center justify-between gap-3 sm:col-span-2">
              <div className="flex flex-col">
                <span className="text-xs font-medium text-foreground">
                  Show Block &amp; Word Counts
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Display live counts in the editor top status strip
                </span>
              </div>
              <Switch
                checked={effective.showWordCount}
                onCheckedChange={(checked) => applyOverride("showWordCount", checked)}
                aria-label="Show block and word counts"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={saving || overrideCount === 0}
              onClick={handleReset}
              className="h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <PikaIcon icon={RefreshIcon} className="size-3.5" aria-hidden="true" />
              <span>Reset to defaults ({overrideCount})</span>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
