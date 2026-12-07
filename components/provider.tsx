"use client";

import * as React from "react";
import dynamic from "next/dynamic";

import { ThemeProvider, type ThemeProviderProps } from "@/components/theme-provider";
import { DirectionProvider } from "@/components/ui/direction";
import type { Toaster as ToasterType } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";

const LazyToaster = dynamic(() => import("@/components/ui/toast").then((m) => m.Toaster), {
  ssr: false,
});

type ProviderSlot = (children: React.ReactNode) => React.ReactNode;

function withProvider<P extends { children?: React.ReactNode }>(
  Component: React.ComponentType<P>,
  props?: Omit<P, "children">,
): ProviderSlot {
  return function ProviderWrapper(children: React.ReactNode) {
    const mergedProps = { ...props, children } as P;
    return <Component {...mergedProps} />;
  };
}

function composeProviders(
  providers: readonly ProviderSlot[],
  children: React.ReactNode,
): React.ReactNode {
  return providers.reduceRight((acc, wrap) => wrap(acc), children);
}

export interface ProviderProps {
  children: React.ReactNode;
  theme?: Omit<ThemeProviderProps, "children"> | false;
  direction?: React.ComponentProps<typeof DirectionProvider>["direction"];
  tooltip?: Omit<React.ComponentProps<typeof TooltipProvider>, "children"> | false;
  toaster?: Omit<React.ComponentProps<typeof ToasterType>, "children"> | false;
}

/**
 * Root client provider composition boundary for global UI and app providers.
 * Add new global providers to the `providers` list in outer-to-inner order.
 */
export function Provider({
  children,
  theme,
  direction,
  tooltip,
  toaster,
}: ProviderProps): React.ReactNode {
  const providers: ProviderSlot[] = [];

  if (theme !== false) {
    providers.push(withProvider(ThemeProvider, theme));
  }

  if (direction !== undefined) {
    providers.push(withProvider(DirectionProvider, { direction }));
  }

  if (tooltip !== false) {
    providers.push(withProvider(TooltipProvider, tooltip));
  }

  if (toaster !== false) {
    providers.push(withProvider(LazyToaster, toaster));
  }

  return composeProviders(providers, children);
}

export default Provider;
