import {
  clampChannel,
  clampColor,
  cssColor,
  parseCssColor,
  percentColor,
  round,
  sampleColor,
  type OklchColor,
  type PickerMode,
} from "./color";
import { converter } from "culori";

const toLch = converter("lch");
const toHsl = converter("hsl");
const toOklch = converter("oklch");

export type Coordinates = [number, number, number];

const mappings = [
  { x: 0, y: 1, fixed: 2 },
  { x: 0, y: 2, fixed: 1 },
  { x: 1, y: 2, fixed: 0 },
] as const;

export type PlaneMapping = (typeof mappings)[number];
export type PlaneRequest = {
  mode: PickerMode;
  mapping: PlaneMapping;
  fixedValue: number;
};

export function pickerPlanes(mode: PickerMode) {
  return mode === "RGB"
    ? mappings
    : ([mappings[2], mappings[1], mappings[0]] as const);
}

const coordinateCache = new WeakMap<
  OklchColor,
  Partial<Record<PickerMode, Coordinates>>
>();

export const cssFunctions = {
  RGB: "rgb",
  HSL: "hsl",
  HCL: "lch",
  OKHCL: "oklch",
} satisfies Record<PickerMode, string>;

export type ChannelDef = {
  name: string;
  max: number;
  unit: string;
  step: number;
};

export const channels = {
  RGB: [
    { name: "Red", max: 255, unit: "", step: 1 },
    { name: "Green", max: 255, unit: "", step: 1 },
    { name: "Blue", max: 255, unit: "", step: 1 },
  ],
  HSL: [
    { name: "Hue", max: 360, unit: "°", step: 0.1 },
    { name: "Saturation", max: 100, unit: "%", step: 0.1 },
    { name: "Lightness", max: 100, unit: "%", step: 0.1 },
  ],
  HCL: [
    { name: "Hue", max: 360, unit: "°", step: 0.1 },
    { name: "Chroma", max: 150, unit: "", step: 0.1 },
    { name: "Lightness", max: 100, unit: "%", step: 0.1 },
  ],
  OKHCL: [
    { name: "Hue", max: 360, unit: "°", step: 0.1 },
    { name: "Chroma", max: 0.4, unit: "", step: 0.001 },
    { name: "Lightness", max: 1, unit: "", step: 0.001 },
  ],
} satisfies Record<PickerMode, readonly [ChannelDef, ChannelDef, ChannelDef]>;

export function pickerExpression(
  color: OklchColor,
  mode: PickerMode,
  percent = false,
) {
  if (!percent) {
    if (mode === "RGB") return sampleColor(cssColor(color)).hex;
    if (mode === "OKHCL") return cssColor(color);
    const [x, y, z] = coordinates(color, mode);
    return coordinateCss([round(x, 3), round(y, 3), round(z, 3)], mode);
  }
  if (mode === "OKHCL") return percentColor(color);
  const values = coordinates(color, mode).map((value, index) =>
    mode !== "RGB" && index === 0
      ? `${round(value, 3)}deg`
      : `${round((value / channels[mode][index]!.max) * 100, 2)}%`,
  );
  if (mode === "HCL") values.reverse();
  return `${cssFunctions[mode]}(${values.join(" ")})`;
}

export function parsePickerExpression(
  text: string,
  mode: PickerMode,
): OklchColor | null {
  const parsed = parseCssColor(text);
  const expectedMode = cssFunctions[mode];
  if (!parsed || parsed.mode !== expectedMode) return null;
  let values: Coordinates;
  switch (parsed.mode) {
    case "rgb":
      values = [
        (parsed.r ?? 0) * 255,
        (parsed.g ?? 0) * 255,
        (parsed.b ?? 0) * 255,
      ];
      break;
    case "hsl":
      values = [parsed.h ?? 0, (parsed.s ?? 0) * 100, (parsed.l ?? 0) * 100];
      break;
    case "lch":
    case "oklch":
      values = [parsed.h ?? 0, parsed.c ?? 0, parsed.l ?? 0];
      break;
    default:
      return null;
  }
  if (!values.every(Number.isFinite)) return null;
  if (mode !== "RGB") values[0] = ((values[0] % 360) + 360) % 360;
  return fromCoordinates(values, mode, 1);
}

export function coordinates(color: OklchColor, mode: PickerMode): Coordinates {
  let cached = coordinateCache.get(color);
  if (!cached) {
    cached = {};
    coordinateCache.set(color, cached);
  }
  return (cached[mode] ??= clampCoordinates(
    calculateCoordinates(clampColor(color), mode),
    mode,
  ));
}

export function clampCoordinates(
  values: Coordinates,
  mode: PickerMode,
): Coordinates {
  return [
    clampChannel(values[0], channels[mode][0].max),
    clampChannel(values[1], channels[mode][1].max),
    clampChannel(values[2], channels[mode][2].max),
  ];
}

function calculateCoordinates(
  color: OklchColor,
  mode: PickerMode,
): Coordinates {
  if (mode === "OKHCL") return [color.h, color.c, color.l];
  if (mode === "HCL") {
    const c = toLch({ mode: "oklch", ...color });
    return [c.h ?? color.h, c.c, c.l];
  }
  if (mode === "RGB") {
    const [r, g, b] = sampleColor(cssColor({ ...color, a: 1 })).channels;
    return [r, g, b];
  }
  const [r, g, b] = coordinates(color, "RGB");
  const c = toHsl({ mode: "rgb", r: r / 255, g: g / 255, b: b / 255 });
  return [c.h ?? color.h, (c.s ?? 0) * 100, (c.l ?? 0) * 100];
}

export function coordinateCss(
  [x, y, z]: Coordinates,
  mode: PickerMode,
): string {
  if (mode === "RGB") return `rgb(${x} ${y} ${z})`;
  if (mode === "HSL") return `hsl(${x} ${y}% ${z}%)`;
  if (mode === "HCL") return `lch(${z} ${y} ${x})`;
  return `oklch(${z} ${y} ${x})`;
}

export function fromCoordinates(
  values: Coordinates,
  mode: PickerMode,
  a = 1,
): OklchColor {
  const [x, y, z] = clampCoordinates(values, mode);
  if (mode === "OKHCL") return clampColor({ h: x, c: y, l: z, a });
  const c =
    mode === "RGB"
      ? toOklch({ mode: "rgb", r: x / 255, g: y / 255, b: z / 255 })
      : mode === "HSL"
        ? toOklch({ mode: "hsl", h: x, s: y / 100, l: z / 100 })
        : toOklch({ mode: "lch", h: x, c: y, l: z });
  return clampColor({
    l: c.l ?? 0,
    c: c.c ?? 0,
    h: c.h ?? (mode === "RGB" ? 0 : x),
    a,
  });
}
