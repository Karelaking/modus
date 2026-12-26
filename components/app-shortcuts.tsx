"use client";

import * as React from "react";
import type { ReactElement } from "react";
import dynamic from "next/dynamic";

import { useTheme } from "@/components/theme-provider";

const AppShortcutsDialog = dynamic(
  () => import("@/components/app-shortcuts-dialog").then((mod) => mod.AppShortcutsDialog),
  { ssr: false },
);

/**
 * App-wide keyboard shortcut listener. The `cmdk` CommandDialog chunk is loaded
 * lazily only when the user first opens the command menu (Ctrl/Cmd+K), keeping it
 * off the initial main-thread bundle on every route.
 */
export function AppShortcuts(): ReactElement | null {
  const { resolvedTheme, setTheme } = useTheme();
  const [commandOpen, setCommandOpen] = React.useState(false);
  const [hasOpened, setHasOpened] = React.useState(false);

  React.useEffect(() => {
    const isEditableTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      if (target.isContentEditable) return true;
      return Boolean(
        target.closest(
          'input, textarea, select, [contenteditable="true"], [role="textbox"], .bn-editor, .excalidraw',
        ),
      );
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing) return;

      const key = event.key.toLowerCase();
      if ((event.metaKey || event.ctrlKey) && (key === "k" || event.code === "KeyK")) {
        // Yield to the vault workspace quick search palette so both dialogs never stack.
        if (event.defaultPrevented || document.querySelector('[data-vault-workspace="true"]')) {
          return;
        }
        event.preventDefault();
        setHasOpened(true);
        setCommandOpen((open) => !open);
        return;
      }

      if (isEditableTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      if (key === "d" || event.code === "KeyD") {
        event.preventDefault();
        setTheme(resolvedTheme === "dark" ? "light" : "dark");
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [resolvedTheme, setTheme]);

  if (!hasOpened) return null;

  return <AppShortcutsDialog open={commandOpen} onOpenChange={setCommandOpen} />;
}
