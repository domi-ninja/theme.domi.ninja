import {
  assess,
  paletteTargets,
  repairInk,
  type Target,
} from "./contrast-audit";
import {
  alignDestructiveWithPrimary,
  createThemeConfig,
  matchDestructiveHues,
  matchGeneratedHue,
  updateThemeSeed,
} from "./create-theme-config";
import { appearanceSchema, randomThemeAppearance } from "./theme-appearance";
import {
  chartKeys,
  ThemeConfigSchema,
  type Hsl,
  type Theme,
  type ThemeConfig,
} from "./theme-config";
import { z } from "zod";

const eligible = z.enum([
  "primary",
  "primaryForeground",
  "secondary",
  "secondaryForeground",
  "accent",
  "accentForeground",
  "ring",
  ...chartKeys,
]);
export type LinkableColor = z.infer<typeof eligible>;
export const studioThemeSchema = ThemeConfigSchema.extend({
  appearance: appearanceSchema.optional(),
  linkedColors: z.array(eligible).optional(),
  linkPreferences: z.record(eligible, z.boolean()).optional(),
});
export type StudioTheme = z.infer<typeof studioThemeSchema>;
type Mode = keyof ThemeConfig;
const otherMode = (mode: Mode) => (mode === "light" ? "dark" : "light");

export const canLink = (key: keyof Theme): key is LinkableColor =>
  eligible.options.some((k) => k === key);
function sameColor(a: Hsl | undefined, b: Hsl | undefined) {
  return !!a && !!b && a.h === b.h && a.s === b.s && a.l === b.l;
}
export function colorLinks(theme: StudioTheme) {
  return (theme.linkedColors ?? eligible.options).filter((key) =>
    sameColor(theme.light[key], theme.dark[key]),
  );
}

export function setColorLink(
  theme: StudioTheme,
  mode: Mode,
  key: LinkableColor,
  linked: boolean,
): StudioTheme {
  const links = new Set(colorLinks(theme));
  if (linked) links.add(key);
  else links.delete(key);
  const other = otherMode(mode);
  let palette = theme[other];
  if (linked) {
    palette = { ...palette, [key]: theme[mode][key] };
    if (key === "primary") palette = alignDestructiveWithPrimary(palette);
  }
  return {
    ...theme,
    [other]: palette,
    linkedColors: [...links],
    linkPreferences: { ...theme.linkPreferences, [key]: linked },
  };
}

export function editColor(
  theme: StudioTheme,
  mode: Mode,
  key: keyof Theme,
  value: Hsl,
): StudioTheme {
  const links = colorLinks(theme);
  const palette =
    key === "primary" || key === "secondary" || key === "accent"
      ? updateThemeSeed(theme[mode], key, value)
      : { ...theme[mode], [key]: value };
  const other = otherMode(mode);
  let opposite = theme[other];
  for (const shared of links) {
    if (!sameColor(theme[mode][shared], palette[shared]))
      opposite = { ...opposite, [shared]: palette[shared] };
  }
  if (opposite.primary !== theme[other].primary)
    opposite = alignDestructiveWithPrimary(opposite);
  return { ...theme, [mode]: palette, [other]: opposite, linkedColors: links };
}

export function generateStudioTheme(
  current: StudioTheme,
  mode: Mode,
  secondaryPinned: boolean,
  accentPinned: boolean,
  unlinkAll: boolean,
): StudioTheme {
  const other = otherMode(mode);
  const generate = (base: Theme) =>
    createThemeConfig(
      base.primary,
      secondaryPinned ? base.secondary : undefined,
      accentPinned ? base.accent : undefined,
    );
  const generated = generate(current[mode]);
  // Keep one generation unless the user has already chosen different seeds.
  if (
    !sameColor(current.light.primary, current.dark.primary) ||
    (secondaryPinned &&
      !sameColor(current.light.secondary, current.dark.secondary)) ||
    (accentPinned && !sameColor(current.light.accent, current.dark.accent))
  ) {
    generated[other] = generate(current[other])[other];
  }
  return {
    ...finishGeneration(
      generated,
      mode,
      current.linkPreferences,
      secondaryPinned,
      accentPinned,
      unlinkAll,
    ),
    appearance: current.appearance,
  };
}

export function randomStudioTheme(
  mode: Mode,
  unlinkAll: boolean,
  preferences: StudioTheme["linkPreferences"],
) {
  return {
    ...finishGeneration(
      createThemeConfig(),
      mode,
      preferences,
      false,
      false,
      unlinkAll,
    ),
    appearance: randomThemeAppearance(),
  };
}

function finishGeneration(
  generated: ThemeConfig,
  mode: Mode,
  preferences: StudioTheme["linkPreferences"],
  secondaryPinned: boolean,
  accentPinned: boolean,
  unlinkAll: boolean,
): StudioTheme {
  const other = otherMode(mode);
  // A shared automatic accent must meet the light-mode floor from either editor.
  if (
    !unlinkAll &&
    !accentPinned &&
    preferences?.accent &&
    !sameColor(generated.light.accent, generated.dark.accent)
  ) {
    generated.dark = updateThemeSeed(
      generated.dark,
      "accent",
      generated.light.accent,
    );
  }
  const defaults = colorLinks(generated);
  const linkedColors = unlinkAll
    ? []
    : eligible.options.filter((k) => preferences?.[k] ?? defaults.includes(k));
  for (const key of linkedColors) generated[other][key] = generated[mode][key];

  const matched = new Set<keyof Theme>();
  const matchCharts = chartKeys.some((k) => preferences?.[k] === false);
  for (const key of ThemeConfigSchema.shape.light.keyof().options) {
    // Primary and ring follow the chosen seed, including distinct per-mode picks.
    if (
      key === "primary" ||
      key === "ring" ||
      (key === "secondary" && secondaryPinned) ||
      (key === "accent" && accentPinned)
    )
      continue;
    if (
      !unlinkAll &&
      !(canLink(key) && preferences?.[key] === false) &&
      !(matchCharts && chartKeys.some((k) => k === key))
    )
      continue;
    matched.add(key);
    if (key === "destructive") {
      matchDestructiveHues(generated, mode);
    } else {
      [generated[mode][key], generated[other][key]] = matchGeneratedHue(
        generated[mode][key],
        generated[other][key],
      );
    }
  }
  const result = { ...generated, linkedColors, linkPreferences: preferences };
  if (!matched.size) return result;
  const audits = ([mode, other] as const).map((mode) => {
    const targets = paletteTargets(result[mode]);
    const failed = targets
      .filter(
        (t) =>
          (matched.has(t.ink) ||
            (t.surfaceToken && matched.has(t.surfaceToken))) &&
          !assess(result[mode][t.ink], t).passes,
      )
      .map((target) => ({ target }));
    return { mode, targets, failed };
  });
  return repairThemeContrast(result, audits, "all");
}

// Linked ink must satisfy both sets of surfaces. An unlinked repair only writes
// the failing mode, even if both modes happened to start with the same color.
export function repairThemeContrast(
  theme: StudioTheme,
  audits: readonly {
    mode: Mode;
    targets: Target[];
    failed: { target: Target }[];
  }[],
  pace: "step" | "all" = "step",
) {
  const links = colorLinks(theme);
  let next = theme;
  const changed = new Set<Mode>();
  for (const audit of audits) {
    if (changed.has(audit.mode)) continue;
    for (const ink of new Set(audit.failed.map((f) => f.target.ink))) {
      const linked = canLink(ink) && links.includes(ink);
      if (linked && changed.size) continue;
      const targets = (
        linked ? audits.flatMap((a) => a.targets) : audit.targets
      ).filter((t) => t.ink === ink);
      const old = next[audit.mode][ink];
      const color = repairInk(
        old,
        targets,
        ink === "destructiveForeground" ? 10 : 0,
      );
      if (color === old) continue;
      for (const mode of linked ? (["light", "dark"] as const) : [audit.mode]) {
        next = {
          ...next,
          linkedColors: links,
          [mode]: { ...next[mode], [ink]: color },
        };
        if (pace === "step") changed.add(mode);
      }
      if (pace === "step") break;
    }
  }
  return next;
}
