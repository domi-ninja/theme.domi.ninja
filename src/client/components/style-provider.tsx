"use client";

import { type ReactNode } from "react";

import { ThemeStyleSheet } from "@/client/components/theme-style-sheet";
import { Skeleton } from "@/client/components/ui/skeleton";
import {
  feedbackAttributes,
  themeToStyles,
} from "@/client/lib/theme-to-styles";
import { useResolvedTheme } from "@/client/lib/use-resolved-theme";
import { useThemeConfig } from "@/client/lib/use-theme-config";
import {
  buttonTextColors,
  destructiveLabel,
} from "@/shared/create-theme-config";
import { defaultAppearance } from "@/shared/theme-appearance";

import * as Portal from "@radix-ui/react-portal";
import { range } from "remeda";

export const StyleProvider = ({
  children,
  mode: modeOverride,
  includeStyleSheet = true,
}: {
  children: ReactNode;
  mode?: "light" | "dark";
  includeStyleSheet?: boolean;
}) => {
  const { appearance = defaultAppearance, ...config } = useThemeConfig();
  const resolvedMode = useResolvedTheme();
  const mode = modeOverride ?? resolvedMode;

  if (!mode)
    return (
      <div className="container grid gap-12 py-24 lg:grid-cols-3 lg:py-40">
        {range(0, 9).map((i) => (
          <Skeleton key={i} className="h-80" />
        ))}
      </div>
    );

  const activeTheme = config[mode];
  const style = themeToStyles(activeTheme);

  const ink = buttonTextColors(activeTheme);
  return (
    <div
      {...feedbackAttributes(activeTheme)}
      data-preview-mode={mode}
      data-destructive-ink={destructiveLabel(activeTheme)}
      data-primary-outline={appearance.primaryOutline}
      data-secondary-outline={appearance.secondaryOutline}
      data-radius={appearance.radius}
      data-stroke={appearance.borderWidth}
      data-shadow={appearance.shadow}
      data-link-ink={ink.link}
      data-primary-ink={ink.filled}
      style={style}
      className="min-h-full w-full rounded-none bg-background text-foreground"
    >
      {children}
      {includeStyleSheet && (
        <Portal.Root asChild>
          <ThemeStyleSheet />
        </Portal.Root>
      )}
    </div>
  );
};
