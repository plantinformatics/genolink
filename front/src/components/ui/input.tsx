import { forwardRef, type ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";

export const inputClass =
  "h-[34px] w-full min-w-0 rounded-lg border border-input bg-background px-2.5 placeholder:text-muted-foreground focus-visible:outline-offset-0 max-lg:h-10 max-lg:text-base";

export const Input = forwardRef<
  HTMLInputElement,
  ComponentPropsWithoutRef<"input">
>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn(inputClass, className)} {...props} />
));
Input.displayName = "Input";
