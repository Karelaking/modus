"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import { MoonIcon, SunIcon } from "@pikaicons/core-free";

import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";

const emptySubscribe = () => () => {};

export function ThemeToggle(): React.ReactNode {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const isDark = mounted && resolvedTheme === "dark";

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="min-h-9 min-w-9 text-muted-foreground hover:text-foreground"
    >
      {isDark ? (
        <PikaIcon icon={SunIcon} aria-hidden="true" />
      ) : (
        <PikaIcon icon={MoonIcon} aria-hidden="true" />
      )}
    </Button>
  );
}
