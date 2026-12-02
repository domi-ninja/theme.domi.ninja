import {
  feedbackDefaults,
  type ChartKeys,
  type Hsl,
  type Theme,
  type ThemeConfig,
} from "@/shared/theme-config";

import {
  APCA_ENHANCED_MIN,
  APCA_TEXT_MIN,
  contrastLc,
  repairInk,
} from "./contrast-audit";
import { Colord, extend } from "colord";
import harmoniesPlugin from "colord/plugins/harmonies";
import mixPlugin from "colord/plugins/mix";
import { clampChroma, converter, displayable, type Oklch } from "culori";

extend([harmoniesPlugin, mixPlugin]);

const createRandom = (random: () => number) => ({
  number: {
    int: (options: { min: number; max: number }) => {
      return (
        Math.floor(random() * (options.max - options.min + 1)) + options.min
      );
    },
    float: (options: { min: number; max: number }) => {
      return random() * (options.max - options.min) + options.min;
    },
  },
  datatype: {
    boolean: () => {
      return random() < 0.5;
    },
  },
  helpers: {
    arrayElement: <T extends readonly unknown[] | Array<unknown>>(
      arr: T,
    ): T[number] => {
      return arr[Math.floor(random() * arr.length)];
    },
  },
});

type Random = ReturnType<typeof createRandom>;

const createPrimaryColor = (faker: Random): Hsl => {
  return {
    h: faker.number.int({ min: 0, max: 360 }),
    s: faker.number.int({ min: 0, max: 100 }),
    l: faker.number.int({ min: 10, max: 90 }),
  };
};

const createContrast = (color: Colord) => {
  const surface = colordToHsl(color);
  const darken = strongestInk(surface) === "black";
  let opposite = color;

  let i = 0;
  while (contrastLc(colordToHsl(opposite), surface) < APCA_ENHANCED_MIN) {
    opposite = darken ? opposite.darken(0.2) : opposite.lighten(0.2);
    if (i++ > 10) break;
  }
  return opposite;
};

const colordToHsl = (color: Colord): Hsl => {
  const hsla = color.toHsl();

  return {
    h: hsla.h,
    s: hsla.s,
    l: hsla.l,
  };
};

const createBackgroundLight = (hue: number, faker: Random): Hsl => {
  return {
    h: hue,
    s: faker.number.int({ min: 15, max: 55 }),
    l: faker.number.int({ min: 91, max: 94 }),
  };
};

// HSL lightness of the lighter slate-gray dark-mode endpoint, rgb(115, 115, 115).
const maxDarkSurfaceLightness = (115 / 255) * 100;
const maxDarkBackgroundLightness = maxDarkSurfaceLightness - 5;

const createBackgroundDark = (hue: number, faker: Random): Hsl => {
  return {
    h: hue,
    s: faker.helpers.arrayElement([0, 0, 0, 2, 4, 6]),
    l: faker.number.float({ min: 0, max: maxDarkBackgroundLightness }),
  };
};

const createForegroundLight = (hue: number, faker: Random): Hsl => {
  return {
    h: hue,
    s: faker.number.int({
      min: 50,
      max: 80,
    }),
    l: faker.number.int({
      min: 0,
      max: 5,
    }),
  };
};

const createForegroundDark = (hue: number, faker: Random): Hsl => {
  return {
    h: hue,
    s: faker.number.int({
      min: 10,
      max: 40,
    }),
    l: faker.number.int({
      min: 97,
      max: 100,
    }),
  };
};

export const createDestructive = (faker = createRandom(Math.random)) =>
  new Colord({
    h: faker.number.int({ min: 0, max: 22 }),
    s: 100,
    l: faker.number.int({ min: 38, max: 50 }),
  });

const modes = ["complementary", "triadic", "analogous", "slick"] as const;

const createColorHarmony = (
  primary: Colord,
  mode: (typeof modes)[number],
  shouldMatch: boolean,
  faker: Random,
  isDark?: boolean,
) => {
  if (mode === "triadic") {
    const [, secondary, accent] = primary.harmonies(mode);
    if (!secondary || !accent) throw new Error("Failed to create harmony");

    return {
      secondary,
      accent,
    };
  }

  if (mode === "complementary") {
    const [, secondary] = primary.harmonies(mode);
    if (!secondary) throw new Error("Failed to create harmony");

    return {
      secondary,
      accent: secondary,
    };
  }

  if (mode === "analogous") {
    const [secondary, , accent] = primary.harmonies(mode);
    if (!secondary || !accent) throw new Error("Failed to create harmony");

    return {
      secondary,
      accent,
    };
  }

  if (mode === "slick") {
    if (isDark) {
      const baseSaturation = faker.number.int({ min: 0, max: 20 });
      const baseLightness = faker.number.int({ min: 8, max: 44 });

      const clr = new Colord({
        h: primary.hue(),
        s: baseSaturation,
        l: baseLightness,
      });

      return {
        secondary: clr,
        accent: shouldMatch
          ? clr
          : clr
              .saturate(faker.number.float({ min: 0.05, max: 0.1 }))
              .lighten(faker.number.float({ min: 0.05, max: 0.1 })),
      };
    }

    const baseSaturation = faker.number.int({ min: 0, max: 20 });
    const baseLightness = faker.number.int({ min: 80, max: 92 });

    const clr = new Colord({
      h: primary.hue(),
      s: baseSaturation,
      l: baseLightness,
    });

    return {
      secondary: clr,
      accent: shouldMatch
        ? clr
        : clr
            .darken(faker.number.float({ min: 0.05, max: 0.1 }))
            .saturate(faker.number.float({ min: 0.05, max: 0.1 })),
    };
  }

  throw new Error("Invalid mode");
};

export const createContrastHsl = (color: Hsl): Hsl => {
  const generated = colordToHsl(createContrast(new Colord(color)));
  if (contrastLc(generated, color) >= APCA_ENHANCED_MIN) return generated;
  const fallback = strongestInk(color) === "white" ? white : black;
  return contrastLc(generated, color) >= contrastLc(fallback, color)
    ? generated
    : fallback;
};

const black = { h: 0, s: 0, l: 0 };
const nearBlack = { h: 0, s: 0, l: (0x1a / 255) * 100 };
const white = { h: 0, s: 0, l: 100 };

const toOklch = converter("oklch");
const toOklab = converter("oklab");
const toHsl = converter("hsl");
const css = ({ h, s, l }: Hsl) => ({
  mode: "hsl" as const,
  h,
  s: s / 100,
  l: l / 100,
});

export const MIN_SECONDARY_SEPARATION = 0.28;
export const MIN_CARD_BG_SEPARATION = 0.035;
export const MIN_INPUT_CARD_SEPARATION = 0.22;
export const MIN_DANGER_HUE_GAP = 14;
export const MIN_RING_CONTRAST = 40;

export function oklabDistance(a: Hsl, b: Hsl) {
  const x = toOklab(css(a));
  const y = toOklab(css(b));
  return Math.hypot(x.l - y.l, x.a - y.a, x.b - y.b);
}

function bestTextContrast(surface: Hsl) {
  return Math.max(contrastLc(white, surface), contrastLc(black, surface));
}

// Ensure an automatically generated secondary color is clearly distinct from
// primary in perceptual OKLab space while maintaining strong text contrast.
export function separateSecondary(
  avoid: Hsl | readonly Hsl[],
  candidate: Hsl,
  isDark: boolean,
  preserveHue = false,
): Hsl {
  const primaries = Array.isArray(avoid) ? avoid : [avoid];
  const distinct = (color: Hsl) =>
    primaries.every(
      (primary) => oklabDistance(primary, color) >= MIN_SECONDARY_SEPARATION,
    );
  const legible = (color: Hsl) =>
    bestTextContrast(color) >= APCA_ENHANCED_MIN + 1;

  if (distinct(candidate) && legible(candidate)) return candidate;

  const base = toOklch(css(candidate));
  const primaryOklch = toOklch(css(primaries[0]!));
  const candidateHue =
    (base.c > 1e-7 ? base.h : undefined) ??
    (primaryOklch.c > 1e-7 ? primaryOklch.h : undefined) ??
    candidate.h;

  // Prefer mode-appropriate lightnesses while covering both dark and bright ends.
  const lightnesses = isDark
    ? [0.26, 0.34, 0.88, 0.2, 0.94, 0.14, 0.82, 0.4]
    : [0.9, 0.84, 0.26, 0.95, 0.18, 0.78, 0.34, 0.12];
  const chromas = [
    Math.max(0.04, Math.min(0.18, base.c)),
    0.16,
    0.1,
    0.03,
    0.22,
    0,
  ];

  // Try preserving candidateHue first so unlinked light/dark generation keeps a shared OKLCH hue.
  const hueOffsets = preserveHue ? [0] : [0, 180, 120, 240, 90, 270, 60, 300];
  let best: Hsl | undefined;
  let bestScore = -1;

  for (const offset of hueOffsets) {
    const h = (((candidateHue + offset) % 360) + 360) % 360;
    for (const l of lightnesses) {
      for (const c of chromas) {
        const mapped = inGamutHsl({ mode: "oklch", l, c, h });
        // Keep exact picker hue on neutrals so hue-matching tests stay invariant.
        const color = mapped.s < 1e-5 ? { h, s: 0, l: mapped.l } : mapped;
        if (distinct(color) && legible(color)) return color;
        const minDist = Math.min(
          ...primaries.map((primary) => oklabDistance(primary, color)),
        );
        const score =
          (legible(color) ? 10 : 0) +
          Math.min(minDist, MIN_SECONDARY_SEPARATION) * 10 +
          minDist;
        if (score > bestScore) {
          bestScore = score;
          best = color;
        }
      }
    }
  }

  return best ?? candidate;
}

function inGamutHsl(color: Oklch): Hsl {
  const mapped = toHsl(clampChroma(color, "oklch", "rgb"));
  return {
    h: mapped.h ?? 0,
    s: Math.min(100, Math.max(0, mapped.s * 100)),
    l: mapped.l * 100,
  };
}

function lightAccent(harmony: Colord): Hsl {
  const accent = colordToHsl(harmony);
  const color = toOklch(css(accent));
  const minLightness = 0.86;
  return color.l >= minLightness
    ? accent
    : inGamutHsl({ ...color, l: minLightness });
}

function hueDistance(a: number, b: number) {
  const delta = Math.abs(a - b) % 360;
  return Math.min(delta, 360 - delta);
}

// A neutral has no rendered hue. Keep its picker hue without tinting it.
export function matchGeneratedHue(source: Hsl, target: Hsl): [Hsl, Hsl] {
  const a = toOklch(css(source));
  const b = toOklch(css(target));
  // Matrix round-off can give gray a tiny chroma and an arbitrary hue.
  const h =
    (a.c > 1e-7 ? a.h : undefined) ??
    (b.c > 1e-7 ? b.h : undefined) ??
    source.h;
  function atHue(original: Hsl, color: Oklch) {
    if (color.c <= 1e-7 || color.h === undefined)
      return { h, s: 0, l: original.l };
    return hueDistance(h, color.h) < 1e-7
      ? original
      : inGamutHsl({ ...color, h });
  }
  return [atHue(source, a), atHue(target, b)];
}

function strongestInk(background: Hsl) {
  return contrastLc(white, background) >= contrastLc(black, background)
    ? "white"
    : "black";
}

export function primaryForeground(background: Hsl): Hsl {
  if (contrastLc(white, background) >= APCA_ENHANCED_MIN) return white;
  if (contrastLc(black, background) < APCA_ENHANCED_MIN)
    return strongestInk(background) === "white" ? white : black;
  // Keep the lightest neutral that still reaches the enhanced contrast target.
  for (let byte = 127; byte > 0; byte--) {
    const candidate = { h: 0, s: 0, l: (byte / 255) * 100 };
    if (contrastLc(candidate, background) >= APCA_ENHANCED_MIN)
      return candidate;
  }
  return black;
}

export function buttonTextColors(
  theme: Pick<
    Theme,
    "primary" | "primaryForeground" | "background" | "foreground"
  >,
) {
  const link =
    (["primary", "primaryForeground", "foreground"] as const).find(
      (key) => contrastLc(theme[key], theme.background) >= APCA_TEXT_MIN,
    ) ?? strongestInk(theme.background);
  const strongest = strongestInk(theme.primary);
  const target = Math.min(
    APCA_ENHANCED_MIN,
    contrastLc(strongest === "white" ? white : black, theme.primary),
  );
  const filled =
    contrastLc(theme.primaryForeground, theme.primary) >= target
      ? "primaryForeground"
      : strongest;
  return { link, filled };
}

// Standalone error text follows the surfaces where forms and alerts appear.
export function destructiveText({
  background,
  card,
  popover,
  destructive,
}: Pick<Theme, "background" | "card" | "popover" | "destructive">) {
  const dark = strongestInk(background) === "white";
  const seed = { h: destructive.h, s: 85, l: dark ? 73 : 36 };
  return repairInk(
    seed,
    [background, card, popover].map((surface) => ({
      ink: "destructiveForeground",
      surface,
      minLc: APCA_TEXT_MIN + 1,
    })),
    10,
  );
}

export function generatedDestructiveForeground(fill: Hsl) {
  return contrastLc(white, fill) >= contrastLc(nearBlack, fill)
    ? white
    : nearBlack;
}

function supportsDestructiveForeground(fill: Hsl) {
  return (
    contrastLc(generatedDestructiveForeground(fill), fill) >= APCA_TEXT_MIN + 1
  );
}

function repairDestructiveFill(fill: Hsl) {
  if (supportsDestructiveForeground(fill)) return fill;
  const adjusted = { ...fill };
  while (adjusted.l > 0 && !supportsDestructiveForeground(adjusted)) {
    adjusted.l = Math.max(0, adjusted.l - 1);
  }
  return adjusted;
}

function visibleRed(primary: Hsl) {
  const red = toOklch(css(primary));
  return red.c >= 0.025 && red.h !== undefined && hueDistance(red.h, 20) <= 32
    ? { h: red.h, l: red.l }
    : undefined;
}

// The destructive fill sits on the sRGB gamut boundary (100% HSL saturation).
// Find that boundary without moving the chosen OKLCH hue or lightness.
function saturatedDanger(l: number, h: number): Hsl {
  let lo = 0,
    hi = 0.4;
  for (let i = 0; i < 32; i++) {
    const c = (lo + hi) / 2;
    if (displayable({ mode: "oklch", l, c, h })) lo = c;
    else hi = c;
  }
  const fill = inGamutHsl({ mode: "oklch", l, c: lo, h });
  return { ...fill, s: 100 };
}

export function matchDestructiveHues(
  theme: ThemeConfig,
  mode: keyof ThemeConfig,
) {
  const other = mode === "light" ? "dark" : "light";
  const source = toOklch(css(theme[mode].destructive));
  const target = toOklch(css(theme[other].destructive));
  const reds = {
    light: visibleRed(theme.light.primary),
    dark: visibleRed(theme.dark.primary),
  };
  function fillAtHue(palette: keyof ThemeConfig, h: number) {
    const original = theme[palette].destructive;
    const color = toOklch(css(original));
    const red = reds[palette];
    for (const l of [color.l, 0.6, 0.7, 0.69, 0.45, 0.8, 0.38, 0.32, 0.75]) {
      if (red && Math.abs(l - red.l) < 0.16) continue;
      const fill =
        l === color.l && color.h === h ? original : saturatedDanger(l, h);
      if (toOklch(css(fill)).c >= 0.15 && supportsDestructiveForeground(fill))
        return fill;
    }
  }
  // Keep destructive hues in red / crimson / vermilion instead of drifting into pink.
  for (const h of [source.h, target.h, 28, 12, 38, 4, 46, 356, 52]) {
    if (
      h === undefined ||
      [reds.light, reds.dark].some(
        (red) => red && hueDistance(red.h, h) < MIN_DANGER_HUE_GAP,
      )
    )
      continue;
    const light = fillAtHue("light", h),
      dark = fillAtHue("dark", h);
    if (light && dark) {
      theme.light.destructive = light;
      theme.dark.destructive = dark;
      return;
    }
  }
}

// Preserve vividness and separate the destructive fill from a red primary
// without drifting far into pink/magenta.
function separateDanger(primary: Hsl, fill: Hsl): Hsl {
  const red = visibleRed(primary);
  if (!red) return fill;
  const redHue = red.h;
  const distinct = (candidate: Oklch) =>
    candidate.h !== undefined &&
    hueDistance(candidate.h, redHue) >= MIN_DANGER_HUE_GAP &&
    Math.abs(candidate.l - red.l) >= 0.16;
  if (distinct(toOklch(css(fill))) && supportsDestructiveForeground(fill))
    return fill;
  let fallback;
  for (const h of [fill.h, 344, 24, 340, 26, 338, 12, 4]) {
    for (const l of [fill.l, 48, 38, 60, 32, 65, 26, 72, 22]) {
      const candidate = { h, l, s: 100 };
      const color = toOklch(css(candidate));
      if (distinct(color) && supportsDestructiveForeground(candidate)) {
        if (color.c >= 0.15) return candidate;
        fallback ??= candidate;
      }
    }
  }
  return fallback ?? fill;
}

function createCardSurface(background: Hsl, isDark: boolean): Hsl {
  // Cards are always lighter than the page background in both light and dark modes.
  const maxL = isDark ? maxDarkSurfaceLightness : 100;
  for (let step = 5; step <= 12; step += 1) {
    const candidate = {
      ...background,
      l: Math.min(maxL, background.l + step),
    };
    if (oklabDistance(background, candidate) >= MIN_CARD_BG_SEPARATION) {
      return candidate;
    }
  }
  return { ...background, l: maxL };
}

export function createRingColor(
  primary: Hsl,
  background: Hsl,
  card: Hsl,
  isDark: boolean,
): Hsl {
  const visible = (color: Hsl) =>
    contrastLc(color, background) >= MIN_RING_CONTRAST &&
    contrastLc(color, card) >= MIN_RING_CONTRAST;
  if (visible(primary)) return primary;

  const base = toOklch(css(primary));
  const hue = base.h ?? primary.h;
  const targetChroma = (base.c ?? 0) >= 0.02 ? Math.max(base.c ?? 0, 0.11) : 0;
  let best = primary;
  let bestScore = Math.min(
    contrastLc(primary, background),
    contrastLc(primary, card),
  );

  for (let step = 1; step <= 24; step++) {
    const l = isDark
      ? Math.min(0.95, base.l + step * 0.035)
      : Math.max(0.18, base.l - step * 0.035);
    const clamped = clampChroma(
      { mode: "oklch", l, c: targetChroma, h: hue },
      "oklch",
    );
    const converted = toHsl(clamped);
    const candidate: Hsl = {
      h: converted.h ?? primary.h,
      s: (converted.s ?? 0) * 100,
      l: (converted.l ?? l) * 100,
    };
    if (visible(candidate)) return candidate;
    const score = Math.min(
      contrastLc(candidate, background),
      contrastLc(candidate, card),
    );
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  return best;
}

export const createThemeConfig = (
  primaryColor?: Hsl,
  secondaryColor?: Hsl,
  accentColor?: Hsl,
  random = Math.random,
) => {
  const faker = createRandom(random);
  const primaryBase = new Colord(primaryColor ?? createPrimaryColor(faker));

  const primaryLight = primaryColor ?? colordToHsl(primaryBase);
  const primaryDark = primaryLight;
  const primaryLightForeground = primaryForeground(primaryLight);
  const primaryDarkForeground = primaryLightForeground;
  const harmonyBase = secondaryColor
    ? primaryBase.mix(secondaryColor, 0.5)
    : primaryBase;
  const backgroundDark = createBackgroundDark(harmonyBase.hue(), faker);
  const backgroundLight = createBackgroundLight(harmonyBase.hue(), faker);
  const foregroundDark = createForegroundDark(harmonyBase.hue(), faker);
  const foregroundLight = createForegroundLight(harmonyBase.hue(), faker);

  const cardBoolean = faker.datatype.boolean();

  const cardLight = createCardSurface(backgroundLight, false);
  const cardDark = createCardSurface(backgroundDark, true);

  const cardLightForeground = cardBoolean
    ? colordToHsl(new Colord(foregroundLight).darken(0.01))
    : foregroundLight;

  const cardDarkForeground = cardBoolean
    ? colordToHsl(new Colord(foregroundDark).lighten(0.01))
    : foregroundDark;

  const popoverBoolean = faker.datatype.boolean();

  const popoverLight = popoverBoolean ? cardLight : backgroundLight;
  const popoverDark = popoverBoolean ? cardDark : backgroundDark;

  const popoverLightForeground = popoverBoolean
    ? cardLightForeground
    : foregroundLight;

  const popoverDarkForeground = popoverBoolean
    ? cardDarkForeground
    : foregroundDark;

  const harmonyMode = faker.helpers.arrayElement(modes);

  // Whether the secondary and accent colors should match if mode is "slick"
  const shouldMatch = faker.datatype.boolean();

  const lightHarmonies = createColorHarmony(
    harmonyBase,
    harmonyMode,
    shouldMatch,
    faker,
    false,
  );

  const secondaryLight =
    secondaryColor ??
    separateSecondary(
      primaryLight,
      colordToHsl(lightHarmonies.secondary),
      false,
    );
  const secondaryLightForeground = createContrastHsl(secondaryLight);

  const accentLight = accentColor ?? lightAccent(lightHarmonies.accent);
  const accentLightForeground = createContrastHsl(accentLight);

  const darkHarmonies = createColorHarmony(
    harmonyBase,
    harmonyMode,
    shouldMatch,
    faker,
    true,
  );

  const secondaryDark =
    secondaryColor ??
    separateSecondary(primaryDark, colordToHsl(darkHarmonies.secondary), true);
  const secondaryDarkForeground = createContrastHsl(secondaryDark);

  const accentDark = accentColor ?? colordToHsl(darkHarmonies.accent);
  const accentDarkForeground = createContrastHsl(accentDark);

  const destructive = colordToHsl(createDestructive(faker));
  const destructiveLight = separateDanger(
    primaryLight,
    repairDestructiveFill(destructive),
  );
  const destructiveDark = separateDanger(
    primaryDark,
    repairDestructiveFill({
      ...destructive,
      l: faker.number.int({ min: 42, max: 52 }),
    }),
  );

  const mutedBaseDeviations = {
    s: faker.number.int({ min: 5, max: 40 }),
    l: faker.number.int({ min: 0, max: 10 }),
  };

  const mutedLight = {
    h: secondaryLight.h,
    s: mutedBaseDeviations.s,
    l: 85 + mutedBaseDeviations.l,
  };

  const mutedDarkOffset = faker.number.int({ min: 4, max: 10 });
  const mutedDark = {
    h: secondaryDark.h,
    s: mutedBaseDeviations.s,
    l:
      backgroundDark.l >= 14
        ? Math.max(4, backgroundDark.l - mutedDarkOffset)
        : Math.min(maxDarkSurfaceLightness, backgroundDark.l + mutedDarkOffset),
  };

  const mutedForegroundBaseDeviations = {
    s: faker.number.int({ min: 0, max: 15 }),
    l: faker.number.int({ min: 0, max: 15 }),
  };

  const mutedForegroundLight = {
    h: mutedLight.h,
    s: mutedForegroundBaseDeviations.s,
    l: 25 + mutedForegroundBaseDeviations.l,
  };

  const mutedForegroundDark = {
    h: mutedDark.h,
    s: mutedForegroundBaseDeviations.s,
    l: Math.min(
      96,
      Math.max(
        75 - mutedForegroundBaseDeviations.l,
        Math.max(backgroundDark.l, cardDark.l, mutedDark.l) + 46,
      ),
    ),
  };

  const borderDeviations = {
    s: faker.number.int({ min: 2, max: 15 }),
    l: faker.number.int({ min: 5, max: 10 }),
  };

  const borderLight = {
    h: backgroundLight.h,
    s: borderDeviations.s,
    l: Math.min(backgroundLight.l, cardLight.l) - borderDeviations.l,
  };

  let inputLightL = Math.max(20, borderLight.l - 34);
  while (
    inputLightL > 10 &&
    (oklabDistance({ ...borderLight, l: inputLightL }, cardLight) <
      MIN_INPUT_CARD_SEPARATION ||
      contrastLc({ ...borderLight, l: inputLightL }, cardLight) < 30)
  ) {
    inputLightL -= 2;
  }
  const inputLight = { ...borderLight, l: inputLightL };

  let inputDarkL = Math.min(86, Math.max(24, cardDark.l + 18));
  while (
    inputDarkL < 88 &&
    (oklabDistance(
      { ...backgroundDark, s: borderDeviations.s, l: inputDarkL },
      cardDark,
    ) < MIN_INPUT_CARD_SEPARATION ||
      contrastLc(
        { ...backgroundDark, s: borderDeviations.s, l: inputDarkL },
        cardDark,
      ) < 25)
  ) {
    inputDarkL += 2;
  }
  const inputDark = {
    h: backgroundDark.h,
    s: borderDeviations.s,
    l: inputDarkL,
  };
  const borderDark = {
    ...inputDark,
    l: Math.min(92, inputDark.l + 4),
  };

  const chartLight = buildChartTheme({
    secondary: secondaryLight,
    primary: primaryLight,
    accent: accentLight,
  });

  const chartDark = buildChartTheme({
    secondary: secondaryDark,
    primary: primaryDark,
    accent: accentDark,
  });

  return {
    light: {
      ...feedbackDefaults.light,
      background: backgroundLight,
      foreground: foregroundLight,
      card: cardLight,
      cardForeground: cardLightForeground,
      popover: popoverLight,
      popoverForeground: popoverLightForeground,
      primary: primaryLight,
      primaryForeground: primaryLightForeground,
      secondary: secondaryLight,
      secondaryForeground: secondaryLightForeground,
      accent: accentLight,
      accentForeground: accentLightForeground,
      destructive: destructiveLight,
      destructiveForeground: generatedDestructiveForeground(destructiveLight),
      muted: mutedLight,
      mutedForeground: mutedForegroundLight,
      border: borderLight,
      input: inputLight,
      ring: createRingColor(primaryLight, backgroundLight, cardLight, false),
      ...chartLight,
    },
    dark: {
      ...feedbackDefaults.dark,
      background: backgroundDark,
      foreground: foregroundDark,
      card: cardDark,
      cardForeground: cardDarkForeground,
      popover: popoverDark,
      popoverForeground: popoverDarkForeground,
      primary: primaryDark,
      primaryForeground: primaryDarkForeground,
      secondary: secondaryDark,
      secondaryForeground: secondaryDarkForeground,
      accent: accentDark,
      accentForeground: accentDarkForeground,
      destructive: destructiveDark,
      destructiveForeground: generatedDestructiveForeground(destructiveDark),
      muted: mutedDark,
      mutedForeground: mutedForegroundDark,
      border: borderDark,
      input: inputDark,
      ring: createRingColor(primaryDark, backgroundDark, cardDark, true),
      ...chartDark,
    },
  };
};

// Allocate each hue and lightness once. Chroma can shrink to fit sRGB without
// collapsing the OKLCH spacing between the five displayed series.
function buildChartTheme(
  theme: Pick<Theme, "primary" | "secondary" | "accent">,
) {
  const seeds = [theme.primary, theme.secondary, theme.accent].map((seed) =>
    toOklch(css(seed)),
  );
  const base = seeds.find((seed) => seed.c >= 0.025)?.h ?? 260;
  const hues = [0, 144, 288, 72, 216].map((offset) => (base + offset) % 360);
  const levels = [0.56, 0.76, 0.36, 0.66, 0.46];
  function takeClosest(values: number[], distance: (value: number) => number) {
    const best = values.reduce((a, b) =>
      distance(b) < distance(a) - 1e-7 ? b : a,
    );
    values.splice(values.indexOf(best), 1);
    return best;
  }
  function next(index: number) {
    const seed = seeds[index];
    const h = takeClosest(hues, (value) =>
      seed?.h !== undefined && seed.c >= 0.025 ? hueDistance(value, seed.h) : 0,
    );
    const l = takeClosest(levels, (value) =>
      seed ? Math.abs(value - seed.l) : 0,
    );
    const c = Math.max(0.12, Math.min(0.19, seed?.c ?? 0.15));
    return inGamutHsl({ mode: "oklch", l, c, h });
  }
  return {
    "chart-1": next(0),
    "chart-2": next(1),
    "chart-3": next(2),
    "chart-4": next(3),
    "chart-5": next(4),
  };
}

export function alignDestructiveWithPrimary(theme: Theme): Theme {
  const destructive = separateDanger(theme.primary, theme.destructive);
  return destructive === theme.destructive ? theme : { ...theme, destructive };
}

export function updateThemeSeed(
  theme: Theme,
  key: "primary" | "secondary" | "accent",
  value: Hsl,
  { adjustForeground = true } = {},
): Theme {
  let next = { ...theme, [key]: value };
  if (adjustForeground) {
    next[`${key}Foreground`] =
      key === "primary" ? primaryForeground(value) : createContrastHsl(value);
  }
  if (key === "primary") {
    next.ring = value;
    next = alignDestructiveWithPrimary(next);
  }
  return { ...next, ...buildChartTheme(next) };
}

export const hasKeysInTheme = (
  theme: Theme,
  chartKeys: ChartKeys[],
): boolean => {
  return chartKeys.every((key) => key in theme);
};

export const backfillCharts = (theme: Theme, chartKeys?: ChartKeys[]) => {
  if (chartKeys && hasKeysInTheme(theme, chartKeys)) {
    return theme;
  }
  const chart = buildChartTheme({
    secondary: theme.secondary,
    primary: theme.primary,
    accent: theme.accent,
  });

  return {
    ...theme,
    ...chart,
  };
};
