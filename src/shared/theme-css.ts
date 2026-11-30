import { backfillCharts, destructiveLabel } from "@/shared/create-theme-config";
import {
  chartKeys,
  feedbackVariables,
  type Hsl,
  type Theme,
  type ThemeConfig,
} from "@/shared/theme-config";

import { defaultAppearance, type ThemeAppearance } from "./theme-appearance";
import { HSL_to_XYZ_D50, XYZ_D50_to_OKLCH } from "@csstools/color-helpers";
import { keys } from "remeda";

const variables: Record<keyof Theme, string> = {
  ...feedbackVariables,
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

const hslToOklch = (hsl: Hsl): string => {
  const xyz = HSL_to_XYZ_D50([hsl.h, hsl.s, hsl.l]);
  const oklch = XYZ_D50_to_OKLCH(xyz);
  const formatValue = (value: number): string => {
    return Number(value.toFixed(3)).toString();
  };
  return `${formatValue(oklch[0])} ${formatValue(oklch[1])} ${formatValue(oklch[2])}`;
};

export const configToCss = (
  config: ThemeConfig,
  appearance: ThemeAppearance = defaultAppearance,
) => {
  const order = keys.strict(variables);
  const lightTheme = backfillCharts(config.light, [...chartKeys]);
  const darkTheme = backfillCharts(config.dark, [...chartKeys]);

  const light = order
    .map((key) => {
      const hsl = lightTheme[key];
      const oklchValue = hslToOklch(hsl);
      return `  --${variables[key]}: oklch(${oklchValue});`;
    })
    .join("\n");

  const dark = order
    .map((key) => {
      const hsl = darkTheme[key];
      const oklchValue = hslToOklch(hsl);
      return `  --${variables[key]}: oklch(${oklchValue});`;
    })
    .join("\n");

  const onFill = (theme: Theme) => {
    const ink = destructiveLabel(theme);
    return ink === "foreground" ? "var(--destructive-foreground)" : ink;
  };
  const rules = [
    ".text-destructive { color: var(--destructive-foreground); }",
    ".bg-destructive.text-destructive-foreground { color: var(--destructive-on-fill); }",
  ];
  if (appearance.borderWidth === "0px")
    rules.push(
      ":is(.border, .border-x, .border-y, .border-t, .border-r, .border-b, .border-l, table tr, table tfoot) { border-width: 0; }",
    );
  else if (appearance.borderWidth !== "1px")
    rules.push(`.border { border-width: ${appearance.borderWidth}; }`);
  const outlined = [];
  if (appearance.primaryOutline)
    outlined.push(':is(button, a, [data-slot="button"]).bg-primary');
  if (appearance.secondaryOutline)
    outlined.push(
      ':is(button, a, [data-slot="button"]).bg-secondary',
      ':is(button, a, [data-slot="button"])[data-variant="outline"]',
      ':is(button, a, [data-slot="button"]).border.bg-background.hover\\:bg-accent.hover\\:text-accent-foreground',
      ".preview-outline-button",
      ...["secondary", "success", "warning", "info", "destructive"].map(
        (variant) => `.bg-${variant}.text-${variant}-foreground`,
      ),
      '[role="alert"]:is(.text-destructive, .text-destructive-foreground)',
      ':is([data-slot="button"], [data-slot="badge"], [data-slot="alert"], [data-slot="toast"]):is([data-variant="secondary"], [data-variant="success"], [data-variant="warning"], [data-variant="info"], [data-variant="destructive"])',
    );
  if (outlined.length)
    rules.push(
      `${outlined.join(",\n")} { border: ${appearance.borderWidth} solid var(--foreground); }`,
    );
  if (appearance.shadow === "soft") {
    const cards = ':is([data-slot="card"], .bg-card.rounded-lg)';
    rules.push(
      `${cards} { box-shadow: 0 2px 5px -1px rgb(0 0 0 / 20%), 0 1px 2px rgb(0 0 0 / 12%); }`,
      `.dark ${cards} { box-shadow: 0 2px 7px rgb(0 0 0 / 42%), 0 0 5px rgb(255 255 255 / 14%); }`,
    );
  } else
    rules.push(
      `:is([data-slot="card"], .bg-card.rounded-lg) { box-shadow: ${appearance.shadow === "none" ? "none" : "0 4px 12px rgb(0 0 0 / 0.18)"}; }`,
    );
  const feedbackUtilities = Object.values(feedbackVariables)
    .map((name) => `  --color-${name}: var(--${name});`)
    .join("\n");
  return `@theme inline {
${feedbackUtilities}
}

:root {
  --radius: ${appearance.radius};
${light}
  --destructive-on-fill: ${onFill(lightTheme)};
}

.dark {
${dark}
  --destructive-on-fill: ${onFill(darkTheme)};
}
${rules.join("\n")}`;
};
