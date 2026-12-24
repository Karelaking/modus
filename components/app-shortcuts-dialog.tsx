"use client";

import * as React from "react";
import type { ReactElement } from "react";
import { useRouter } from "next/navigation";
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

import { useTheme } from "@/components/theme-provider";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

export interface AppShortcutsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AppShortcutsDialog({
  open,
  onOpenChange,
}: AppShortcutsDialogProps): ReactElement {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();

  const runCommand = React.useCallback(
    (action: () => void) => {
      onOpenChange(false);
      action();
    },
    [onOpenChange],
  );

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Command menu"
      description="Search pages, navigate workspace areas, or change appearance."
    >
      <Command loop>
        <CommandInput placeholder="Type a command or search…" />
        <CommandList>
          <CommandEmpty>No matching commands found.</CommandEmpty>
          <CommandGroup heading="Workspace">
            <CommandItem value="home" onSelect={() => runCommand(() => router.push("/home"))}>
              <PikaIcon icon={HomeSimpleIcon} className="size-4" aria-hidden="true" />
              <span>Home</span>
            </CommandItem>
            <CommandItem value="library" onSelect={() => runCommand(() => router.push("/library"))}>
              <PikaIcon icon={File02Icon} className="size-4" aria-hidden="true" />
              <span>Library</span>
            </CommandItem>
            <CommandItem value="canvas" onSelect={() => runCommand(() => router.push("/canvas"))}>
              <PikaIcon icon={LayerThreeIcon} className="size-4" aria-hidden="true" />
              <span>Canvas</span>
            </CommandItem>
            <CommandItem value="map" onSelect={() => runCommand(() => router.push("/map"))}>
              <PikaIcon icon={MapIcon} className="size-4" aria-hidden="true" />
              <span>Knowledge map</span>
            </CommandItem>
          </CommandGroup>
          <CommandGroup heading="Appearance">
            <CommandItem
              value="search pages"
              onSelect={() =>
                runCommand(() => {
                  router.push("/library");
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
