import { hslToVariableValue } from "@/client/lib/hsl-to-variable-value";
import { backfillCharts } from "@/shared/create-theme-config";
import {
  chartKeys,
  feedbackVariables,
  type Hsl,
  type Theme,
} from "@/shared/theme-config";

import { clampRgb, converter, parse } from "culori";
import { fromPairs, invert, keys } from "remeda";

const variables: Record<
  Exclude<keyof Theme, keyof typeof feedbackVariables>,
  string
> = {
  background: "background",
  foreground: "foreground",
  muted: "muted",
  mutedForeground: "muted-foreground",
  popover: "popover",
  popoverForeground: "popover-foreground",
  card: "card",
  cardForeground: "card-foreground",
  border: "border",
  input: "input",
  primary: "primary",
  primaryForeground: "primary-foreground",
  secondary: "secondary",
  secondaryForeground: "secondary-foreground",
  accent: "accent",
  accentForeground: "accent-foreground",
  destructive: "destructive",
  destructiveForeground: "destructive-foreground",
  ring: "ring",
  "chart-1": "chart-1",
  "chart-2": "chart-2",
  "chart-3": "chart-3",
  "chart-4": "chart-4",
  "chart-5": "chart-5",
};

export const themeToStyles = (theme: Theme) => {
  const order = keys.strict(variables);

  const themeWithCharts = backfillCharts(theme, [...chartKeys]);

  const ordered = order.map((key) => {
    return [
      `--${variables[key]}`,
      hslToVariableValue(themeWithCharts[key]),
    ] as const;
  });

  return fromPairs.strict(ordered);
};

const toHsl = converter("hsl");
function readThemeColor(value: string): Hsl | undefined {
  if (value.startsWith("oklch(")) {
    const parsed = parse(value);
    if (!parsed) return;
    const color = toHsl(clampRgb(parsed));
    return { h: color.h ?? 0, s: color.s * 100, l: color.l * 100 };
  }
  const parts = value.replaceAll("%", "").split(/\s+/).map(Number);
  const [h, s, l] = parts;
  if (
    h !== undefined &&
    s !== undefined &&
    l !== undefined &&
    parts.length === 3 &&
    parts.every(Number.isFinite)
  )
    return { h, s, l };
}

export const cssToTheme = (styles: string) => {
  const lines = styles.split("\n");

  const invertedVariables = invert({ ...variables, ...feedbackVariables });

  const lightThemeEntries: Array<[keyof Theme, Hsl]> = [];
  const darkThemeEntries: Array<[keyof Theme, Hsl]> = [];

  let errors = 0;

  let isDark = false;

  for (const line of lines) {
    if (line.includes(".dark")) {
      isDark = true;
    }

    if (line.includes("}")) {
      isDark = false;
    }

    const trimmed = line.trim();

    if (trimmed.startsWith("--")) {
      const [variable, value] = trimmed.split(":");

      if (!variable) {
        errors++;
        continue;
      }

      const themeKey = invertedVariables[variable.replace("--", "")];

      if (!themeKey) continue;

      if (!value) {
        errors++;
        continue;
      }

      const raw = value.trim().replace(/;$/, "");
      const color = readThemeColor(raw);
      if (!color) {
        errors++;
        continue;
      }

      if (isDark) {
        darkThemeEntries.push([themeKey, color]);
        continue;
      }

      lightThemeEntries.push([themeKey, color]);
    }
  }

  return {
    light: fromPairs.strict(lightThemeEntries),
    dark: fromPairs.strict(darkThemeEntries),
    errors,
  };
};

export function feedbackAttributes(theme: Theme) {
  return Object.fromEntries(
    keys
      .strict(feedbackVariables)
      .map((key) => [
        "data-" + feedbackVariables[key],
        hslToVariableValue(theme[key]),
      ]),
  );
}
