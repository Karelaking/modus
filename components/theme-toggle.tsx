"use client";

import * as React from "react";
import { flushSync } from "react-dom";
import { PikaIcon } from "@pikaicons/react";
import { MoonIcon, SunIcon } from "@pikaicons/core-free";

import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";

interface ThemeToggleProps {
  onThemeChange?: (nextTheme: "light" | "dark") => void;
  /** Size class for the sun/moon glyph (defaults to the standard size-4). */
  iconClassName?: string;
}

type ViewTransitionLike = {
  ready: Promise<void>;
  finished: Promise<void>;
};

type ViewTransitionDocument = Document & {
  startViewTransition?: (updateCallback: () => void) => ViewTransitionLike;
};

const emptySubscribe = () => () => {};
let activeThemeTransition = false;

export function ThemeToggle({
  onThemeChange,
  iconClassName = "size-4",
}: ThemeToggleProps = {}): React.ReactNode {
  const { resolvedTheme, setTheme } = useTheme();
  const buttonRef = React.useRef<HTMLButtonElement | null>(null);
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const ariaLabel = !mounted
    ? "Toggle theme"
    : resolvedTheme === "dark"
      ? "Switch to light theme"
      : "Switch to dark theme";

  const handleToggle = React.useCallback(() => {
    const nextTheme: "light" | "dark" = resolvedTheme === "dark" ? "light" : "dark";
    const applyTheme = () => {
      // Update root class synchronously so View Transitions capture the exact target frame.
      document.documentElement.classList.toggle("dark", nextTheme === "dark");
      document.documentElement.style.colorScheme = nextTheme;
      setTheme(nextTheme);
      onThemeChange?.(nextTheme);
    };

    const doc = document as ViewTransitionDocument;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!doc.startViewTransition || prefersReduced || activeThemeTransition) {
      applyTheme();
      return;
    }

    const rect = buttonRef.current?.getBoundingClientRect();
    const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const y = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
    const maxRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );
    const goingDark = nextTheme === "dark";
    const root = document.documentElement;

    activeThemeTransition = true;
    root.dataset.themeTransition = goingDark ? "to-dark" : "to-light";

    let transition: ViewTransitionLike;
    try {
      transition = doc.startViewTransition(() => {
        flushSync(applyTheme);
      });
    } catch {
      delete root.dataset.themeTransition;
      activeThemeTransition = false;
      applyTheme();
      return;
    }

    void transition.ready
      .then(() => {
        const startClip = `circle(${goingDark ? maxRadius : 0}px at ${x}px ${y}px)`;
        const endClip = `circle(${goingDark ? 0 : maxRadius}px at ${x}px ${y}px)`;
        root.animate(
          { clipPath: [startClip, endClip] },
          {
            duration: goingDark ? 520 : 560,
            easing: goingDark ? "cubic-bezier(0.4, 0, 0.2, 1)" : "cubic-bezier(0.22, 1, 0.36, 1)",
            pseudoElement: goingDark
              ? "::view-transition-old(root)"
              : "::view-transition-new(root)",
          },
        );
      })
      .catch(() => {
        // Transition skipped or aborted; theme is already applied cleanly.
      });

    void transition.finished.finally(() => {
      delete root.dataset.themeTransition;
      activeThemeTransition = false;
    });
  }, [onThemeChange, resolvedTheme, setTheme]);

  return (
    <Button
      ref={buttonRef}
      type="button"
      variant="ghost"
      size="icon"
      aria-label={ariaLabel}
      onClick={handleToggle}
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
