import { Skeleton } from "@/components/ui/skeleton";

interface VaultWorkspaceSkeletonProps {
  mode?: "home" | "library" | "canvas" | "map";
}

const ROW_WIDTHS = ["w-48", "w-36", "w-56", "w-44", "w-60", "w-40", "w-52"];

/**
 * Full-workspace structural skeleton mirroring the clean Notion-style sidebar and Library/Home view.
 * Safe for both Server Component Suspense fallbacks and Client hydration states.
 */
export function VaultWorkspaceSkeleton({ mode = "library" }: VaultWorkspaceSkeletonProps) {
  return (
    <div
      className="flex min-h-dvh w-full bg-background text-foreground"
      aria-busy="true"
      aria-label="Loading workspace"
    >
      {/* Left Sidebar Skeleton */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-sidebar-border bg-sidebar p-3 md:flex">
        <div className="flex flex-col gap-5">
          {/* Top collapse + compose row */}
          <div className="flex items-center justify-between gap-2 px-1 pt-0.5">
            <div className="flex items-center gap-2">
              <Skeleton className="size-6 rounded-md" />
              <Skeleton className="h-4 w-24 rounded-md" />
            </div>
            <Skeleton className="size-6 rounded-md" />
          </div>

          {/* Search trigger skeleton */}
          <Skeleton className="h-8 w-full rounded-lg" />

          {/* Primary nav items */}
          <div className="flex flex-col gap-1.5 px-1">
            <Skeleton className="h-7 w-full rounded-md" />
            <Skeleton className="h-7 w-full rounded-md" />
            <Skeleton className="h-7 w-4/5 rounded-md" />
          </div>

          {/* Favorites section */}
          <div className="flex flex-col gap-2 px-1">
            <Skeleton className="h-3 w-16 rounded" />
            <Skeleton className="h-6 w-5/6 rounded-md" />
            <Skeleton className="h-6 w-3/4 rounded-md" />
          </div>

          {/* Vault root section */}
          <div className="flex flex-col gap-2 px-1">
            <Skeleton className="h-3 w-14 rounded" />
            <Skeleton className="h-6 w-full rounded-md" />
            <Skeleton className="h-6 w-11/12 rounded-md" />
            <Skeleton className="h-6 w-4/5 rounded-md" />
            <Skeleton className="h-6 w-5/6 rounded-md" />
          </div>
        </div>

        {/* Footer skeleton */}
        <div className="flex items-center justify-between border-t border-sidebar-border pt-3">
          <Skeleton className="h-4 w-24 rounded" />
          <div className="flex items-center gap-1.5">
            <Skeleton className="size-6 rounded-md" />
            <Skeleton className="size-6 rounded-md" />
          </div>
        </div>
      </aside>

      {/* Main Content Skeleton */}
      <main className="min-w-0 flex-1">
        {/* Mobile-Only Top Nav Skeleton */}
        <div className="flex h-12 items-center justify-between border-b border-border/80 px-3 md:hidden">
          <div className="flex items-center gap-2">
            <Skeleton className="size-8 rounded-lg" />
            <Skeleton className="h-4 w-20 rounded" />
          </div>
          <div className="flex items-center gap-1.5">
            <Skeleton className="size-8 rounded-lg" />
            <Skeleton className="size-8 rounded-lg" />
            <Skeleton className="size-8 rounded-lg" />
            <Skeleton className="size-8 rounded-lg" />
          </div>
        </div>

        {mode === "canvas" ? (
          <div className="flex h-[calc(100dvh-3rem)] flex-col md:h-dvh">
            <div className="flex items-center justify-between border-b border-border/80 px-4 py-2.5 sm:px-6">
              <div className="flex items-center gap-2.5">
                <Skeleton className="h-5 w-16 rounded-md" />
                <Skeleton className="h-4 w-36 rounded" />
              </div>
              <div className="flex items-center gap-2">
                <Skeleton className="h-8 w-24 rounded-md" />
                <Skeleton className="h-8 w-20 rounded-md" />
              </div>
            </div>
            <div className="flex flex-1 items-center justify-center bg-surface/35 p-6">
              <Skeleton className="h-full max-h-96 w-full max-w-3xl rounded-2xl" />
            </div>
          </div>
        ) : mode === "map" ? (
          <div className="flex h-[calc(100dvh-3rem)] flex-col md:h-dvh">
            <div className="flex items-center justify-between border-b border-border/80 px-4 py-3 sm:px-6">
              <div className="flex items-center gap-2.5">
                <Skeleton className="size-8 rounded-lg" />
                <div className="flex flex-col gap-1.5">
                  <Skeleton className="h-4 w-32 rounded" />
                  <Skeleton className="hidden h-3 w-56 rounded sm:block" />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Skeleton className="h-8 w-40 rounded-md" />
                <Skeleton className="h-8 w-24 rounded-md" />
              </div>
            </div>
            <div className="flex flex-1 items-center justify-center bg-surface/30">
              <Skeleton className="size-48 rounded-full" />
            </div>
          </div>
        ) : (
          <div className="px-6 py-8 sm:px-10 sm:py-10">
            <div className="mx-auto flex w-full max-w-5xl flex-col gap-7">
              {/* Header Row */}
              <div className="flex items-center justify-between gap-4">
                <Skeleton className="h-8 w-28 rounded-lg" />
                <Skeleton className="h-9 w-24 rounded-lg" />
              </div>

              {/* Optional Home Recent Cards Strip */}
              {mode === "home" && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[0, 1, 2, 3].map((idx) => (
                    <div
                      key={idx}
                      className="flex flex-col gap-2.5 rounded-xl border border-border/60 bg-card p-3.5"
                    >
                      <Skeleton className="size-6 rounded-md" />
                      <Skeleton className="h-4 w-3/4 rounded" />
                      <Skeleton className="h-3 w-1/2 rounded" />
                    </div>
                  ))}
                </div>
              )}

              {/* Filter Tabs & Right Icon Controls */}
              <div className="flex items-center justify-between gap-4 border-b border-border/60 pb-3">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-7 w-20 rounded-full" />
                  <Skeleton className="h-7 w-22 rounded-full" />
                  <Skeleton className="h-7 w-18 rounded-full" />
                  <Skeleton className="hidden h-7 w-20 rounded-full sm:block" />
                </div>
                <div className="flex items-center gap-1.5">
                  <Skeleton className="size-7 rounded-md" />
                  <Skeleton className="size-7 rounded-md" />
                </div>
              </div>

              {/* Table Column Header Skeleton */}
              <div className="flex items-center justify-between border-b border-border/50 pb-2.5">
                <Skeleton className="h-3.5 w-24 rounded" />
                <div className="hidden items-center gap-16 sm:flex">
                  <Skeleton className="h-3.5 w-16 rounded" />
                  <Skeleton className="h-3.5 w-20 rounded" />
                  <Skeleton className="h-3.5 w-20 rounded" />
                </div>
              </div>

              {/* Staggered Table Rows Skeleton */}
              <div className="flex flex-col divide-y divide-border/45">
                {ROW_WIDTHS.map((widthClass, idx) => (
                  <div key={idx} className="flex items-center justify-between py-3">
                    <div className="flex items-center gap-3">
                      <Skeleton className="size-4 shrink-0 rounded" />
                      <Skeleton className={`h-4 rounded ${widthClass}`} />
                    </div>
                    <div className="hidden items-center gap-14 sm:flex">
                      <Skeleton className="h-3.5 w-20 rounded" />
                      <Skeleton className="h-3.5 w-14 rounded" />
                      <Skeleton className="h-3.5 w-14 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
