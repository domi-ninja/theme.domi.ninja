"use client";

import { type ReactNode } from "react";
import Link from "next/link";

import { StyleProvider } from "@/client/components/style-provider";
import { ThemeComponents } from "@/client/components/theme-components";
import { Button } from "@/client/components/ui/button";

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
  return (
    <>
      <StyleProvider>
        <div className="min-h-screen px-4 pb-6 lg:px-6">
          <ThemeComponents />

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
        </div>
      </StyleProvider>

      {details}
    </>
  );
};
