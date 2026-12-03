"use client";

import { useId, useMemo, type RefObject } from "react";

import { Button } from "@/client/components/ui/button";
import { renderedContrastTargetsAtom } from "@/client/lib/rendered-contrast";
import { useResolvedTheme } from "@/client/lib/use-resolved-theme";
import {
  generatedThemeAuditAtom,
  themeConfigAtom,
  useEditThemeColor,
  useThemeConfig,
} from "@/client/lib/use-theme-config";
import { suggestContrastAdjustment } from "@/shared/contrast-audit";
import type { Theme, ThemeConfig } from "@/shared/theme-config";
import { colorLinks, linkedCounterpart } from "@/shared/theme-links";

import { useAtomValue, useStore } from "jotai";

export function PickerContrast({
  colorKey,
  mode: override,
  focusPicker,
  besideSwatches = false,
}: {
  colorKey: keyof Theme;
  mode?: keyof ThemeConfig;
  focusPicker: RefObject<HTMLElement>;
  besideSwatches?: boolean;
}) {
  const id = useId();
  const resolved = useResolvedTheme();
  const mode = override ?? resolved;
  const config = useThemeConfig();
  const rendered = useAtomValue(renderedContrastTargetsAtom);
  const generated = useAtomValue(generatedThemeAuditAtom);
  const edit = useEditThemeColor(override);
  const store = useStore();
  const suggestion = useMemo(() => {
    if (!mode || generated) return;
    const paletteFor = (mode: keyof ThemeConfig) => ({
      palette: config[mode],
      rendered:
        rendered?.config === config ? rendered.targets[mode] : undefined,
    });
    const active = paletteFor(mode);
    const linked = colorLinks(config).some((key) => key === colorKey);
    const palettes = linked
      ? [
          active,
          {
            ...paletteFor(mode === "light" ? "dark" : "light"),
            key: linkedCounterpart(colorKey),
          },
        ]
      : [active];
    const together = suggestContrastAdjustment(colorKey, palettes);
    if (!together || together.color || !linked)
      return together && { ...together, unlink: false };

    const separate = suggestContrastAdjustment(colorKey, [active]);
    return { color: separate?.color, unlink: !separate || !!separate.color };
  }, [colorKey, config, generated, mode, rendered]);

  return (
    <div
      className={
        !suggestion
          ? "sr-only"
          : besideSwatches
            ? "flex w-32 shrink-0 flex-col gap-1 text-xs"
            : "flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-md border border-border px-2 py-1 text-sm"
      }
    >
      <span id={id} role="status">
        {suggestion &&
          (suggestion.color
            ? "Low contrast"
            : suggestion.unlink
              ? "Low contrast. Adjust the linked colors separately."
              : "Low contrast. Adjust the paired colors.")}
      </span>
      {suggestion?.color && (
        <Button
          variant="outline"
          size="sm"
          aria-describedby={id}
          className="min-h-11 touch-manipulation lg:min-h-9"
          onClick={() => {
            if (
              !suggestion.color ||
              store.get(themeConfigAtom) !== config ||
              store.get(generatedThemeAuditAtom)
            )
              return;
            edit(colorKey, suggestion.color, { unlink: suggestion.unlink });
            focusPicker.current?.focus();
          }}
        >
          {suggestion.unlink ? "Unlink & adjust" : "Adjust color"}
        </Button>
      )}
    </div>
  );
}
