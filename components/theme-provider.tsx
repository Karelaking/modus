"use client";

import * as React from "react";
import {
  ThemeProvider as NextThemesProvider,
  type ThemeProviderProps as NextThemesProviderProps,
  useTheme,
} from "next-themes";

export interface ThemeProviderProps extends NextThemesProviderProps {
  /**
   * Sync `<meta name="theme-color">` from the resolved CSS background in `globals.css`.
   * Set to `false` to disable dynamic meta tag updates.
   */
  syncThemeColor?: boolean;
}

function ThemeColorSync({ enabled }: { enabled: boolean }) {
  const { theme, resolvedTheme } = useTheme();

  React.useEffect(() => {
    if (!enabled || typeof document === "undefined") {
      return;
    }

    const existingOverride = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"][data-theme-sync="true"]',
    );

    if (theme === "system") {
      existingOverride?.remove();
      return;
    }

    // Read the resolved background color defined by `:root` / `.dark` in `globals.css`.
    const color = getComputedStyle(document.body).backgroundColor;
    if (!color || color === "rgba(0, 0, 0, 0)" || color === "transparent") {
      existingOverride?.remove();
      return;
    }

    if (existingOverride) {
      existingOverride.content = color;
      return;
    }

    const meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.content = color;
    meta.setAttribute("data-theme-sync", "true");
    document.head.appendChild(meta);
  }, [enabled, theme, resolvedTheme]);

  return null;
}

/**
 * Scalable, FOUC-free theme provider configured for Tailwind CSS `.dark` classes,
 * system preference tracking, native `color-scheme` support, and CSS-driven theme colors.
 *
 * Requires `suppressHydrationWarning` on `<html>` in the root layout.
 */
export function ThemeProvider({
  children,
  attribute = "class",
  defaultTheme = "system",
  enableSystem = true,
  enableColorScheme = true,
  disableTransitionOnChange = true,
  syncThemeColor = true,
  ...props
}: ThemeProviderProps): React.ReactNode {
  return (
    <NextThemesProvider
      attribute={attribute}
      defaultTheme={defaultTheme}
      enableSystem={enableSystem}
      enableColorScheme={enableColorScheme}
      disableTransitionOnChange={disableTransitionOnChange}
      {...props}
    >
      <ThemeColorSync enabled={syncThemeColor} />
      {children}
    </NextThemesProvider>
  );
}

export { useTheme };
export default ThemeProvider;
