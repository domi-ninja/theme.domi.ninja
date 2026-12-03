import assert from "node:assert/strict";
import test from "node:test";

import {
  APCA_ENHANCED_MIN,
  APCA_LARGE_TEXT_MIN,
  APCA_TEXT_MIN,
  assess,
  contrastLc,
  paletteTargets,
} from "../src/shared/contrast-audit.ts";
import {
  createRingColor,
  createThemeConfig,
  updateThemeSeed,
} from "../src/shared/create-theme-config.ts";
import {
  applyGenerateUnlinkedToggle,
  canLink,
  colorLinks,
  editColor,
  generateStudioTheme,
  randomStudioTheme,
  repairThemeContrast,
  rerollAffectedColors,
  setColorLink,
  studioThemeSchema,
  usualLinkedColors,
} from "../src/shared/theme-links.ts";
import { converter } from "culori";

const gray = (l) => ({ h: 0, s: 0, l });
test("all colors can be linked or unlinked and foo/foo-foreground always move as pairs", () => {
  const theme = createThemeConfig();
  theme.dark.background = theme.light.background;
  theme.dark.secondary = gray(15);
  theme.light.secondary = gray(60);
  assert.equal(canLink("background"), true);
  assert.equal(canLink("card"), true);
  assert.equal(canLink("destructive"), true);
  assert.equal(canLink("border"), true);
  // Implicit links only include usualLinkedColors, not mode surfaces.
  assert.ok(!colorLinks(theme).includes("background"));
  assert.ok(!colorLinks(theme).includes("secondary"));
  assert.ok(colorLinks(theme).includes("primary"));
  assert.ok(colorLinks(theme).includes("primaryForeground"));

  // Explicitly linking Background, Card, or Popover connects them crosswise (surface <-> foreground).
  const linkedBg = setColorLink(theme, "light", "background", true);
  assert.ok(colorLinks(linkedBg).includes("background"));
  assert.ok(colorLinks(linkedBg).includes("foreground"));
  assert.deepEqual(linkedBg.dark.foreground, linkedBg.light.background);
  assert.deepEqual(linkedBg.dark.background, linkedBg.light.foreground);
  assert.equal(
    studioThemeSchema.safeParse({
      ...linkedBg,
      linkedColors: ["background", "foreground"],
    }).success,
    true,
  );

  // Editing either side of a cross-linked pair updates its opposite counterpart.
  const editedBg = editColor(linkedBg, "light", "background", gray(92));
  assert.deepEqual(editedBg.dark.foreground, gray(92));
  assert.deepEqual(editedBg.dark.background, linkedBg.light.foreground);
  const editedDarkBg = editColor(editedBg, "dark", "background", gray(8));
  assert.deepEqual(editedDarkBg.light.foreground, gray(8));

  // Card and Popover also link crosswise across light and dark modes.
  const linkedCard = setColorLink(theme, "light", "card", true);
  assert.ok(colorLinks(linkedCard).includes("card"));
  assert.ok(colorLinks(linkedCard).includes("cardForeground"));
  assert.deepEqual(linkedCard.dark.cardForeground, linkedCard.light.card);
  assert.deepEqual(linkedCard.dark.card, linkedCard.light.cardForeground);
  const editedCard = editColor(linkedCard, "dark", "card", gray(12));
  assert.deepEqual(editedCard.light.cardForeground, gray(12));

  const linkedPopover = setColorLink(theme, "dark", "popover", true);
  assert.ok(colorLinks(linkedPopover).includes("popover"));
  assert.ok(colorLinks(linkedPopover).includes("popoverForeground"));
  assert.deepEqual(
    linkedPopover.light.popoverForeground,
    linkedPopover.dark.popover,
  );
  assert.deepEqual(
    linkedPopover.light.popover,
    linkedPopover.dark.popoverForeground,
  );

  // Non-surface pairs (like Secondary) still link straight across.
  const linkedSecondary = setColorLink(theme, "light", "secondary", true);
  assert.deepEqual(
    linkedSecondary.dark.secondary,
    linkedSecondary.light.secondary,
  );
  assert.deepEqual(
    linkedSecondary.dark.secondaryForeground,
    linkedSecondary.light.secondaryForeground,
  );

  // Unlinking either side of a pair unlinks both members together.
  const unlinkedPrimary = setColorLink(
    linkedBg,
    "light",
    "primaryForeground",
    false,
  );
  assert.ok(!colorLinks(unlinkedPrimary).includes("primary"));
  assert.ok(!colorLinks(unlinkedPrimary).includes("primaryForeground"));

  // Half-linked legacy entries are never treated as linked.
  assert.ok(
    !colorLinks({
      ...linkedBg,
      linkedColors: ["background"],
    }).includes("background"),
  );
});

test("each palette can be edited separately and relinking takes the active color", () => {
  const start = createThemeConfig();
  const shared = editColor(start, "dark", "primary", gray(30));
  assert.deepEqual(shared.light.primary, gray(30));
  const split = setColorLink(shared, "light", "primary", false);
  const edited = editColor(split, "light", "primary", gray(90));
  assert.deepEqual(edited.dark.primary, gray(30));
  const linked = setColorLink(edited, "dark", "primary", true);
  assert.deepEqual(linked.light.primary, gray(30));
  assert.ok(colorLinks(linked).includes("primary"));
});

test("generate unlinked starts with the usual colors, remembers individual preferences and preserves distinct seeds", () => {
  const start = setColorLink(
    createThemeConfig(gray(75), gray(45)),
    "light",
    "ring",
    false,
  );
  const result = generateStudioTheme(start, "light", true, false, true);
  assert.deepEqual(colorLinks(result), []);
  assert.deepEqual(result.light.primary, result.dark.primary);
  const edited = editColor(result, "dark", "secondary", gray(20));
  const regen = generateStudioTheme(edited, "light", true, false, false);
  assert.deepEqual(regen.light.secondary, gray(45));
  assert.deepEqual(regen.dark.secondary, gray(20));
  assert.ok(!colorLinks(regen).includes("ring"));
  assert.ok(colorLinks(regen).includes("primary"));
});

test("a dark-only warning repairs its own ink when unlinked and satisfies both surfaces when linked", () => {
  const ink = "secondaryForeground";
  const start = createThemeConfig();
  for (const mode of ["light", "dark"]) start[mode][ink] = gray(60);
  const target = (l) => ({ ink, surface: gray(l), minLc: APCA_LARGE_TEXT_MIN });
  const dark = target(100),
    light = target(0);
  const audits = [
    { mode: "light", targets: [light], failed: [] },
    { mode: "dark", targets: [dark], failed: [{ target: dark }] },
  ];
  const independent = repairThemeContrast(
    setColorLink(start, "light", ink, false),
    audits,
  ).theme;
  assert.equal(independent.light[ink], start.light[ink]);
  assert.ok(
    contrastLc(independent.dark[ink], dark.surface) >= APCA_LARGE_TEXT_MIN,
  );
  const linked = repairThemeContrast(
    setColorLink(start, "light", ink, true),
    audits,
  ).theme;
  assert.deepEqual(linked.light[ink], linked.dark[ink]);
  for (const surface of [dark.surface, light.surface])
    assert.ok(contrastLc(linked.light[ink], surface) >= APCA_LARGE_TEXT_MIN);
});

test("destructive foreground repair uses each mode's own fill, preserving custom fills", () => {
  const theme = createThemeConfig();
  const ink = "destructiveForeground";
  for (const mode of ["light", "dark"]) {
    theme[mode][ink] = gray(48);
    theme[mode].background = gray(mode === "light" ? 99 : 1);
    theme[mode].card = gray(mode === "light" ? 78 : 32);
    theme[mode].destructive = gray(mode === "light" ? 0 : 100);
  }
  const audit = (current) =>
    ["light", "dark"].map((mode) => {
      const targets = paletteTargets(current[mode]).filter(
        (t) => t.ink === ink,
      );
      const failed = targets
        .filter((t) => !assess(current[mode][ink], t).passes)
        .map((target) => ({ target }));
      return { mode, targets, failed };
    });
  const { theme: result } = repairThemeContrast(theme, audit(theme));
  for (const { mode, targets, failed } of audit(result)) {
    assert.deepEqual(
      targets.map(({ surfaceToken }) => surfaceToken),
      ["destructive"],
    );
    assert.equal(failed.length, 0);
    assert.equal(result[mode].destructive, theme[mode].destructive);
  }
  assert.notDeepEqual(result.light[ink], result.dark[ink]);
  assert.equal(repairThemeContrast(result, audit(result)).theme, result);
});

test("generating a linked automatic accent from dark mode uses the light tint and respects an explicit pick", (t) => {
  t.mock.method(Math, "random", () => 0.1);
  const sample = { h: 337, s: 31, l: 54 };
  const theme = setColorLink(
    createThemeConfig({ h: 157, s: 31, l: 54 }, undefined, sample),
    "light",
    "accent",
    true,
  );
  const generated = generateStudioTheme(theme, "dark", false, false, false);
  const { h, s, l } = generated.light.accent;
  assert.ok(
    converter("oklch")({ mode: "hsl", h, s: s / 100, l: l / 100 }).l >=
      0.86 - 1e-6,
  );
  assert.deepEqual(generated.dark.accent, generated.light.accent);
  assert.ok(
    contrastLc(generated.dark.accentForeground, generated.dark.accent) >=
      APCA_TEXT_MIN,
  );
  const pinned = generateStudioTheme(theme, "dark", false, true, false);
  assert.deepEqual(pinned.light.accent, sample);
  assert.deepEqual(pinned.dark.accent, sample);
  assert.notDeepEqual(
    generateStudioTheme(theme, "dark", false, false, true).dark.accent,
    generated.dark.accent,
  );
});

test("unlinked generation matches OKHCL hue per token and preserves picked seeds in both modes", (t) => {
  const convert = converter("oklch");
  const polar = (v) =>
    convert({ mode: "hsl", h: v.h, s: v.s / 100, l: v.l / 100 });
  const gap = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  const start = createThemeConfig();
  start.light.primary = { h: 0, s: 100, l: 55 };
  start.dark.primary = { h: 340, s: 91, l: 40 };
  start.light.secondary = { h: 170, s: 76, l: 70 };
  start.dark.secondary = { h: 260, s: 58, l: 28 };
  start.light.accent = { h: 150, s: 65, l: 46 };
  start.dark.accent = { h: 32, s: 72, l: 49 };
  const random = t.mock.method(Math, "random");
  for (const roll of [0, 0.12, 0.32, 0.56, 0.8, 0.99]) {
    random.mock.mockImplementation(() => roll);
    for (const mode of ["light", "dark"])
      for (const pinned of [true, false]) {
        const result = generateStudioTheme(start, mode, pinned, pinned, true);
        assert.deepEqual(result.linkedColors, []);
        for (const key of Object.keys(result.light)) {
          if (key === "ring") {
            for (const m of ["light", "dark"]) {
              const r = polar(result[m].ring);
              const p = polar(start[m].primary);
              assert.ok(
                gap(r.h ?? result[m].ring.h, p.h ?? start[m].primary.h) < 1,
              );
            }
            continue;
          }
          if (
            key === "primary" ||
            (pinned && (key === "accent" || key === "secondary"))
          ) {
            for (const m of ["light", "dark"])
              assert.deepEqual(result[m][key], start[m][key]);
            continue;
          }
          const light = result.light[key],
            dark = result.dark[key];
          const a = polar(light),
            b = polar(dark);
          assert.ok(gap(a.h ?? light.h, b.h ?? dark.h) < 0.001, key);
        }
        assert.ok(
          Math.abs(
            polar(result.light.background).l - polar(result.dark.background).l,
          ) > 0.4,
        );
        if (!pinned) assert.ok(polar(result.light.accent).l >= 0.86 - 1e-6);
        for (const m of ["light", "dark"]) {
          const danger = polar(result[m].destructive),
            red = polar(result[m].primary);
          assert.equal(result[m].destructive.s, 100);
          assert.ok(
            danger.c >= 0.15 &&
              gap(danger.h, red.h) >= 14 &&
              Math.abs(danger.l - red.l) >= 0.16,
          );
        }
      }
  }
});

test("an individually unlinked generated accent keeps one hue and can still be edited separately", (t) => {
  t.mock.method(Math, "random", () => 0.8);
  const start = setColorLink(
    createThemeConfig({ h: 310, s: 70, l: 48 }),
    "dark",
    "accent",
    false,
  );
  const result = generateStudioTheme(start, "light", false, false, false);
  const hue = (v) =>
    converter("oklch")({ mode: "hsl", h: v.h, s: v.s / 100, l: v.l / 100 }).h;
  assert.ok(
    Math.abs(hue(result.light.accent) - hue(result.dark.accent)) < 0.001,
  );
  assert.notDeepEqual(result.light.accent, result.dark.accent);
  assert.deepEqual(
    editColor(result, "dark", "accent", gray(35)).light.accent,
    result.light.accent,
  );
});

test("matching a generated dark accent to a green light accent keeps its text legible", (t) => {
  t.mock.method(Math, "random", () => 0.56);
  const theme = createThemeConfig();
  theme.light.primary = { h: 90, s: 100, l: 50 };
  theme.dark.primary = { h: 250, s: 100, l: 50 };
  theme.linkPreferences = { accent: false };
  const generated = generateStudioTheme(theme, "light", false, false, false);
  for (const palette of [generated.light, generated.dark]) {
    const lc = contrastLc(palette.accentForeground, palette.accent);
    assert.ok(lc >= APCA_TEXT_MIN, String(lc));
  }
});

function assertPassingPalette(theme) {
  for (const mode of ["light", "dark"]) {
    for (const target of paletteTargets(theme[mode])) {
      const { passes, lc } = assess(theme[mode][target.ink], target);
      assert.ok(
        passes,
        `${mode} ${target.ink} on ${target.surfaceToken} is Lc ${lc.toFixed(2)}`,
      );
    }
  }
}

test("manual fill edits keep the chosen foreground and generation still derives a legible one", () => {
  const theme = createThemeConfig();
  theme.light.primaryForeground = gray(100);
  const picked = gray(99);
  const edited = editColor(theme, "light", "primary", picked);

  assert.deepEqual(edited.light.primary, picked);
  assert.deepEqual(
    edited.light.primaryForeground,
    theme.light.primaryForeground,
  );
  assert.ok(
    contrastLc(edited.light.primaryForeground, edited.light.primary) <
      APCA_TEXT_MIN,
  );
  const generated = updateThemeSeed(theme.light, "primary", picked);
  assert.ok(
    contrastLc(generated.primaryForeground, generated.primary) >=
      APCA_ENHANCED_MIN,
  );
});

test("Randomize repairs generated mid-tone fills and every foreground in both modes", (t) => {
  let seed = 59;
  t.mock.method(Math, "random", () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  });
  for (let i = 0; i < 32; i++) {
    const theme = randomStudioTheme(i % 2 ? "light" : "dark", i % 3 === 0, {
      secondaryForeground: true,
      accentForeground: true,
    });
    assertPassingPalette(theme);
    for (const mode of ["light", "dark"]) {
      assert.ok(
        contrastLc(theme[mode].primaryForeground, theme[mode].primary) >=
          APCA_ENHANCED_MIN,
      );
    }
  }
});

test("rerollAffectedColors replaces impossible mid-tone fills with passing contrast and preserves custom rings", () => {
  const broken = createThemeConfig(gray(65), gray(65), gray(65));
  const customRing = { h: 195, s: 80, l: 42 };
  broken.dark.ring = customRing;
  const audits = ["light", "dark"].map((mode) => ({
    mode,
    targets: paletteTargets(broken[mode]),
  }));
  const { theme, rerolled } = rerollAffectedColors(broken, audits);
  assert.ok(rerolled.length > 0);
  assertPassingPalette(theme);
  assert.deepEqual(
    theme.light.ring,
    createRingColor(
      theme.light.primary,
      theme.light.background,
      theme.light.card,
      false,
    ),
  );
  assert.deepEqual(theme.dark.ring, customRing);
});

test("partial generation repairs all foregrounds while preserving distinct picked fills", (t) => {
  t.mock.method(Math, "random", () => 0.96);
  const theme = createThemeConfig(gray(40), gray(95), gray(25));
  theme.dark.secondary = gray(10);
  theme.linkPreferences = { secondary: true, secondaryForeground: true };
  for (const mode of ["light", "dark"]) {
    const generated = generateStudioTheme(theme, mode, true, true, false);
    assertPassingPalette(generated);
    for (const palette of ["light", "dark"])
      for (const fill of ["primary", "secondary", "accent"])
        assert.deepEqual(generated[palette][fill], theme[palette][fill]);
    assert.ok(!colorLinks(generated).includes("secondary"));
    assert.ok(!colorLinks(generated).includes("secondaryForeground"));
    assert.deepEqual(generated.linkPreferences, theme.linkPreferences);
  }
});

test("contrast repair splits a linked pair when light and dark need opposite polarity", () => {
  const ink = "secondaryForeground";
  const theme = createThemeConfig();
  theme.light.secondary = theme.dark.secondary = gray(50);
  theme.light[ink] = theme.dark[ink] = gray(10);
  theme.linkedColors = ["secondary", ink, "primary", "primaryForeground"];
  const audits = [
    { mode: "light", targets: [{ ink, surface: gray(98), minLc: 60 }] },
    { mode: "dark", targets: [{ ink, surface: gray(2), minLc: 60 }] },
  ];
  const repaired = repairThemeContrast(theme, audits);
  assert.equal(repaired.diagnostics[0].reason, "unlinked");
  assert.deepEqual(colorLinks(repaired.theme), [
    "primary",
    "primaryForeground",
  ]);
  assert.deepEqual(repaired.theme.light[ink], theme.light[ink]);
  for (const { mode, targets } of audits)
    assert.ok(assess(repaired.theme[mode][ink], targets[0]).passes);
  assert.ok(studioThemeSchema.safeParse(repaired.theme).success);
  assert.equal(
    repairThemeContrast(repaired.theme, audits).theme,
    repaired.theme,
  );
});

test("passing component text is protected when a same-mode ink conflict blocks repair", () => {
  const ink = "secondaryForeground";
  const theme = createThemeConfig();
  theme.light.secondary = theme.dark.secondary = gray(50);
  theme.light[ink] = theme.dark[ink] = gray(10);
  theme.linkedColors = ["secondary", ink];
  const white = { ink, surface: gray(100), minLc: 60, sample: "BUTTON:1" };
  const black = { ink, surface: gray(0), minLc: 60, sample: "BUTTON:2" };
  const audits = [
    { mode: "light", targets: [white, black] },
    { mode: "dark", targets: [black] },
  ];
  const repaired = repairThemeContrast(theme, audits);
  assert.equal(repaired.theme, theme);
  assert.equal(repaired.diagnostics[0].reason, "linked-conflict");
  assert.ok(
    repaired.diagnostics[0].checks.some(
      ({ source, currentLc }) =>
        source === white.sample && currentLc >= white.minLc,
    ),
  );
});

test("partial generation reports an impossible pinned fill without moving it", () => {
  const theme = createThemeConfig(gray(65), gray(40), gray(25));
  const generated = generateStudioTheme(theme, "light", true, true, false);
  assert.deepEqual(generated.light.primary, gray(65));
  const audit = ["light", "dark"].map((mode) => ({
    mode,
    targets: paletteTargets(generated[mode]),
  }));
  const outcome = repairThemeContrast(generated, audit);
  assert.equal(outcome.theme, generated);
  assert.ok(
    outcome.diagnostics.some(
      ({ ink, reason }) =>
        ink === "primaryForeground" && reason === "linked-conflict",
    ),
  );
});

test("Generate theme preserves existing linked/unlinked state instead of randomizing it, and toggle resets to usual/unlinked", (t) => {
  const random = t.mock.method(Math, "random");
  const start = applyGenerateUnlinkedToggle(
    createThemeConfig({ h: 210, s: 70, l: 38 }),
    "light",
    false,
  );
  assert.deepEqual(colorLinks(start), [...usualLinkedColors]);

  let current = start;
  for (const roll of [0.05, 0.35, 0.65, 0.9]) {
    random.mock.mockImplementation(() => roll);
    current = generateStudioTheme(current, "light", false, false, false);
    assert.deepEqual(
      colorLinks(current),
      [...usualLinkedColors],
      `linked colors changed on roll=${roll}`,
    );
  }

  const unlinked = applyGenerateUnlinkedToggle(current, "light", true);
  assert.deepEqual(colorLinks(unlinked), []);

  const relinked = applyGenerateUnlinkedToggle(unlinked, "dark", false);
  assert.deepEqual(colorLinks(relinked), [...usualLinkedColors]);
});
