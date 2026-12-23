import type { Metadata } from "next";
import type { ReactElement } from "react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";

export const metadata: Metadata = {
  title: "Page not found",
  description: "The Threadboard page you requested could not be found.",
};

export default function NotFound(): ReactElement {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-6 py-12">
      <div className="flex max-w-md flex-col items-start gap-4 rounded-2xl border border-border bg-card p-6 shadow-md sm:p-8">
        <span className="font-mono text-xs font-medium tracking-widest text-brand-purple uppercase">
          404
        </span>
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">
          Page not found
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          That page is not in this vault. Open Home or browse the Library to find your notes.
        </p>
        <div className="flex flex-wrap gap-2">
          <Link href="/home" aria-label="Go to Home" className={cn(buttonVariants())}>
            Go to Home
          </Link>
          <Link
            href="/library"
            aria-label="Browse Library"
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            Browse Library
          </Link>
        </div>
      </div>
    </main>
  );
}
