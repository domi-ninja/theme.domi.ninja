"use client";

import { useId } from "react";

import { ColorPicker } from "@/client/components/color-picker";
import * as Icons from "@/client/components/icons";
import { ThemeSwitch } from "@/client/components/theme-switch";
import { Label } from "@/client/components/ui/label";
import { cn } from "@/client/lib/cn";
import { useResolvedTheme } from "@/client/lib/use-resolved-theme";
import {
  useSetThemeConfig,
  useThemeConfig,
} from "@/client/lib/use-theme-config";
import {
  darkPicksAtom,
  picksAtom,
  showBothModesAtom,
} from "@/client/lib/workspace-state";
import { type Theme } from "@/shared/theme-config";
import {
  colorLinks,
  isCrossLinked,
  linkedCounterpart,
  linkedGroup,
  setColorLink,
  type LinkableColor,
} from "@/shared/theme-links";

import { useAtomValue, useStore } from "jotai";
import { ArrowLeftRight, Link2, Unlink2 } from "lucide-react";

type ThemeItem = { label: string; themeKey: LinkableColor };
type ThemeGroup =
  | { kind: "pair"; items: readonly [ThemeItem, ThemeItem] }
  | { kind: "single"; item: ThemeItem };

const customizeThemeGroups: readonly ThemeGroup[] = [
  {
    kind: "pair",
    items: [
      { label: "Background", themeKey: "background" },
      { label: "Foreground", themeKey: "foreground" },
    ],
  },
  {
    kind: "pair",
    items: [
      { label: "Card", themeKey: "card" },
      { label: "Card Foreground", themeKey: "cardForeground" },
    ],
  },
  {
    kind: "pair",
    items: [
      { label: "Popover", themeKey: "popover" },
      { label: "Popover Foreground", themeKey: "popoverForeground" },
    ],
  },
  {
    kind: "pair",
    items: [
      { label: "Primary", themeKey: "primary" },
      { label: "Primary Foreground", themeKey: "primaryForeground" },
    ],
  },
  {
    kind: "pair",
    items: [
      { label: "Secondary", themeKey: "secondary" },
      { label: "Secondary Foreground", themeKey: "secondaryForeground" },
    ],
  },
  {
    kind: "pair",
    items: [
      { label: "Muted", themeKey: "muted" },
      { label: "Muted Foreground", themeKey: "mutedForeground" },
    ],
  },
  {
    kind: "pair",
    items: [
      { label: "Accent", themeKey: "accent" },
      { label: "Accent Foreground", themeKey: "accentForeground" },
    ],
  },
  {
    kind: "pair",
    items: [
      { label: "Success", themeKey: "success" },
      { label: "Success Foreground", themeKey: "successForeground" },
    ],
  },
  {
    kind: "pair",
    items: [
      { label: "Warning", themeKey: "warning" },
      { label: "Warning Foreground", themeKey: "warningForeground" },
    ],
  },
  {
    kind: "pair",
    items: [
      { label: "Info", themeKey: "info" },
      { label: "Info Foreground", themeKey: "infoForeground" },
    ],
  },
  {
    kind: "pair",
    items: [
      { label: "Destructive", themeKey: "destructive" },
      { label: "Destructive Foreground", themeKey: "destructiveForeground" },
    ],
  },
  { kind: "single", item: { label: "Border", themeKey: "border" } },
  { kind: "single", item: { label: "Input", themeKey: "input" } },
  { kind: "single", item: { label: "Ring", themeKey: "ring" } },
  { kind: "single", item: { label: "Chart 1", themeKey: "chart-1" } },
  { kind: "single", item: { label: "Chart 2", themeKey: "chart-2" } },
  { kind: "single", item: { label: "Chart 3", themeKey: "chart-3" } },
  { kind: "single", item: { label: "Chart 4", themeKey: "chart-4" } },
  { kind: "single", item: { label: "Chart 5", themeKey: "chart-5" } },
];

export const CustomizeThemePanel = () => {
  const showBoth = useAtomValue(showBothModesAtom);

  return (
    <div className="flex min-w-0 flex-col">
      <h2 className="pb-3 text-sm font-semibold tracking-tight">
        Customize Theme
      </h2>
      <div className="flex justify-start pb-3">
        <ThemeSwitch />
      </div>

      {showBoth && (
        <div
          className="flex items-center gap-1 border border-transparent px-2 pb-1 text-xs text-muted-foreground"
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

      <div className="flex flex-col gap-2 py-2">
        {customizeThemeGroups.map((group) =>
          group.kind === "pair" ? (
            <ThemePairGroup
              key={group.items[0].themeKey}
              items={group.items}
              showBoth={showBoth}
            />
          ) : (
            <ThemeSingleRow
              key={group.item.themeKey}
              item={group.item}
              showBoth={showBoth}
            />
          ),
        )}
      </div>
    </div>
  );
};

function ColorRow({
  label,
  themeKey,
  showBoth,
  appTheme,
}: {
  label: string;
  themeKey: keyof Theme;
  showBoth: boolean;
  appTheme: "light" | "dark";
}) {
  const theme = useThemeConfig();
  const pickerId = useId();
  const color = theme[appTheme][themeKey];
  return (
    <div className="flex min-w-0 items-center gap-2">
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
      <Label htmlFor={pickerId} className="min-w-0 text-xs leading-tight">
        {label}
      </Label>
    </div>
  );
}

function LinkToggleButton({
  themeKey,
  ariaLabel,
  pairLabels,
  appTheme,
}: {
  themeKey: LinkableColor;
  ariaLabel: string;
  pairLabels?: readonly [string, string];
  appTheme: "light" | "dark";
}) {
  const theme = useThemeConfig();
  const setTheme = useSetThemeConfig();
  const store = useStore();
  const linked = colorLinks(theme).includes(themeKey);
  const group = linkedGroup(themeKey);
  const cross = isCrossLinked(themeKey);
  const crossPairHint = pairLabels
    ? `Light ${pairLabels[0]} ↔ Dark ${pairLabels[1]}`
    : "surface ↔ foreground";
  const description = linked
    ? cross
      ? `Unlink cross-linked pair (${crossPairHint})`
      : "Unlink light and dark values"
    : cross
      ? `Link crosswise using the ${appTheme} pair (${crossPairHint})`
      : `Link both modes using the ${appTheme} ${group.length > 1 ? "pair" : "value"}`;

  function toggleLink() {
    setTheme((current) => setColorLink(current, appTheme, themeKey, !linked));
    if (!linked) {
      const source = appTheme === "light" ? picksAtom : darkPicksAtom;
      const dest = appTheme === "light" ? darkPicksAtom : picksAtom;
      const sourcePicks = store.get(source);
      store.set(dest, (current) => {
        const next = { ...current };
        for (const key of group) {
          const targetKey = linkedCounterpart(key);
          const selected = sourcePicks[key];
          if (selected) next[targetKey] = selected;
          else delete next[targetKey];
        }
        return next;
      });
    }
  }

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      aria-pressed={linked}
      title={description}
      onClick={toggleLink}
      className={cn(
        "inline-flex min-h-8 shrink-0 items-center gap-1 rounded px-1.5 text-xs transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        linked ? "font-medium text-foreground" : "text-muted-foreground",
      )}
    >
      {linked ? (
        cross ? (
          <ArrowLeftRight size={14} aria-hidden />
        ) : (
          <Link2 size={14} aria-hidden />
        )
      ) : (
        <Unlink2 size={14} aria-hidden />
      )}
      {linked ? "Linked" : "Unlinked"}
    </button>
  );
}

function ThemePairGroup({
  items,
  showBoth,
}: {
  items: readonly [ThemeItem, ThemeItem];
  showBoth: boolean;
}) {
  const appTheme = useResolvedTheme();
  if (!appTheme) return null;
  const [surface, foreground] = items;

  return (
    <div className="flex items-center gap-2 rounded-md border border-border/50 px-2 py-1.5">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <ColorRow
          label={surface.label}
          themeKey={surface.themeKey}
          showBoth={showBoth}
          appTheme={appTheme}
        />
        <ColorRow
          label={foreground.label}
          themeKey={foreground.themeKey}
          showBoth={showBoth}
          appTheme={appTheme}
        />
      </div>
      <LinkToggleButton
        themeKey={surface.themeKey}
        ariaLabel={`${surface.label} and ${foreground.label} linked across modes`}
        pairLabels={[surface.label, foreground.label]}
        appTheme={appTheme}
      />
    </div>
  );
}

function ThemeSingleRow({
  item,
  showBoth,
}: {
  item: ThemeItem;
  showBoth: boolean;
}) {
  const appTheme = useResolvedTheme();
  if (!appTheme) return null;

  return (
    <div className="flex items-center justify-between gap-2 border border-transparent px-2 py-0.5">
      <ColorRow
        label={item.label}
        themeKey={item.themeKey}
        showBoth={showBoth}
        appTheme={appTheme}
      />
      <LinkToggleButton
        themeKey={item.themeKey}
        ariaLabel={`${item.label} linked across modes`}
        appTheme={appTheme}
      />
    </div>
  );
}
