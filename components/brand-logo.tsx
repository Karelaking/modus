import Image from "next/image";
import { cn } from "cn";

interface BrandLogoProps {
  size?: number;
  className?: string;
  imageClassName?: string;
  priority?: boolean;
}

/**
 * Threadboard's brand mark. The artwork has a translucent dark backdrop with
 * cream and purple details, so a solid dark tile keeps it legible on both light
 * and dark surfaces. The image is decorative because every placement lives
 * inside a link or button that already carries an accessible name.
 */
export function BrandLogo({
  size = 40,
  className,
  imageClassName,
  priority = false,
}: BrandLogoProps) {
  const src = size <= 128 ? "/logo-128.webp" : "/logo-256.webp";

  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden bg-[#1a1823] ring-1 ring-white/10",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <Image
        src={src}
        alt=""
        width={size}
        height={size}
        sizes={`${size}px`}
        priority={priority}
        className={cn("size-full object-contain", imageClassName)}
      />
    </span>
  );
}
