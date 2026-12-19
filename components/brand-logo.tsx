import { cn } from "cn";

interface BrandLogoProps {
  size?: number;
  className?: string;
  imageClassName?: string;
}

/**
 * Threadboard's brand mark. Rendered as a plain <img> (small fixed-size asset)
 * so it never competes with primary content on slow networks.
 */
export function BrandLogo({ size = 40, className, imageClassName }: BrandLogoProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden bg-[#1a1823] ring-1 ring-white/10",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <img
        src="/logo.png"
        alt=""
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        fetchPriority="low"
        className={cn("size-full object-contain", imageClassName)}
      />
    </span>
  );
}
