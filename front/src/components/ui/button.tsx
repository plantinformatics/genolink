import { cva, type VariantProps } from "class-variance-authority";
import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border font-medium disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "border-primary bg-primary text-primary-foreground enabled:hover:bg-primary-hover",
        outline: "border-input bg-background enabled:hover:bg-muted",
        ghost: "border-transparent hover:bg-muted",
        link: "border-transparent text-link underline-offset-4 enabled:hover:underline",
      },
      size: {
        default: "h-[34px] px-3 text-[13.5px] max-lg:h-10",
        icon: "size-[34px] max-lg:size-10",
        inline: "h-auto rounded p-0 text-[13px]",
      },
    },
    defaultVariants: { variant: "outline", size: "default" },
  },
);

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants>;

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  ),
);
Button.displayName = "Button";

export const LinkButton = (props: ButtonProps) => (
  <Button variant="link" size="inline" {...props} />
);
