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
      return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setHasOpened(true);
        setCommandOpen((open) => !open);
        return;
      }

      if (isEditableTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      if (event.key.toLowerCase() === "d" || (event.shiftKey && event.key.toLowerCase() === "d")) {
        event.preventDefault();
        setTheme(resolvedTheme === "dark" ? "light" : "dark");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [resolvedTheme, setTheme]);

  if (!hasOpened) return null;

  return <AppShortcutsDialog open={commandOpen} onOpenChange={setCommandOpen} />;
}
