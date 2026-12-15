"use client";

import * as React from "react";
import type { ReactElement } from "react";
import Link from "next/link";

import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "cn";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}): ReactElement {
  React.useEffect(() => {
    console.error("Route error", error);
  }, [error]);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-6 py-12">
      <div className="flex max-w-md flex-col items-start gap-4 rounded-2xl border border-border bg-card p-6 shadow-md sm:p-8">
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">
          Something went wrong
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          This page could not finish loading. Try again, or return to a known workspace view.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={reset}>
            Try again
          </Button>
          <Link
            href="/dashboard"
            aria-label="Go to Home"
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            Go to Home
          </Link>
        </div>
        {error.digest && (
          <p className="font-mono text-xs text-muted-foreground">Reference: {error.digest}</p>
        )}
      </div>
    </main>
  );
}
