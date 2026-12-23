"use client";

import * as React from "react";
import { useTheme } from "next-themes";

type ThemedScreenshotProps = {
  light: string;
  dark: string;
  alt: string;
  width: number;
  height: number;
  sizes?: string;
  className?: string;
};

const emptySubscribe = () => () => {};

export function ThemedScreenshot({
  light,
  dark,
  alt,
  width,
  height,
  sizes,
  className,
}: ThemedScreenshotProps) {
  const { resolvedTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const src = mounted && resolvedTheme === "dark" ? dark : light;

  return (
    // eslint-disable-next-line @next/next/no-img-element -- static local screenshots; themed swap avoids double download
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      sizes={sizes}
      loading="lazy"
      decoding="async"
      fetchPriority="low"
      className={className}
    />
  );
}
