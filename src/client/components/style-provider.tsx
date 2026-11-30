"use client";

import { type ReactNode } from "react";

import { ThemeStyleSheet } from "@/client/components/theme-style-sheet";
import { Skeleton } from "@/client/components/ui/skeleton";
import {
  feedbackAttributes,
  themeToStyles,
} from "@/client/lib/theme-to-styles";
import { useActiveTheme } from "@/client/lib/use-theme-config";
import { previewAtom } from "@/client/lib/workspace-state";
import {
  buttonTextColors,
  destructiveLabel,
} from "@/shared/create-theme-config";

import * as Portal from "@radix-ui/react-portal";
import { useAtomValue } from "jotai";
import { range } from "remeda";

export const StyleProvider = ({ children }: { children: ReactNode }) => {
  const { appearance } = useAtomValue(previewAtom);
  const activeTheme = useActiveTheme();

  if (!activeTheme)
    return (
      <div className="container grid gap-12 py-24 lg:grid-cols-3 lg:py-40">
        {range(0, 9).map((i) => (
          <Skeleton key={i} className="h-80" />
        ))}
      </div>
    );

  const style = themeToStyles(activeTheme);

  const ink = buttonTextColors(activeTheme);
  return (
    <div
      {...feedbackAttributes(activeTheme)}
      data-destructive-ink={destructiveLabel(activeTheme)}
      data-primary-outline={appearance.primaryOutline}
      data-secondary-outline={appearance.secondaryOutline}
      data-radius={appearance.radius}
      data-stroke={appearance.borderWidth}
      data-shadow={appearance.shadow}
      data-link-ink={ink.link}
      data-primary-ink={ink.filled}
      style={style}
      className="h-full w-full rounded-sm bg-background text-foreground"
    >
      {children}
      <Portal.Root asChild>
        <ThemeStyleSheet />
      </Portal.Root>
    </div>
  );
};
