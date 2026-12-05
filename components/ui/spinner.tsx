import * as React from "react";
import { cn } from "cn";
import { PikaIcon } from "@pikaicons/react";
import { RefreshIcon } from "@pikaicons/core-free";

function Spinner({ className, ...props }: Omit<React.ComponentProps<typeof PikaIcon>, "icon">) {
  return (
    <PikaIcon
      icon={RefreshIcon}
      data-slot="spinner"
      role="status"
      aria-label="Loading"
      className={cn("size-4 animate-spin", className)}
      {...props}
    />
  );
}

export { Spinner };
