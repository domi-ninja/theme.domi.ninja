import {
  APCA_ENHANCED_MIN,
  assess,
  contrastLc,
  paletteTargets,
  repairFill,
  repairInk,
  type Ink,
  type Target,
} from "./contrast-audit";
import {
  alignDestructiveWithPrimary,
  createContrastHsl,
  createRingColor,
  createThemeConfig,
  generatedDestructiveForeground,
  matchDestructiveHues,
  matchGeneratedHue,
  primaryForeground,
  separateSecondary,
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

const eligible = ThemeConfigSchema.shape.light.keyof();
export type LinkableColor = z.infer<typeof eligible>;
export const colorPairs = [
  ["background", "foreground"],
  ["card", "cardForeground"],
  ["popover", "popoverForeground"],
  ["primary", "primaryForeground"],
  ["secondary", "secondaryForeground"],
  ["muted", "mutedForeground"],
  ["accent", "accentForeground"],
  ["success", "successForeground"],
  ["warning", "warningForeground"],
  ["info", "infoForeground"],
  ["destructive", "destructiveForeground"],
] as const satisfies readonly (readonly [LinkableColor, LinkableColor])[];

export const crossLinkedPairs = [
  ["background", "foreground"],
  ["card", "cardForeground"],
  ["popover", "popoverForeground"],
] as const satisfies readonly (readonly [LinkableColor, LinkableColor])[];

const pairByKey = new Map<LinkableColor, readonly LinkableColor[]>(
  colorPairs.flatMap((pair) => [
    [pair[0], pair] as const,
    [pair[1], pair] as const,
  ]),
);

const counterpartByKey = new Map<LinkableColor, LinkableColor>(
  crossLinkedPairs.flatMap(([surface, foreground]) => [
    [surface, foreground] as const,
    [foreground, surface] as const,
  ]),
);

export function linkedGroup(key: LinkableColor): readonly LinkableColor[] {
  return pairByKey.get(key) ?? [key];
}

export function linkedCounterpart(key: LinkableColor): LinkableColor {
  return counterpartByKey.get(key) ?? key;
}

export function isCrossLinked(key: LinkableColor): boolean {
  return counterpartByKey.has(key);
}

export const usualLinkedColors: readonly LinkableColor[] = [
  "primary",
  "primaryForeground",
  "ring",
  ...chartKeys,
];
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
  ink: z.enum([
    "foreground",
    "cardForeground",
    "popoverForeground",
    "primaryForeground",
    "secondaryForeground",
    "mutedForeground",
    "accentForeground",
    "successForeground",
    "warningForeground",
    "infoForeground",
    "destructiveForeground",
  ]),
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
export function colorLinks(theme: StudioTheme): LinkableColor[] {
  const candidates = new Set(theme.linkedColors ?? usualLinkedColors);
  return eligible.options.filter((key) =>
    linkedGroup(key).every(
      (member) =>
        candidates.has(member) &&
        sameColor(theme.light[member], theme.dark[linkedCounterpart(member)]),
    ),
  );
}

export function setColorLink(
  theme: StudioTheme,
  mode: Mode,
  key: LinkableColor,
  linked: boolean,
): StudioTheme {
  const group = linkedGroup(key);
  const links = new Set(colorLinks(theme));
  for (const member of group) {
    if (linked) links.add(member);
    else links.delete(member);
  }
  const other = otherMode(mode);
  let palette = theme[other];
  if (linked) {
    const updates: Partial<Theme> = {};
    for (const member of group) {
      updates[linkedCounterpart(member)] = theme[mode][member];
    }
    palette = { ...palette, ...updates };
    if (group.includes("primary") && !links.has("destructive")) {
      palette = alignDestructiveWithPrimary(palette);
    }
  }
  const linkPreferences = { ...theme.linkPreferences };
  for (const member of group) linkPreferences[member] = linked;
  return {
    ...theme,
    [other]: palette,
    linkedColors: [...links],
    contrastUnlinks: theme.contrastUnlinks?.filter(
      (item) => !group.includes(item.ink),
    ),
    linkPreferences,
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
      ? updateThemeSeed(theme[mode], key, value, { adjustForeground: false })
      : { ...theme[mode], [key]: value };
  const other = otherMode(mode);
  let opposite = theme[other];
  for (const shared of links) {
    if (!sameColor(theme[mode][shared], palette[shared]))
      opposite = { ...opposite, [linkedCounterpart(shared)]: palette[shared] };
  }
  if (
    opposite.primary !== theme[other].primary &&
    !links.includes("destructive")
  )
    opposite = alignDestructiveWithPrimary(opposite);
  return { ...theme, [mode]: palette, [other]: opposite, linkedColors: links };
}

export function applyGenerateUnlinkedToggle(
  theme: StudioTheme,
  mode: Mode,
  unlinkAll: boolean,
): StudioTheme {
  if (unlinkAll) {
    return {
      ...theme,
      linkedColors: [],
      linkPreferences: undefined,
      contrastUnlinks: undefined,
    };
  }
  const other = otherMode(mode);
  let opposite = { ...theme[other] };
  for (const key of usualLinkedColors) {
    opposite[key] = theme[mode][key];
  }
  if (!sameColor(opposite.primary, theme[other].primary)) {
    opposite = alignDestructiveWithPrimary(opposite);
  }
  return {
    ...theme,
    [other]: opposite,
    linkedColors: [...usualLinkedColors],
    linkPreferences: undefined,
    contrastUnlinks: undefined,
  };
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
  const previousLinks = colorLinks(current);
  const baselineLinks =
    previousLinks.length > 0
      ? previousLinks
      : usualLinkedColors.filter((key) =>
          sameColor(current.light[key], current.dark[key]),
        );
  return {
    ...finishGeneration(
      generated,
      mode,
      current.linkPreferences,
      secondaryPinned,
      accentPinned,
      unlinkAll,
      true,
      baselineLinks,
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
  baselineLinks?: readonly LinkableColor[],
): StudioTheme {
  const other = otherMode(mode);
  // A shared automatic accent must meet the light-mode floor from either editor.
  if (
    !unlinkAll &&
    !accentPinned &&
    (preferences?.accent || baselineLinks?.includes("accent")) &&
    !sameColor(generated.light.accent, generated.dark.accent)
  ) {
    generated.dark = updateThemeSeed(
      generated.dark,
      "accent",
      generated.light.accent,
    );
  }
  const pinnedDistinct = new Set<LinkableColor>();
  if (
    primaryPinned &&
    !sameColor(generated.light.primary, generated.dark.primary)
  ) {
    for (const member of linkedGroup("primary")) pinnedDistinct.add(member);
  }
  if (
    secondaryPinned &&
    !sameColor(generated.light.secondary, generated.dark.secondary)
  ) {
    for (const member of linkedGroup("secondary")) pinnedDistinct.add(member);
  }
  if (
    accentPinned &&
    !sameColor(generated.light.accent, generated.dark.accent)
  ) {
    for (const member of linkedGroup("accent")) pinnedDistinct.add(member);
  }
  const defaults = baselineLinks ?? colorLinks(generated);
  const linkedColors = unlinkAll
    ? []
    : eligible.options.filter((k) => {
        if (pinnedDistinct.has(k)) return false;
        const group = linkedGroup(k);
        const pref = group
          .map((member) => preferences?.[member])
          .find((value) => value !== undefined);
        return pref ?? group.every((member) => defaults.includes(member));
      });
  for (const key of linkedColors) {
    generated[other][linkedCounterpart(key)] = generated[mode][key];
  }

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
      !(preferences?.[key] === false) &&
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
  for (const [fill, fg, pinned] of [
    ["primary", "primaryForeground", primaryPinned],
    ["secondary", "secondaryForeground", secondaryPinned],
    ["accent", "accentForeground", accentPinned],
  ] as const) {
    if (pinned) continue;
    for (const palette of [generated[mode], generated[other]]) {
      const before = palette[fill];
      const after = repairFill(before);
      if (after !== before) {
        palette[fill] = after;
        if (fill === "primary") {
          const isDark = palette === generated.dark;
          const prevDefaultRing = createRingColor(
            before,
            palette.background,
            palette.card,
            isDark,
          );
          if (
            sameColor(palette.ring, before) ||
            sameColor(palette.ring, prevDefaultRing)
          ) {
            palette.ring = createRingColor(
              after,
              palette.background,
              palette.card,
              isDark,
            );
          }
          palette.destructive =
            alignDestructiveWithPrimary(palette).destructive;
        }
      }
      if (contrastLc(palette[fg], palette[fill]) < APCA_ENHANCED_MIN) {
        palette[fg] =
          fill === "primary"
            ? primaryForeground(palette[fill])
            : createContrastHsl(palette[fill]);
      }
    }
    if (linkedColors.includes(fg)) {
      generated[other][fg] = generated[mode][fg];
    }
  }
  if (!secondaryPinned) {
    const secondaryLinked = linkedColors.includes("secondary");
    const keepMatchedHue = unlinkAll || preferences?.secondary === false;
    if (secondaryLinked) {
      const separated = separateSecondary(
        [generated.light.primary, generated.dark.primary],
        generated[mode].secondary,
        mode === "dark",
        false,
      );
      generated.light.secondary = separated;
      generated.dark.secondary = separated;
      const fg = createContrastHsl(separated);
      generated.light.secondaryForeground = fg;
      generated.dark.secondaryForeground = fg;
    } else {
      for (const m of [mode, other] as const) {
        const separated = separateSecondary(
          generated[m].primary,
          generated[m].secondary,
          m === "dark",
          keepMatchedHue,
        );
        generated[m].secondary = separated;
        generated[m].secondaryForeground = createContrastHsl(separated);
      }
      if (keepMatchedHue) {
        [generated[mode].secondary, generated[other].secondary] =
          matchGeneratedHue(
            generated[mode].secondary,
            generated[other].secondary,
          );
        [
          generated[mode].secondaryForeground,
          generated[other].secondaryForeground,
        ] = matchGeneratedHue(
          generated[mode].secondaryForeground,
          generated[other].secondaryForeground,
        );
      }
    }
  }
  for (const palette of [generated.light, generated.dark]) {
    palette.destructiveForeground = generatedDestructiveForeground(
      palette.destructive,
    );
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

    if (canLink(ink) && links.has(ink) && !isCrossLinked(ink)) {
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
        for (const member of linkedGroup(ink)) links.delete(member);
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
      if (passes(color, targets)) {
        if (canLink(ink) && links.has(ink) && isCrossLinked(ink)) {
          for (const member of linkedGroup(ink)) links.delete(member);
          next = { ...next, linkedColors: [...links] };
        }
        apply(mode, ink, color);
      } else
        diagnostics.push({
          ink,
          reason: "surface-conflict",
          checks: describeAttempt(theme, ink, [group], color),
        });
    }
  }

  return { theme: next, diagnostics };
}

const inkToSurface: Record<Ink, keyof Theme> = {
  foreground: "background",
  cardForeground: "card",
  popoverForeground: "popover",
  primaryForeground: "primary",
  secondaryForeground: "secondary",
  accentForeground: "accent",
  destructiveForeground: "destructive",
  successForeground: "success",
  warningForeground: "warning",
  infoForeground: "info",
  mutedForeground: "muted",
};

const fillKeys = new Set<keyof Theme>(["primary", "secondary", "accent"]);

// Reroll only the color tokens responsible for remaining contrast failures,
// repairing fills out of the mid-tone dead zone and updating paired inks.
export function rerollAffectedColors(
  theme: StudioTheme,
  audits: readonly ModeTargets[],
  random = Math.random,
) {
  const failing = audits.flatMap(({ mode, targets }) =>
    targets
      .filter((target) => !assess(theme[mode][target.ink], target).passes)
      .map((target) => ({ mode, target })),
  );
  if (!failing.length) return { theme, rerolled: [] as string[] };

  const repaired = repairThemeContrast(theme, audits);
  const stillFailing = audits.flatMap(({ mode, targets }) =>
    targets
      .filter(
        (target) => !assess(repaired.theme[mode][target.ink], target).passes,
      )
      .map((target) => ({ mode, target })),
  );
  if (!stillFailing.length && repaired.theme !== theme) {
    const changed = new Set<string>();
    for (const { mode, target } of failing) {
      if (!sameColor(theme[mode][target.ink], repaired.theme[mode][target.ink]))
        changed.add(`${mode}.${target.ink}`);
    }
    return { theme: repaired.theme, rerolled: [...changed] };
  }

  let next: StudioTheme = {
    ...repaired.theme,
    light: { ...repaired.theme.light },
    dark: { ...repaired.theme.dark },
  };
  const links = new Set(colorLinks(next));
  const fresh = createThemeConfig(undefined, undefined, undefined, random);
  const rerolled = new Set<string>();

  for (const { mode, target } of stillFailing) {
    const surfaceKey = target.surfaceToken ?? inkToSurface[target.ink];
    const other = otherMode(mode);
    let replacement = fresh[mode][surfaceKey];
    if (fillKeys.has(surfaceKey)) {
      replacement = repairFill(replacement);
    }
    const prevPrimary = next[mode].primary;
    const prevOtherPrimary = next[other].primary;
    next[mode] = { ...next[mode], [surfaceKey]: replacement };
    rerolled.add(`${mode}.${surfaceKey}`);
    if (surfaceKey === "primary") {
      next[mode].primaryForeground = primaryForeground(replacement);
      const prevDefaultRing = createRingColor(
        prevPrimary,
        next[mode].background,
        next[mode].card,
        mode === "dark",
      );
      if (
        sameColor(next[mode].ring, prevPrimary) ||
        sameColor(next[mode].ring, prevDefaultRing)
      ) {
        next[mode].ring = createRingColor(
          replacement,
          next[mode].background,
          next[mode].card,
          mode === "dark",
        );
      }
      next[mode] = alignDestructiveWithPrimary(next[mode]);
      next[mode].destructiveForeground = generatedDestructiveForeground(
        next[mode].destructive,
      );
      rerolled.add(`${mode}.primaryForeground`);
    } else if (surfaceKey === "secondary" || surfaceKey === "accent") {
      const fgKey = `${surfaceKey}Foreground` as const;
      next[mode][fgKey] = createContrastHsl(replacement);
      rerolled.add(`${mode}.${fgKey}`);
    } else {
      next[mode][target.ink] = fresh[mode][target.ink];
      rerolled.add(`${mode}.${target.ink}`);
    }
    if (canLink(surfaceKey) && links.has(surfaceKey)) {
      next[other] = {
        ...next[other],
        [linkedCounterpart(surfaceKey)]: replacement,
      };
      if (
        isCrossLinked(surfaceKey) &&
        canLink(target.ink) &&
        links.has(target.ink) &&
        linkedGroup(surfaceKey).includes(target.ink)
      ) {
        next[other] = {
          ...next[other],
          [linkedCounterpart(target.ink)]: next[mode][target.ink],
        };
      }
      if (surfaceKey === "primary") {
        const prevOtherDefaultRing = createRingColor(
          prevOtherPrimary,
          next[other].background,
          next[other].card,
          other === "dark",
        );
        if (
          sameColor(next[other].ring, prevOtherPrimary) ||
          sameColor(next[other].ring, prevOtherDefaultRing)
        ) {
          next[other].ring = createRingColor(
            replacement,
            next[other].background,
            next[other].card,
            other === "dark",
          );
        }
        next[other] = alignDestructiveWithPrimary(next[other]);
        next[other].destructiveForeground = generatedDestructiveForeground(
          next[other].destructive,
        );
      }
    }
  }

  next = { ...next, linkedColors: colorLinks(next) };
  const final = repairThemeContrast(
    next,
    (["light", "dark"] as const).map((mode) => ({
      mode,
      targets: paletteTargets(next[mode]),
    })),
  ).theme;
  return { theme: final, rerolled: [...rerolled] };
}
