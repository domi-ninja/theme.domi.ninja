"use client";

import { useId } from "react";

import { ColorPicker } from "@/client/components/color-picker";
import * as Icons from "@/client/components/icons";
import { ThemeSwitch } from "@/client/components/theme-switch";
import { Label } from "@/client/components/ui/label";
import { useResolvedTheme } from "@/client/lib/use-resolved-theme";
import { themeConfigAtom, useThemeConfig } from "@/client/lib/use-theme-config";
import {
  darkPicksAtom,
  picksAtom,
  showBothModesAtom,
} from "@/client/lib/workspace-state";
import { type Theme } from "@/shared/theme-config";
import { canLink, colorLinks, setColorLink } from "@/shared/theme-links";

import { useAtomValue, useSetAtom, useStore } from "jotai";
import { Link2, LockKeyhole, Unlink2 } from "lucide-react";

export const CustomizeThemePanel = () => {
  const showBoth = useAtomValue(showBothModesAtom);

  return (
    <div className="flex min-w-0 flex-col">
      <div className="flex items-center justify-between gap-2 pb-3">
        <p className="text-sm font-semibold leading-none tracking-tight">
          Customize Theme
        </p>
      </div>
      <div className="flex justify-start pb-3">
        <ThemeSwitch />
      </div>

      {showBoth && (
        <div
          className="flex items-center gap-1 pb-1 text-xs text-muted-foreground"
          aria-hidden="true"
        >
          <span className="flex size-6 items-center justify-center">
            <Icons.Light className="size-3.5" />
          </span>
          <span className="flex size-6 items-center justify-center">
            <Icons.Dark className="size-3.5" />
          </span>
        </div>
      )}

      <div className="flex flex-col gap-2.5 py-2">
        {changeableThemeValues.map(({ label, themeKey }) => (
          <ThemeValue
            label={label}
            themeKey={themeKey}
            showBoth={showBoth}
            key={themeKey}
          />
        ))}
      </div>
    </div>
  );
};

const changeableThemeValues: Array<{ label: string; themeKey: keyof Theme }> = [
  {
    label: "Background",
    themeKey: "background",
  },
  {
    label: "Foreground",
    themeKey: "foreground",
  },
  {
    label: "Card",
    themeKey: "card",
  },
  {
    label: "Card Foreground",
    themeKey: "cardForeground",
  },
  {
    label: "Popover",
    themeKey: "popover",
  },
  {
    label: "Popover Foreground",
    themeKey: "popoverForeground",
  },
  {
    label: "Primary",
    themeKey: "primary",
  },
  {
    label: "Primary Foreground",
    themeKey: "primaryForeground",
  },
  {
    label: "Secondary",
    themeKey: "secondary",
  },
  {
    label: "Secondary Foreground",
    themeKey: "secondaryForeground",
  },
  {
    label: "Muted",
    themeKey: "muted",
  },
  {
    label: "Muted Foreground",
    themeKey: "mutedForeground",
  },
  {
    label: "Accent",
    themeKey: "accent",
  },
  {
    label: "Accent Foreground",
    themeKey: "accentForeground",
  },
  { themeKey: "success", label: "Success" },
  { themeKey: "successForeground", label: "Success Foreground" },
  { themeKey: "warning", label: "Warning" },
  { themeKey: "warningForeground", label: "Warning Foreground" },
  { themeKey: "info", label: "Info" },
  { themeKey: "infoForeground", label: "Info Foreground" },
  {
    label: "Destructive",
    themeKey: "destructive",
  },
  {
    label: "Destructive Foreground",
    themeKey: "destructiveForeground",
  },
  {
    label: "Border",
    themeKey: "border",
  },
  {
    label: "Input",
    themeKey: "input",
  },
  {
    label: "Ring",
    themeKey: "ring",
  },
  {
    label: "Chart 1",
    themeKey: "chart-1",
  },
  {
    label: "Chart 2",
    themeKey: "chart-2",
  },
  {
    label: "Chart 3",
    themeKey: "chart-3",
  },
  {
    label: "Chart 4",
    themeKey: "chart-4",
  },
  {
    label: "Chart 5",
    themeKey: "chart-5",
  },
];

const ThemeValue = ({
  label,
  themeKey,
  showBoth,
}: {
  themeKey: keyof Theme;
  label: string;
  showBoth: boolean;
}) => {
  const appTheme = useResolvedTheme();

  const theme = useThemeConfig();
  const pickerId = useId();
  const setTheme = useSetAtom(themeConfigAtom);
  const store = useStore();
  if (!appTheme) return null;
  const color = theme[appTheme][themeKey];
  const eligible = canLink(themeKey);
  const linked = eligible && colorLinks(theme).includes(themeKey);
  const description = !eligible
    ? "Always separate in light and dark mode"
    : linked
      ? "Unlink light and dark values"
      : `Link both modes using the ${appTheme} value`;
  function toggleLink() {
    if (!appTheme || !canLink(themeKey)) return;
    setTheme((current) => setColorLink(current, appTheme, themeKey, !linked));
    if (!linked) {
      const source = appTheme === "light" ? picksAtom : darkPicksAtom;
      const dest = appTheme === "light" ? darkPicksAtom : picksAtom;
      const selected = store.get(source)[themeKey];
      store.set(dest, (current) => {
        const next = { ...current };
        if (selected) next[themeKey] = selected;
        else delete next[themeKey];
        return next;
      });
    }
  }
  return (
    <div className="flex items-center gap-2">
      {showBoth ? (
        <div className="flex shrink-0 items-center gap-1">
          <ColorPicker
            id={pickerId}
            color={theme.light[themeKey]}
            themeKey={themeKey}
            label={`Light ${label}`}
            mode="light"
          />
          <ColorPicker
            id={`${pickerId}-dark`}
            color={theme.dark[themeKey]}
            themeKey={themeKey}
            label={`Dark ${label}`}
            mode="dark"
          />
        </div>
      ) : (
        <ColorPicker
          id={pickerId}
          color={color}
          themeKey={themeKey}
          label={label}
        />
      )}
      <Label htmlFor={pickerId} className="min-w-0">
        {label}
      </Label>
      <span className="ml-auto shrink-0" title={description}>
        <button
          type="button"
          aria-label={`${label} linked across modes`}
          aria-pressed={linked}
          disabled={!eligible}
          onClick={toggleLink}
          className="inline-flex min-h-8 items-center gap-1 rounded px-1 text-xs text-muted-foreground enabled:hover:bg-muted enabled:focus-visible:ring-2 disabled:opacity-75"
        >
          {linked ? (
            <Link2 size={15} aria-hidden />
          ) : (
            <Unlink2 size={15} aria-hidden />
          )}
          {linked ? "Linked" : "Unlinked"}
          {!eligible && <LockKeyhole size={11} aria-hidden />}
        </button>
      </span>
    </div>
  );
};
