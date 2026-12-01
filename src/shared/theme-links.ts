import {
  assess,
  paletteTargets,
  repairFill,
  repairInk,
  type Ink,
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
const modeSchema = z.enum(["light", "dark"]);
const diagnosticCheck = z.object({
  mode: modeSchema,
  surface: ThemeConfigSchema.shape.light.shape.primary,
  current: ThemeConfigSchema.shape.light.shape.primary,
  attempted: ThemeConfigSchema.shape.light.shape.primary,
  opacity: z.number().optional(),
  source: z.string(),
  minLc: z.number(),
  currentLc: z.number(),
  attemptedLc: z.number(),
});
const contrastUnlink = z.object({
  ink: z.enum(["primaryForeground", "secondaryForeground", "accentForeground"]),
  reason: z.literal("unlinked"),
  checks: z.array(diagnosticCheck),
});
export const studioThemeSchema = ThemeConfigSchema.extend({
  appearance: appearanceSchema.optional(),
  linkedColors: z.array(eligible).optional(),
  linkPreferences: z.record(eligible, z.boolean()).optional(),
  contrastUnlinks: z.array(contrastUnlink).optional(),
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
    contrastUnlinks: theme.contrastUnlinks?.filter((item) => item.ink !== key),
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
      true,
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
      false,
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
  primaryPinned: boolean,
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
    if (key === "destructive") {
      matchDestructiveHues(generated, mode);
    } else {
      [generated[mode][key], generated[other][key]] = matchGeneratedHue(
        generated[mode][key],
        generated[other][key],
      );
    }
  }
  for (const [fill, pinned] of [
    ["primary", primaryPinned],
    ["secondary", secondaryPinned],
    ["accent", accentPinned],
  ] as const) {
    if (pinned) continue;
    for (const palette of [generated[mode], generated[other]]) {
      const before = palette[fill];
      const after = repairFill(before);
      if (after === before) continue;
      palette[fill] = after;
      if (fill === "primary") {
        if (sameColor(palette.ring, before)) palette.ring = after;
        palette.destructive = alignDestructiveWithPrimary(palette).destructive;
      }
    }
  }
  const result = { ...generated, linkedColors, linkPreferences: preferences };
  return repairThemeContrast(
    result,
    ([mode, other] as const).map((mode) => ({
      mode,
      targets: paletteTargets(result[mode]),
    })),
  ).theme;
}

type Check = z.infer<typeof diagnosticCheck>;
export type ContrastDiagnostic = {
  ink: Ink;
  reason: "unlinked" | "linked-conflict" | "surface-conflict";
  checks: Check[];
};

type ModeTargets = { mode: Mode; targets: Target[] };

function uniqueSurfaces(targets: Target[]) {
  const unique = new Map<string, Target>();
  for (const target of targets) {
    const {
      surface: { h, s, l },
      minLc,
      opacity,
      rendered,
    } = target;
    const key = JSON.stringify([h, s, l, minLc, opacity, rendered]);
    if (!unique.has(key)) unique.set(key, target);
  }
  return [...unique.values()];
}

function describeAttempt(
  theme: StudioTheme,
  ink: Ink,
  groups: ModeTargets[],
  attempted: Hsl,
): Check[] {
  return groups.flatMap(({ mode, targets }) =>
    targets.map((target) => ({
      mode,
      surface: target.surface,
      current: theme[mode][ink],
      attempted,
      opacity: target.opacity,
      source: target.surfaceToken ?? target.sample ?? "preview",
      minLc: target.minLc,
      currentLc: assess(theme[mode][ink], target).lc,
      attemptedLc: assess(attempted, target).lc,
    })),
  );
}

// An acceptable repair must pass every use of its ink, including uses that
// already passed. Split a linked ink only when both modes can pass separately.
export function repairThemeContrast(
  theme: StudioTheme,
  audits: readonly ModeTargets[],
) {
  let next = theme;
  const diagnostics: ContrastDiagnostic[] = [];
  const links = new Set(colorLinks(theme));
  const inks = new Set(
    audits.flatMap(({ targets }) => targets.map(({ ink }) => ink)),
  );

  function apply(mode: Mode, ink: Ink, color: Hsl) {
    if (sameColor(next[mode][ink], color)) return;
    next = { ...next, [mode]: { ...next[mode], [ink]: color } };
  }

  for (const ink of inks) {
    const groups = audits.map(({ mode, targets }) => ({
      mode,
      targets: uniqueSurfaces(targets.filter((target) => target.ink === ink)),
    }));
    if (
      groups.every(({ mode, targets }) =>
        targets.every((target) => assess(theme[mode][ink], target).passes),
      )
    )
      continue;

    const floor = ink === "destructiveForeground" ? 10 : 0;
    const passes = (color: Hsl, targets: Target[]) =>
      targets.every((target) => assess(color, target).passes);

    if (canLink(ink) && links.has(ink)) {
      if (groups.length !== 2 || groups.some(({ targets }) => !targets.length))
        continue;
      const allTargets = uniqueSurfaces(
        groups.flatMap(({ targets }) => targets),
      );
      const common = repairInk(theme.light[ink], allTargets, floor);
      if (passes(common, allTargets)) {
        apply("light", ink, common);
        apply("dark", ink, common);
        continue;
      }

      const separate = groups.map(({ mode, targets }) => ({
        mode,
        fits: repairInk(theme[mode][ink], targets, floor),
        targets,
      }));
      const checks = describeAttempt(theme, ink, groups, common);
      if (separate.every(({ fits, targets }) => passes(fits, targets))) {
        links.delete(ink);
        for (const { mode, fits } of separate) apply(mode, ink, fits);
        // Keep the most restrictive surface per mode in the theme history.
        const diagnostic = {
          ink,
          reason: "unlinked" as const,
          checks: separate.flatMap(({ mode }) =>
            checks
              .filter((check) => check.mode === mode)
              .sort((a, b) => a.attemptedLc / a.minLc - b.attemptedLc / b.minLc)
              .slice(0, 1),
          ),
        };
        diagnostics.push(diagnostic);
        next = {
          ...next,
          linkedColors: [...links],
          contrastUnlinks: [
            ...(next.contrastUnlinks ?? []).filter((item) => item.ink !== ink),
            diagnostic,
          ],
        };
      } else {
        diagnostics.push({ ink, reason: "linked-conflict", checks });
      }
      continue;
    }

    for (const group of groups) {
      const { mode, targets } = group;
      const current = theme[mode][ink];
      if (passes(current, targets)) continue;
      const color = repairInk(current, targets, floor);
      if (passes(color, targets)) apply(mode, ink, color);
      else
        diagnostics.push({
          ink,
          reason: "surface-conflict",
          checks: describeAttempt(theme, ink, [group], color),
        });
    }
  }

  return { theme: next, diagnostics };
}
