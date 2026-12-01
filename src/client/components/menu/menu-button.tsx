import { forwardRef } from "react";

import { Button, type ButtonProps } from "@/client/components/ui/button";
import { cn } from "@/client/lib/cn";

export const MenuButton = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, ...props }, ref) => {
    return (
      <Button
        ref={ref}
        variant="ghost"
        className={cn(
          "h-11 min-w-11 border bg-accent px-2 lg:h-9 lg:min-w-9",
          className,
        )}
        {...props}
      />
    );
  },
);

MenuButton.displayName = "MenuButton";
