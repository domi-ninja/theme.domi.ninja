import { forwardRef } from "react";

import { Button, type ButtonProps } from "@/client/components/ui/button";
import { cn } from "@/client/lib/cn";

export const MenuButton = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, ...props }, ref) => {
    return (
      <Button
        ref={ref}
        variant="outline"
        className={cn("h-11 min-w-11 px-2 lg:h-9 lg:min-w-9", className)}
        {...props}
      />
    );
  },
);

MenuButton.displayName = "MenuButton";
