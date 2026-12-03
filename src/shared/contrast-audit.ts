import type { Hsl, Theme } from "./theme-config";
import { alphaBlend, APCAcontrast, sRGBtoY } from "apca-w3";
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

const clampByte = (value: number) => Math.max(0, Math.min(255, value * 255));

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
  ["destructiveForeground", "destructive"],
  ["successForeground", "success"],
  ["warningForeground", "warning"],
  ["infoForeground", "info"],
  ["mutedForeground", "muted"],
  ["mutedForeground", "background"],
  ["mutedForeground", "card"],
  ["mutedForeground", "popover"],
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
  sample?: string;
  rendered?: true;
  opacity?: number;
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
  const background = hslToSrgb(target.surface);
  const lc = apcaFromRgb(
    paintInk(hslToSrgb(color), background, target),
    background,
  );
  return { lc, passes: lc >= target.minLc };
}

// Adjust the picked color while keeping its paired colors and all passing uses.
export function suggestContrastAdjustment(
  key: keyof Theme,
  palettes: { palette: Theme; rendered?: Target[]; key?: keyof Theme }[],
) {
  const firstKey = palettes[0]?.key ?? key;
  const current = palettes[0]?.palette[firstKey];
  if (!current) return;
  const checks = palettes.flatMap(
    ({ palette, rendered = [], key: targetKey = key }) =>
      [...paletteTargets(palette), ...rendered]
        .filter(
          (target) =>
            target.ink === targetKey || target.surfaceToken === targetKey,
        )
        .map((target) => ({ target, ink: palette[target.ink], targetKey })),
  );
  const score = (color: Hsl) =>
    checks.reduce((min, { target, ink, targetKey }) => {
      const { lc } = assess(
        target.ink === targetKey ? color : ink,
        target.surfaceToken === targetKey
          ? { ...target, surface: color }
          : target,
      );
      return Math.min(min, lc / target.minLc);
    }, 1);
  if (score(current) === 1) return;

  const floor = key === "destructiveForeground" ? 10 : 0;
  const candidate = checks.every(
    ({ target, targetKey }) => target.ink === targetKey,
  )
    ? repairInk(
        current,
        checks.map(({ target }) => target),
        floor,
      )
    : searchLightness(current, score, floor);
  return { color: score(candidate) === 1 ? candidate : undefined };
}

function paintInk(
  ink: [number, number, number],
  surface: [number, number, number],
  target: Target,
) {
  const [r, g, b] = ink;
  const rgb: [number, number, number] = target.rendered
    ? [Math.round(r), Math.round(g), Math.round(b)]
    : ink;
  return target.opacity === undefined
    ? rgb
    : alphaBlend([...rgb, target.opacity], surface, false);
}

// Search both polarities for the nearest in-gamut OKLCH lightness that passes
// every surface sharing this foreground. If impossible, retain the best score.
export function repairInk(current: Hsl, targets: Target[], floor = 0) {
  const requirements = targets.map((target) => {
    const surface = hslToSrgb(target.surface);
    const luminance = sRGBtoY(surface);
    return (ink: [number, number, number]) => {
      const painted = paintInk(ink, surface, target);
      return Math.abs(APCAcontrast(sRGBtoY(painted), luminance)) / target.minLc;
    };
  });
  const score = (color: Hsl) => {
    const ink = hslToSrgb(color);
    return requirements.reduce(
      (min, requirement) => Math.min(min, requirement(ink)),
      1,
    );
  };
  const best = searchLightness(current, score, floor);
  if (
    score(best) === 1 ||
    targets.some((target) => target.opacity !== undefined)
  )
    return best;

  // A narrow overlap between two passing ranges can fall between OKLCH
  // samples. Check the passing edge for both polarities of each requirement.
  const gray = (l: number): Hsl => ({ h: current.h, s: 0, l });
  let neutral: Hsl | undefined;
  for (const requirement of requirements) {
    for (const extreme of [floor, 100]) {
      const passes = (l: number) => requirement(hslToSrgb(gray(l))) >= 1;
      if (!passes(extreme)) continue;
      let good = extreme;
      let bad = extreme === 100 ? floor : 100;
      for (let i = 0; i < 24; i++) {
        const midpoint = (good + bad) / 2;
        if (passes(midpoint)) good = midpoint;
        else bad = midpoint;
      }
      const candidate = gray(good);
      if (
        score(candidate) === 1 &&
        (!neutral ||
          Math.abs(good - current.l) < Math.abs(neutral.l - current.l))
      )
        neutral = candidate;
    }
  }
  return neutral ?? best;
}

function bestFillContrast(fill: Hsl) {
  return Math.max(
    contrastLc({ h: 0, s: 0, l: 0 }, fill),
    contrastLc({ h: 0, s: 0, l: 100 }, fill),
  );
}

export function repairFill(fill: Hsl, minLc = APCA_ENHANCED_MIN + 1) {
  // Move generated fills out of the mid-tone range where neither polarity
  // reaches strong contrast, leaving 1 Lc of headroom for CSS quantization.
  return searchLightness(
    fill,
    (color) => Math.min(1, bestFillContrast(color) / minLc),
    0,
  );
}

function searchLightness(
  current: Hsl,
  score: (color: Hsl) => number,
  floor: number,
) {
  const base = oklch(css(current));
  const hue = base.c > 1e-7 ? (base.h ?? current.h) : current.h;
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
