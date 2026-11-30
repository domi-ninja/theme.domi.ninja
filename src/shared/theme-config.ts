import { z } from "zod";

const HslSchema = z.object({
  h: z.number(),
  s: z.number(),
  l: z.number(),
});

export type Hsl = z.infer<typeof HslSchema>;

export const chartKeys = [
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
] as const;

export type ChartKeys = (typeof chartKeys)[number];

const chartSchemas = chartKeys.reduce(
  (acc, key) => {
    acc[key] = HslSchema;
    return acc;
  },
  {} as Record<ChartKeys, typeof HslSchema>,
);

export const feedbackDefaults = {
  light: {
    success: { h: 144, s: 65, l: 91 },
    successForeground: { h: 154, s: 80, l: 15 },
    warning: { h: 46, s: 98, l: 87 },
    warningForeground: { h: 30, s: 88, l: 16 },
    info: { h: 209, s: 96, l: 92 },
    infoForeground: { h: 216, s: 78, l: 21 },
  },
  dark: {
    success: { h: 154, s: 57, l: 13 },
    successForeground: { h: 144, s: 72, l: 83 },
    warning: { h: 32, s: 75, l: 14 },
    warningForeground: { h: 46, s: 98, l: 83 },
    info: { h: 218, s: 58, l: 17 },
    infoForeground: { h: 207, s: 90, l: 85 },
  },
};

export const feedbackVariables = {
  success: "success",
  successForeground: "success-foreground",
  warning: "warning",
  warningForeground: "warning-foreground",
  info: "info",
  infoForeground: "info-foreground",
} as const;

const baseTheme = z.object({
  background: HslSchema,
  foreground: HslSchema,
  card: HslSchema,
  cardForeground: HslSchema,
  popover: HslSchema,
  popoverForeground: HslSchema,
  primary: HslSchema,
  primaryForeground: HslSchema,
  secondary: HslSchema,
  secondaryForeground: HslSchema,
  muted: HslSchema,
  mutedForeground: HslSchema,
  accent: HslSchema,
  accentForeground: HslSchema,
  destructive: HslSchema,
  destructiveForeground: HslSchema,
  border: HslSchema,
  input: HslSchema,
  ring: HslSchema,
  ...chartSchemas,
});

function paletteSchema(mode: keyof typeof feedbackDefaults) {
  const defaults = feedbackDefaults[mode];
  return baseTheme.extend({
    success: HslSchema.default(defaults.success),
    successForeground: HslSchema.default(defaults.successForeground),
    warning: HslSchema.default(defaults.warning),
    warningForeground: HslSchema.default(defaults.warningForeground),
    info: HslSchema.default(defaults.info),
    infoForeground: HslSchema.default(defaults.infoForeground),
  });
}

export const ThemeConfigSchema = z.object({
  light: paletteSchema("light"),
  dark: paletteSchema("dark"),
});

export type ThemeConfig = z.infer<typeof ThemeConfigSchema>;

export type Theme = ThemeConfig["light"];

// Gallery records saved before feedback colors existed can lack any of these tokens.
export function withFeedbackDefaults(config: ThemeConfig): ThemeConfig {
  function complete(palette: Theme, mode: keyof ThemeConfig) {
    return Object.keys(feedbackVariables).every((key) =>
      Object.hasOwn(palette, key),
    )
      ? palette
      : { ...feedbackDefaults[mode], ...palette };
  }
  const light = complete(config.light, "light");
  const dark = complete(config.dark, "dark");
  return light === config.light && dark === config.dark
    ? config
    : { light, dark };
}
