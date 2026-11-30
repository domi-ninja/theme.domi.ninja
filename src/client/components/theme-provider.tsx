"use client";

import { usePathname } from "next/navigation";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import { type ThemeProviderProps } from "next-themes/dist/types";

export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  const path = usePathname();
  const mode =
    path === "/contrast-preview/light"
      ? "light"
      : path === "/contrast-preview/dark"
        ? "dark"
        : props.forcedTheme;
  return (
    <NextThemesProvider {...props} forcedTheme={mode}>
      {children}
    </NextThemesProvider>
  );
}
