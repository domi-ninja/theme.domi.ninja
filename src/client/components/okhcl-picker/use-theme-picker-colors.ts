"use client";

import { useResolvedTheme } from "@/client/lib/use-resolved-theme";
import {
  defaultConfig,
  useEditThemeColor,
  useThemeConfig,
} from "@/client/lib/use-theme-config";
import { darkPicksAtom, picksAtom } from "@/client/lib/workspace-state";
import type { Hsl, Theme } from "@/shared/theme-config";
import { canLink, colorLinks, linkedCounterpart } from "@/shared/theme-links";

import { hslToOklch, oklchToHsl, type OklchColor } from "./color";
import { useAtom, useSetAtom } from "jotai";

const hslKey = (hsl: Hsl) => `${hsl.h},${hsl.s},${hsl.l}`;

export function useThemePickerColors(modeOverride?: "light" | "dark") {
  const resolved = useResolvedTheme();
  const mode = modeOverride ?? resolved;
  const config = useThemeConfig();
  const theme = mode ? config[mode] : defaultConfig.light;
  const edit = useEditThemeColor(modeOverride);
  const [picks, setPicks] = useAtom(
    mode === "dark" ? darkPicksAtom : picksAtom,
  );
  const setOtherPicks = useSetAtom(mode === "dark" ? picksAtom : darkPicksAtom);

  function colorFor(key: keyof Theme) {
    const pick = picks[key];
    return pick?.key === hslKey(theme[key])
      ? pick.color
      : hslToOklch(theme[key]);
  }

  function changeColor(key: keyof Theme, color: OklchColor) {
    if (!mode) return;
    const hsl = oklchToHsl(color);
    const pick = { key: hslKey(hsl), color };
    setPicks((prev) => ({ ...prev, [key]: pick }));
    if (canLink(key) && colorLinks(config).includes(key))
      setOtherPicks((prev) => ({ ...prev, [linkedCounterpart(key)]: pick }));
    edit(key, hsl);
  }

  return { theme, colorFor, changeColor };
}
