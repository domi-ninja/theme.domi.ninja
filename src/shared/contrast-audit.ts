import type { Hsl, Theme } from "./theme-config";
import { APCAcontrast, sRGBtoY } from "apca-w3";
import { clampChroma, converter, wcagContrast } from "culori";

const rgb = converter("rgb"),
  oklch = converter("oklch"),
  hsl = converter("hsl");
const css = (v: Hsl) => ({
  mode: "hsl" as const,
  h: v.h,
  s: v.s / 100,
  l: v.l / 100,
});
const luminance = (v: Hsl) => {
  const c = rgb(css(v));
  // HSL round trips can put an sRGB channel a few ulps below zero.
  // The fractional power in APCA luminance is only defined for nonnegative channels.
  return sRGBtoY(
    [c.r, c.g, c.b].map((channel) => Math.min(1, Math.max(0, channel)) * 255),
  );
};
export const textPairs = [
  ["foreground", "background"],
  ["cardForeground", "card"],
  ["popoverForeground", "popover"],
  ["primaryForeground", "primary"],
  ["secondaryForeground", "secondary"],
  ["accentForeground", "accent"],
  ["destructiveForeground", "destructive"],
  ["successForeground", "success"],
  ["warningForeground", "warning"],
  ["infoForeground", "info"],
  ["mutedForeground", "muted"],
] as const;
export type Ink = (typeof textPairs)[number][0];
export function measure(ink: Hsl, surface: Hsl) {
  return {
    ratio: wcagContrast(css(ink), css(surface)),
    lc: APCAcontrast(luminance(ink), luminance(surface)),
  };
}
export function cssToHsl(value: string): Hsl | undefined {
  const c = hsl(value);
  if (c) return { h: c.h ?? 0, s: c.s * 100, l: c.l * 100 };
}
export type Target = { ink: Ink; surface: Hsl; ratio: number; lc: number };
export function paletteTargets(theme: Theme): Target[] {
  return textPairs.map(([ink, bg]) => ({
    ink,
    surface: theme[bg],
    ratio:
      ink === "primaryForeground"
        ? Math.min(
            7,
            Math.max(
              wcagContrast(css(theme[bg]), "white"),
              wcagContrast(css(theme[bg]), "black"),
            ),
          )
        : 4.5,
    lc: 60,
  }));
}
export function assess(color: Hsl, target: Target) {
  const score = measure(color, target.surface);
  return {
    ...score,
    passes:
      score.ratio + 1e-8 >= target.ratio && Math.abs(score.lc) >= target.lc,
  };
}
// Search both polarities for the nearest in-gamut OKLCH lightness that passes
// every surface sharing this foreground. If impossible, retain the best score.
export function repairInk(current: Hsl, targets: Target[], floor = 0) {
  const base = oklch(css(current));
  function score(c: Hsl) {
    let wcag = 1,
      apca = 1;
    for (const t of targets) {
      const m = measure(c, t.surface);
      wcag = Math.min(wcag, m.ratio / t.ratio);
      if (t.lc) apca = Math.min(apca, Math.abs(m.lc) / t.lc);
    }
    return { wcag, apca };
  }
  let best = current.l < floor ? { ...current, l: floor } : current,
    bestScore = score(best),
    distance = 0;
  for (let i = 0; i <= 100; i++) {
    const l = i / 100;
    const c = hsl(clampChroma({ ...base, l }, "oklch", "rgb"));
    const candidate = {
      h: c.h ?? 0,
      s: Math.max(0, Math.min(100, c.s * 100)),
      l: Math.max(0, Math.min(100, c.l * 100)),
    };
    if (candidate.l + 1e-7 < floor) continue;
    const value = score(candidate),
      delta = Math.abs(l - base.l);
    // Prefer WCAG-conforming text if a fixed surface cannot meet both targets.
    const equalRatio = Math.abs(value.wcag - bestScore.wcag) < 1e-7;
    if (
      value.wcag > bestScore.wcag + 1e-7 ||
      (equalRatio &&
        (value.apca > bestScore.apca + 1e-7 ||
          (Math.abs(value.apca - bestScore.apca) < 1e-7 && delta < distance)))
    ) {
      best = candidate;
      bestScore = value;
      distance = delta;
    }
  }
  return best;
}
