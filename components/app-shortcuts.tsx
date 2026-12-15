"use client";

import * as React from "react";
import type { ReactElement } from "react";
import { useRouter } from "next/navigation";

import { useTheme } from "@/components/theme-provider";
import { PikaIcon } from "@pikaicons/react";
import {
  File02Icon,
  HomeSimpleIcon,
  LayerThreeIcon,
  MapIcon,
  MoonIcon,
  SearchIcon,
  SunIcon,
} from "@pikaicons/core-free";

import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

/**
 * App-wide command menu and keyboard shortcuts. Keeps navigation and theme
 * switching reachable from every route without duplicating workspace state.
 */
export function AppShortcuts(): ReactElement {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [commandOpen, setCommandOpen] = React.useState(false);

  const runCommand = React.useCallback((action: () => void) => {
    setCommandOpen(false);
    action();
  }, []);

  React.useEffect(() => {
    const isEditableTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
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

  return (
    <CommandDialog
      open={commandOpen}
      onOpenChange={setCommandOpen}
      title="Command menu"
      description="Search pages, navigate workspace areas, or change appearance."
    >
      <Command loop>
        <CommandInput placeholder="Type a command or search…" />
        <CommandList>
          <CommandEmpty>No matching commands found.</CommandEmpty>
          <CommandGroup heading="Workspace">
            <CommandItem value="home" onSelect={() => runCommand(() => router.push("/dashboard"))}>
              <PikaIcon icon={HomeSimpleIcon} className="size-4" aria-hidden="true" />
              <span>Home</span>
            </CommandItem>
            <CommandItem
              value="library"
              onSelect={() => runCommand(() => router.push("/dashboard/recent"))}
            >
              <PikaIcon icon={File02Icon} className="size-4" aria-hidden="true" />
              <span>Library</span>
            </CommandItem>
            <CommandItem
              value="canvas"
              onSelect={() => runCommand(() => router.push("/dashboard/canvas"))}
            >
              <PikaIcon icon={LayerThreeIcon} className="size-4" aria-hidden="true" />
              <span>Canvas</span>
            </CommandItem>
            <CommandItem
              value="map"
              onSelect={() => runCommand(() => router.push("/dashboard/map"))}
            >
              <PikaIcon icon={MapIcon} className="size-4" aria-hidden="true" />
              <span>Knowledge map</span>
            </CommandItem>
          </CommandGroup>
          <CommandGroup heading="Appearance">
            <CommandItem
              value="search pages"
              onSelect={() =>
                runCommand(() => {
                  router.push("/dashboard/recent");
                  window.setTimeout(() => {
                    document
                      .querySelector<HTMLButtonElement>('[aria-label="Search pages"]')
                      ?.click();
                  }, 0);
                })
              }
            >
              <PikaIcon icon={SearchIcon} className="size-4" aria-hidden="true" />
              <span>Search pages</span>
            </CommandItem>
            <CommandItem
              value="toggle theme"
              onSelect={() =>
                runCommand(() => setTheme(resolvedTheme === "dark" ? "light" : "dark"))
              }
            >
              <PikaIcon
                icon={resolvedTheme === "dark" ? SunIcon : MoonIcon}
                className="size-4"
                aria-hidden="true"
              />
              <span>Switch to {resolvedTheme === "dark" ? "light" : "dark"} theme</span>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
