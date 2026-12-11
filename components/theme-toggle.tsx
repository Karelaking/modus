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
      aria-label="Toggle color theme"
      onClick={() => {
        const nextTheme = resolvedTheme === "dark" ? "light" : "dark";
        setTheme(nextTheme);
        onThemeChange?.(nextTheme);
      }}
      className="size-10 rounded-full text-foreground/80 hover:bg-foreground/8 hover:text-foreground md:size-9"
    >
      <PikaIcon
        icon={SunIcon}
        className={`hidden ${iconClassName} dark:block`}
        aria-hidden="true"
      />
      <PikaIcon
        icon={MoonIcon}
        className={`block ${iconClassName} dark:hidden`}
        aria-hidden="true"
      />
    </Button>
  );
}
