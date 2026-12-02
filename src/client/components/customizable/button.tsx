import * as React from "react";

import { cn } from "@/client/lib/cn";

import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-[color,background-color,border-color,box-shadow,transform,opacity] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:translate-y-px disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "preview-primary-button bg-primary text-[color:var(--button-ink)]",
        success: "preview-success-button bg-success text-success-foreground",
        warning: "preview-warning-button bg-warning text-warning-foreground",
        info: "preview-info-button bg-info text-info-foreground",
        destructive:
          "preview-destructive-button bg-destructive text-destructive-foreground",
        outline:
          "preview-outline-button border border-input bg-background hover:bg-accent hover:text-accent-foreground active:text-accent-foreground",
        secondary:
          "preview-secondary-button bg-secondary text-secondary-foreground",
        ghost:
          "preview-ghost-button hover:bg-accent hover:text-accent-foreground active:text-accent-foreground",
        link: "text-[color:var(--link-ink)] underline-offset-4 hover:underline hover:opacity-80 active:opacity-60",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-md px-3",
        lg: "h-11 rounded-md px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
