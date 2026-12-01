"use client";

import { type ReactNode } from "react";
import Link from "next/link";

import { PreviewExamples } from "@/client/components/preview-examples";
import { StyleProvider } from "@/client/components/style-provider";
import { ThemeComponents } from "@/client/components/theme-components";
import { Button } from "@/client/components/ui/button";
import { useResolvedTheme } from "@/client/lib/use-resolved-theme";
import { showBothModesAtom } from "@/client/lib/workspace-state";

import { useAtomValue } from "jotai";

// Keep the shared demo tree inside this client boundary to avoid serializing it
// into every theme's cached RSC response.
// `details` renders outside the StyleProvider so it is part of the server HTML;
// the preview itself only renders once the client knows the color mode.
export const ThemePage = ({
  children,
  details,
}: {
  children?: ReactNode;
  details?: ReactNode;
}) => {
  const showBoth = useAtomValue(showBothModesAtom);
  const resolvedMode = useResolvedTheme();

  const footer = (
    <footer>
      <p className="pt-24 text-center">
        This project is heavily inspired by{" "}
        <Button
          variant="link"
          className="h-auto p-0 font-bold text-foreground transition-none"
          asChild
        >
          <Link href="https://ui.shadcn.com/themes" target="_blank">
            Themes
          </Link>
        </Button>
        {" from "}
        <Button
          variant="link"
          className="h-auto p-0 font-bold text-foreground transition-none"
          asChild
        >
          <Link href="https://x.com/shadcn" target="_blank">
            shadcn
          </Link>
        </Button>
        . Based on{" "}
        <a
          href="https://github.com/jln13x/ui.jln.dev"
          className="inline-flex min-h-11 touch-manipulation items-center font-bold underline underline-offset-4"
        >
          jln13x/ui.jln.dev
        </a>
        .
      </p>

      {children}
    </footer>
  );

  if (showBoth) {
    const activeDark = resolvedMode === "dark";
    return (
      <div className="grid h-full min-h-0 grid-cols-[2fr_1fr] divide-x divide-border">
        <div
          aria-label="Light mode preview"
          className="relative min-h-0 min-w-0 overflow-y-auto @container scrollbar-thin"
        >
          <StyleProvider mode="light" includeStyleSheet={!activeDark}>
            <div className="min-h-full p-4 lg:p-6">
              {!activeDark ? <ThemeComponents /> : <PreviewExamples />}
              {footer}
            </div>
          </StyleProvider>
          {details}
        </div>
        <div
          aria-label="Dark mode preview"
          className="relative min-h-0 min-w-0 overflow-y-auto @container scrollbar-thin"
        >
          <StyleProvider mode="dark" includeStyleSheet={activeDark}>
            <div className="min-h-full p-4 lg:p-6">
              {activeDark ? <ThemeComponents /> : <PreviewExamples />}
              {footer}
            </div>
          </StyleProvider>
        </div>
      </div>
    );
  }

  return (
    <>
      <StyleProvider>
        <div className="min-h-full p-4 lg:p-6">
          <ThemeComponents />
          {footer}
        </div>
      </StyleProvider>

      {details}
    </>
  );
};
