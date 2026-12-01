import type { Hsl, Theme } from "./theme-config";
import { APCAcontrast, sRGBtoY } from "apca-w3";
import { clampChroma, converter } from "culori";

const oklch = converter("oklch"),
  hsl = converter("hsl"),
  rgb = converter("rgb");

export const APCA_TEXT_MIN = 60;
export const APCA_LARGE_TEXT_MIN = 45;
export const APCA_ENHANCED_MIN = 75;

const css = (v: Hsl) => ({
  mode: "hsl" as const,
  h: v.h,
  s: v.s / 100,
  l: v.l / 100,
});

const clampByte = (value: number) =>
  Math.max(0, Math.min(255, value * 255));

export function hslToSrgb(v: Hsl): [number, number, number] {
  const c = rgb(css(v));
  return [clampByte(c.r), clampByte(c.g), clampByte(c.b)];
}

export function apcaFromRgb(
  ink: readonly [number, number, number],
  surface: readonly [number, number, number],
) {
  return Math.abs(APCAcontrast(sRGBtoY(ink), sRGBtoY(surface)));
}

// Signed APCA Lc (positive = dark text on light surface, negative = light text on dark surface).
export function apcaContrast(ink: Hsl, surface: Hsl) {
  return APCAcontrast(sRGBtoY(hslToSrgb(ink)), sRGBtoY(hslToSrgb(surface)));
}

// Unsigned APCA Lc magnitude for a foreground ink painted on a background surface.
export function contrastLc(ink: Hsl, surface: Hsl) {
  return Math.abs(apcaContrast(ink, surface));
}

export const textPairs = [
  ["foreground", "background"],
  ["cardForeground", "card"],
  ["popoverForeground", "popover"],
  ["primaryForeground", "primary"],
  ["secondaryForeground", "secondary"],
  ["accentForeground", "accent"],
  ["destructiveForeground", "background"],
  ["destructiveForeground", "card"],
  ["successForeground", "success"],
  ["warningForeground", "warning"],
  ["infoForeground", "info"],
  ["mutedForeground", "muted"],
] as const;

export type Ink = (typeof textPairs)[number][0];

export function cssToHsl(value: string): Hsl | undefined {
  const c = hsl(value);
  if (c) return { h: c.h ?? 0, s: c.s * 100, l: c.l * 100 };
}

export type Target = {
  ink: Ink;
  surface: Hsl;
  surfaceToken?: keyof Theme;
  minLc: number;
};

export function paletteTargets(theme: Theme): Target[] {
  return textPairs.map(([ink, bg]) => ({
    ink,
    surface: theme[bg],
    surfaceToken: bg,
    minLc: APCA_TEXT_MIN,
  }));
}

export function assess(color: Hsl, target: Target) {
  const lc = contrastLc(color, target.surface);
  return { lc, passes: lc >= target.minLc };
}

// Search both polarities for the nearest in-gamut OKLCH lightness that passes
// every surface sharing this foreground. If impossible, retain the best score.
export function repairInk(current: Hsl, targets: Target[], floor = 0) {
  const base = oklch(css(current));
  const hue = base.c > 1e-7 ? (base.h ?? current.h) : current.h;
  function score(c: Hsl) {
    return targets.reduce(
      (minimum, t) => Math.min(minimum, contrastLc(c, t.surface) / t.minLc),
      1,
    );
  }
  let best = current,
    bestScore = current.l < floor ? -1 : score(current),
    distance = 0;
  if (bestScore === 1) return best;
  for (let i = 0; i <= 100; i++) {
    const l = i / 100;
    const c = hsl(clampChroma({ ...base, l }, "oklch", "rgb"));
    const neutral = base.c <= 1e-7 || c.s < 1e-7 || l === 0 || l === 1;
    const candidate = {
      h: neutral ? hue : (c.h ?? hue),
      s: neutral ? 0 : Math.max(0, Math.min(100, c.s * 100)),
      l: Math.max(0, Math.min(100, c.l * 100)),
    };
    if (candidate.l + 1e-7 < floor) continue;
    const value = score(candidate),
      delta = Math.abs(l - base.l);
    if (value > bestScore || (value === bestScore && delta < distance)) {
      best = candidate;
      bestScore = value;
      distance = delta;
    }
  }
  return best;
}
