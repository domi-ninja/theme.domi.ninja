import {
  backfillCharts,
  buttonTextColors,
  destructiveText,
} from "@/shared/create-theme-config";
import {
  chartKeys,
  feedbackVariables,
  type Hsl,
  type Theme,
} from "@/shared/theme-config";

import {
  appearanceSchema,
  defaultAppearance,
  type ThemeAppearance,
} from "./theme-appearance";
import type { StudioTheme } from "./theme-links";
import { HSL_to_XYZ_D50, XYZ_D50_to_OKLCH } from "@csstools/color-helpers";
import { clampRgb, converter, parse } from "culori";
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
    return Number(value.toFixed(6)).toString();
  };
  return `${formatValue(oklch[0])} ${formatValue(oklch[1])} ${formatValue(oklch[2])}`;
};

export const configToCss = (
  config: StudioTheme,
  format: "export" | "editor" = "export",
) => {
  const { appearance = defaultAppearance } = config;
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

  const tokens = `:root {
  --radius: ${appearance.radius};
  --studio-primary-outline: ${Number(appearance.primaryOutline)};
  --studio-secondary-outline: ${Number(appearance.secondaryOutline)};
  --studio-border-width: ${appearance.borderWidth};
  --studio-card-shadow: ${appearance.shadow};
${light}
}

.dark {
${dark}
}`;
  if (format === "editor") return tokens;

  const rules = [
    ".text-destructive { color: var(--destructive-text, var(--destructive)); }",
    '[data-slot="button"][data-variant="destructive"] { color: var(--destructive-foreground); }',
  ];
  if (appearance.borderWidth === "0px")
    rules.push(
      ":is(.border, .border-x, .border-y, .border-t, .border-r, .border-b, .border-l, table tr, table tfoot) { border-width: 0; }",
    );
  else if (appearance.borderWidth !== "1px")
    rules.push(`.border { border-width: ${appearance.borderWidth}; }`);
  const setBorder = (selector: string, color: string) => {
    rules.push(
      `${selector} { border: ${appearance.borderWidth} solid ${color}; }`,
    );
  };
  const tintedOutline = (fill: string, ink: string) =>
    `color-mix(in oklab, var(--${fill}) 72%, ${ink})`;
  if (appearance.primaryOutline)
    setBorder(
      ':is(button, a, [data-slot="button"]).bg-primary',
      tintedOutline("primary", "var(--primary-foreground)"),
    );
  if (appearance.secondaryOutline) {
    setBorder(
      ':is(button, a, [data-slot="button"])[data-variant="outline"], :where(:is(button, a, [data-slot="button"]).border.bg-background.hover\\:bg-accent.hover\\:text-accent-foreground), .preview-outline-button',
      "var(--input)",
    );
    for (const variant of [
      "secondary",
      "success",
      "warning",
      "info",
      "destructive",
    ]) {
      const selectors = [
        `.bg-${variant}.text-${variant}-foreground`,
        `:is([data-slot="button"], [data-slot="badge"], [data-slot="alert"], [data-slot="toast"])[data-variant="${variant}"]`,
      ];
      if (variant === "secondary")
        selectors.push(':is(button, a, [data-slot="button"]).bg-secondary');
      setBorder(
        selectors.join(", "),
        tintedOutline(variant, `var(--${variant}-foreground)`),
      );
    }
    setBorder(
      '[role="alert"].text-destructive:not(.bg-destructive)',
      tintedOutline("card", "currentColor"),
    );
  }
  for (const variant of [
    "primary",
    "secondary",
    "destructive",
    "success",
    "warning",
    "info",
  ]) {
    const dataVariant = variant === "primary" ? "default" : variant;
    const buttonSelector = `:is(.preview-${variant}-button, [data-slot="button"][data-variant="${dataVariant}"]):not(:disabled)`;
    rules.push(
      `${buttonSelector}:hover { background-color: color-mix(in oklab, var(--${variant}) 82%, currentColor); }`,
      `${buttonSelector}:active { background-color: color-mix(in oklab, var(--${variant}) 70%, currentColor); }`,
    );
  }
  rules.push(
    `:is(.preview-outline-button, [data-slot="button"][data-variant="outline"]):not(:disabled):hover { background-color: color-mix(in oklab, var(--accent) 90%, var(--accent-foreground)); color: var(--accent-foreground); border-color: color-mix(in oklab, var(--accent) 68%, var(--accent-foreground)); }`,
    `:is(.preview-outline-button, [data-slot="button"][data-variant="outline"]):not(:disabled):active { background-color: color-mix(in oklab, var(--accent) 76%, var(--accent-foreground)); color: var(--accent-foreground); }`,
    `:is(.preview-ghost-button, [data-slot="button"][data-variant="ghost"]):not(:disabled):hover { background-color: color-mix(in oklab, var(--accent) 90%, var(--accent-foreground)); color: var(--accent-foreground); }`,
    `:is(.preview-ghost-button, [data-slot="button"][data-variant="ghost"]):not(:disabled):active { background-color: color-mix(in oklab, var(--accent) 76%, var(--accent-foreground)); color: var(--accent-foreground); }`,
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
  --color-destructive-foreground: var(--destructive-foreground);
${feedbackUtilities}
}

${tokens}

:root { --destructive-text: oklch(${hslToOklch(destructiveText(lightTheme))}); }
.dark { --destructive-text: oklch(${hslToOklch(destructiveText(darkTheme))}); }
${rules.join("\n")}`;
};

export function demoThemeToCss(config: StudioTheme) {
  const block = (selector: string, theme: Theme) => {
    const { filled, link } = buttonTextColors(theme);
    const buttonInk =
      filled === "primaryForeground" ? "var(--primary-foreground)" : filled;
    const linkInk = {
      primary: "var(--primary)",
      primaryForeground: "var(--primary-foreground)",
      foreground: "var(--foreground)",
      black: "black",
      white: "white",
    }[link];
    return `${selector} { --button-ink: ${buttonInk}; --link-ink: ${linkInk}; }`;
  };
  const demo = [
    block(":root", config.light),
    block(".dark", config.dark),
    ".preview-primary-button.bg-primary { border-color: color-mix(in oklab, var(--primary) 72%, var(--button-ink)); }",
  ];
  return configToCss(config) + "\n" + demo.join("\n") + "\n";
}

const paletteTokens = new Map(
  keys.strict(variables).map((key) => ["--" + variables[key], key] as const),
);
const toHsl = converter("hsl");

function readColor(value: string): Hsl | undefined {
  const parsed = parse(value) ?? parse("hsl(" + value + ")");
  if (!parsed || (parsed.alpha ?? 1) !== 1) return;
  const { h = 0, s, l } = toHsl(clampRgb(parsed));
  if ([h, s, l].every(Number.isFinite)) return { h, s: s * 100, l: l * 100 };
}

const appearanceTokens = {
  "--radius": "radius",
  "--studio-primary-outline": "primaryOutline",
  "--studio-secondary-outline": "secondaryOutline",
  "--studio-border-width": "borderWidth",
  "--studio-card-shadow": "shadow",
} as const;

function parseAppearance(
  values: Partial<Record<keyof ThemeAppearance, string>>,
) {
  const { radius } = appearanceSchema.shape;
  const parseOutline = (value: string | undefined) => {
    if (value === "0") return false;
    if (value === "1") return true;
    return value;
  };
  const size = values.radius;
  const radiusValue =
    radius.options.find(
      (option) =>
        option === size ||
        (option === "0px" && size === "0") ||
        (option.endsWith("rem") && parseFloat(option) * 16 + "px" === size),
    ) ?? size;
  return appearanceSchema.partial().safeParse({
    radius: radiusValue,
    primaryOutline: parseOutline(values.primaryOutline),
    secondaryOutline: parseOutline(values.secondaryOutline),
    borderWidth: values.borderWidth === "0" ? "0px" : values.borderWidth,
    shadow: values.shadow,
  });
}

function hasBalancedBlocks(css: string) {
  const tokens = css.matchAll(
    /\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[{}]/g,
  );
  let depth = 0;
  for (const [token] of tokens) {
    if (token === "{") depth++;
    if (token === "}" && --depth < 0) return false;
  }
  return depth === 0;
}

// Read the theme variables from ordinary shadcn CSS or the studio's export.
// Other CSS rules are never applied to the preview.
export function cssToTheme(css: string) {
  const declarations = {
    light: new Map<string, { value: string; important: boolean }>(),
    dark: new Map<string, { value: string; important: boolean }>(),
  };
  const priority = /!\s*important\s*$/i;
  const blocks = css
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .matchAll(/(?:^|(?<=[{};]))([^{};]+)\{([^{}]*)\}/g);
  for (const [, selector, body] of blocks) {
    const scope = selector?.trim();
    if (scope !== ":root" && scope !== ".dark") continue;
    const values = declarations[scope === ".dark" ? "dark" : "light"];
    for (const declaration of body?.split(";") ?? []) {
      const colon = declaration.indexOf(":");
      const property = (
        colon === -1 ? declaration : declaration.slice(0, colon)
      ).trim();
      if (!property.startsWith("--")) continue;
      const rawValue = colon === -1 ? "" : declaration.slice(colon + 1);
      const important = priority.test(rawValue);
      if (important || !values.get(property)?.important) {
        values.set(property, {
          value: rawValue.replace(priority, "").trim(),
          important,
        });
      }
    }
  }

  const palettes: { light: Partial<Theme>; dark: Partial<Theme> } = {
    light: {},
    dark: {},
  };
  const style: Partial<Record<keyof ThemeAppearance, string>> = {};
  const errors = new Set<string>();
  for (const mode of ["light", "dark"] as const) {
    for (const [property, { value }] of declarations[mode]) {
      const key = paletteTokens.get(property);
      if (key) {
        const color = readColor(value);
        if (color) palettes[mode][key] = color;
        else errors.add(property);
      } else if (
        mode === "light" &&
        Object.hasOwn(appearanceTokens, property)
      ) {
        const styleKey =
          appearanceTokens[property as keyof typeof appearanceTokens];
        style[styleKey] = value;
      }
    }
  }
  const appearance = parseAppearance(style);
  if (!appearance.success) {
    for (const [token, key] of Object.entries(appearanceTokens)) {
      if (appearance.error.issues.some((issue) => issue.path[0] === key))
        errors.add(token);
    }
  }
  // Absent variables should keep their current values when applying a partial theme.
  return {
    ...palettes,
    appearance: appearance.success
      ? (Object.fromEntries(
          Object.entries(appearance.data).filter(
            ([, value]) => value !== undefined,
          ),
        ) as Partial<ThemeAppearance>)
      : {},
    errors: [...errors],
    balanced: hasBalancedBlocks(css),
    found: Boolean(
      Object.keys(palettes.light).length ||
      Object.keys(palettes.dark).length ||
      Object.keys(style).length,
    ),
  };
}

export function themeExportFilename(themeName?: string, now = new Date()) {
  const slug = themeName
    ?.toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp =
    `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())}_` +
    `${pad(now.getUTCHours())}-${pad(now.getUTCMinutes())}-${pad(now.getUTCSeconds())}`;
  const parts = ["theme", ...(slug ? [slug] : []), stamp];
  return `${parts.join("-")}.css`;
}
