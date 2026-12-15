"use client";

import { PikaIcon } from "@pikaicons/react";
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MultipleCrossCancelIcon,
} from "@pikaicons/core-free";
import { cn } from "cn";

export function EventCalendarPrevIcon() {
  return (
    <PikaIcon
      icon={ChevronLeftIcon}
      className="size-4 [[dir=rtl]_&]:rotate-180"
      aria-hidden="true"
    />
  );
}

export function EventCalendarNextIcon() {
  return (
    <PikaIcon
      icon={ChevronRightIcon}
      className="size-4 [[dir=rtl]_&]:rotate-180"
      aria-hidden="true"
    />
  );
}

const hoverIconClassName =
  "text-muted-foreground group-hover:text-foreground group-focus-visible:text-foreground";

export function EventCalendarCloseIcon() {
  return (
    <PikaIcon
      icon={MultipleCrossCancelIcon}
      className={`size-4 ${hoverIconClassName}`}
      aria-hidden="true"
    />
  );
}

export function EventCalendarExpanderIcon(props: { isExpanded: boolean }) {
  return (
    <PikaIcon
      icon={ChevronDownIcon}
      aria-hidden="true"
      className={cn(
        `m-px size-4 ${hoverIconClassName}`,
        !props.isExpanded && "-rotate-90 [[dir=rtl]_&]:rotate-90",
      )}
    />
  );
}
