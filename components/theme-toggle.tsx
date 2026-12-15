"use client";

import * as React from "react";
import { PikaIcon } from "@pikaicons/react";
import { MoonIcon, SunIcon } from "@pikaicons/core-free";

import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";

interface ThemeToggleProps {
  onThemeChange?: (nextTheme: "light" | "dark") => void;
  /** Size class for the sun/moon glyph (defaults to the standard size-4). */
  iconClassName?: string;
}

export function ThemeToggle({
  onThemeChange,
  iconClassName = "size-4",
}: ThemeToggleProps = {}): React.ReactNode {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={resolvedTheme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      onClick={() => {
        const nextTheme = resolvedTheme === "dark" ? "light" : "dark";
        setTheme(nextTheme);
        onThemeChange?.(nextTheme);
      }}
      className="size-10 rounded-full text-foreground/80 hover:bg-foreground/8 hover:text-foreground focus-visible:ring-ring/70 md:size-9"
    >
      <PikaIcon
        data-icon="inline-start"
        icon={SunIcon}
        className={`hidden ${iconClassName} dark:block`}
        aria-hidden="true"
      />
      <PikaIcon
        data-icon="inline-start"
        icon={MoonIcon}
        className={`block ${iconClassName} dark:hidden`}
        aria-hidden="true"
      />
    </Button>
  );
}
