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
  return sRGBtoY([c.r * 255, c.g * 255, c.b * 255]);
};
export const textPairs = [
  ["foreground", "background"],
  ["cardForeground", "card"],
  ["popoverForeground", "popover"],
  ["primaryForeground", "primary"],
  ["secondaryForeground", "secondary"],
  ["accentForeground", "accent"],
  ["destructiveForeground", "destructive"],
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
  const score = (c: Hsl) =>
    Math.min(
      ...targets.map((t) => {
        const m = measure(c, t.surface);
        return Math.min(1, m.ratio / t.ratio, t.lc ? Math.abs(m.lc) / t.lc : 1);
      }),
    );
  let best = current,
    bestScore = score(current),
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
    if (
      targets.some(
        (t) =>
          t.ink === "primaryForeground" &&
          t.lc > 0 &&
          wcagContrast(css(candidate), css(t.surface)) + 1e-8 <
            Math.min(t.ratio, wcagContrast(css(current), css(t.surface))),
      )
    )
      continue;
    const value = score(candidate),
      delta = Math.abs(l - base.l);
    if (
      value > bestScore + 1e-6 ||
      (Math.abs(value - bestScore) < 1e-6 && delta < distance)
    ) {
      best = candidate;
      bestScore = value;
      distance = delta;
    }
  }
  return best;
}
