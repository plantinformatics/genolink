import * as PopoverPrimitive from "@radix-ui/react-popover";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;

export const PopoverContent = ({
  className,
  ...props
}: ComponentProps<typeof PopoverPrimitive.Content>) => (
  <PopoverPrimitive.Portal>
    <PopoverPrimitive.Content
      align="end"
      sideOffset={6}
      collisionPadding={8}
      className={cn(
        "z-40 max-h-[min(520px,var(--radix-popover-content-available-height))] w-72 overflow-y-auto rounded-xl border border-input bg-card p-3 shadow-xl",
        className,
      )}
      {...props}
    />
  </PopoverPrimitive.Portal>
);
