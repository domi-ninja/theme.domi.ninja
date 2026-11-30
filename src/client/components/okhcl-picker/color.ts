import { type Hsl } from "@/shared/theme-config";

import { converter, parse } from "culori";

export type PickerMode = "OKHCL" | "HCL" | "HSL" | "RGB";
export const PICKER_MODES: readonly PickerMode[] = [
  "OKHCL",
  "HCL",
  "HSL",
  "RGB",
] as const;

export type OklchColor = { l: number; c: number; h: number; a: number };

const toRgb = converter("rgb");
const toP3 = converter("p3");
const toOklch = converter("oklch");
const toHsl = converter("hsl");

export const round = (n: number, places = 4) => Number(n.toFixed(places));

export function clampChannel(value: number, max: number) {
  return Number.isFinite(value) ? Math.max(0, Math.min(max, value)) : 0;
}

export function clampColor(color: OklchColor): OklchColor {
  return {
    l: clampChannel(color.l, 1),
    c: clampChannel(color.c, 0.4),
    h: Number.isFinite(color.h)
      ? color.h >= 0 && color.h < 360
        ? color.h
        : ((color.h % 360) + 360) % 360
      : 0,
    a: clampChannel(color.a, 1),
  };
}

export const cssColor = (c: OklchColor) =>
  `oklch(${round(c.l)} ${round(c.c)} ${round(c.h, 2)})`;

export const percentColor = (c: OklchColor) =>
  `oklch(${round(c.l * 100, 2)}% ${round((c.c / 0.4) * 100, 2)}% ${round(c.h, 2)}deg)`;

export function parseCssColor(text: string) {
  try {
    return parse(text.trim().toLowerCase());
  } catch {
    return undefined;
  }
}

export function oklchToHsl(color: OklchColor): Hsl {
  const rgb = toRgb({ mode: "oklch", l: color.l, c: color.c, h: color.h });
  const clamped = {
    mode: "rgb" as const,
    r: clampChannel(rgb.r, 1),
    g: clampChannel(rgb.g, 1),
    b: clampChannel(rgb.b, 1),
  };
  const hsl = toHsl(clamped);
  return {
    h: round(Number.isFinite(hsl.h) ? ((hsl.h! % 360) + 360) % 360 : 0, 2),
    s: round(clampChannel((hsl.s ?? 0) * 100, 100), 2),
    l: round(clampChannel((hsl.l ?? 0) * 100, 100), 2),
  };
}

export function hslToOklch(hsl: Hsl): OklchColor {
  const converted = toOklch({
    mode: "hsl",
    h: hsl.h,
    s: hsl.s / 100,
    l: hsl.l / 100,
  });
  return clampColor({
    l: converted.l ?? 0,
    c: converted.c ?? 0,
    h: converted.h ?? hsl.h ?? 0,
    a: 1,
  });
}

const sampleContexts = new Map<
  PredefinedColorSpace,
  CanvasRenderingContext2D
>();

export function sampleChannels(
  color: string,
  colorSpace: PredefinedColorSpace = "srgb",
) {
  if (typeof document === "undefined") {
    const parsed = parseCssColor(color);
    const rgb = parsed ? toRgb(parsed) : { r: 0, g: 0, b: 0 };
    return {
      channels: [
        Math.round(clampChannel(rgb.r, 1) * 255),
        Math.round(clampChannel(rgb.g, 1) * 255),
        Math.round(clampChannel(rgb.b, 1) * 255),
        255,
      ] as const,
      colorSpace: "srgb" as PredefinedColorSpace,
    };
  }

  let ctx = sampleContexts.get(colorSpace);
  if (!ctx) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    ctx =
      canvas.getContext("2d", {
        colorSpace,
        willReadFrequently: true,
      }) ?? undefined;
    if (ctx) sampleContexts.set(colorSpace, ctx);
  }
  if (!ctx) throw new Error("Canvas 2D is unavailable");

  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1, 1);
  const image = ctx.getImageData(0, 0, 1, 1, { colorSpace });
  const [r, g, b, a] = image.data;
  return {
    channels: [r ?? 0, g ?? 0, b ?? 0, a ?? 255] as const,
    colorSpace: image.colorSpace ?? "srgb",
  };
}

export function sampleColor(color: string) {
  const sample = sampleChannels(color);
  const [r, g, b, a] = sample.channels;
  return {
    ...sample,
    rgb: `rgb(${r} ${g} ${b})`,
    hex: `#${[r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("")}${a === 255 ? "" : a.toString(16).padStart(2, "0")}`,
  };
}

export function colorGamut(color: OklchColor) {
  const source = { mode: "oklch", ...color, alpha: color.a } as const;
  const rgb = toRgb(source);
  const p3 = toP3(source);
  const inside = ({ r, g, b }: Pick<typeof rgb, "r" | "g" | "b">) =>
    [r, g, b].every((value) => value >= -0.00001 && value <= 1.00001);
  return {
    srgb: inside(rgb),
    p3: inside(p3),
    srgbChannels: [rgb.r, rgb.g, rgb.b].map((value) => round(value * 255, 2)),
    p3Css: `color(display-p3 ${[p3.r, p3.g, p3.b].map((value) => round(value, 6)).join(" ")})`,
  };
}

export function parseDisplayP3(text: string): OklchColor | null {
  const parsed = parseCssColor(text);
  if (!parsed || parsed.mode !== "p3") return null;
  const color = toOklch(parsed);
  const result = {
    l: color.l,
    c: color.c,
    h: color.h ?? 0,
    a: 1,
  };
  return Object.values(result).every(Number.isFinite)
    ? clampColor(result)
    : null;
}
