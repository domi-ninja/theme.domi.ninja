import assert from "node:assert/strict";
import test from "node:test";

import {
  APCA_LARGE_TEXT_MIN,
  APCA_TEXT_MIN,
  assess,
  contrastLc,
  paletteTargets,
} from "../src/shared/contrast-audit.ts";
import { createThemeConfig } from "../src/shared/create-theme-config.ts";
import {
  canLink,
  colorLinks,
  editColor,
  generateStudioTheme,
  repairThemeContrast,
  setColorLink,
  studioThemeSchema,
} from "../src/shared/theme-links.ts";
import { converter } from "culori";

const gray = (l) => ({ h: 0, s: 0, l });
test("legacy palettes retain independent values and mode-specific surfaces never link", () => {
  const theme = createThemeConfig();
  theme.dark.background = theme.light.background;
  theme.dark.secondary = gray(15);
  theme.light.secondary = gray(60);
  assert.equal(canLink("background"), false);
  assert.ok(!colorLinks(theme).includes("background"));
  assert.ok(!colorLinks(theme).includes("secondary"));
  assert.ok(colorLinks(theme).includes("primary"));
  assert.equal(
    studioThemeSchema.safeParse({ ...theme, linkedColors: ["background"] })
      .success,
    false,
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
  );
  assert.equal(independent.light[ink], start.light[ink]);
  assert.ok(
    contrastLc(independent.dark[ink], dark.surface) >= APCA_LARGE_TEXT_MIN,
  );
  const linked = repairThemeContrast(
    setColorLink(start, "light", ink, true),
    audits,
  );
  assert.deepEqual(linked.light[ink], linked.dark[ink]);
  for (const surface of [dark.surface, light.surface])
    assert.ok(contrastLc(linked.light[ink], surface) >= APCA_LARGE_TEXT_MIN);
});

test("stored destructive foregrounds settle independently on their page and card, preserving custom fills", () => {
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
  const result = repairThemeContrast(theme, audit(theme));
  for (const { mode, targets, failed } of audit(result)) {
    assert.equal(targets.length, 2);
    assert.equal(failed.length, 0);
    assert.equal(result[mode].destructive, theme[mode].destructive);
  }
  assert.notDeepEqual(result.light[ink], result.dark[ink]);
  assert.equal(repairThemeContrast(result, audit(result)), result);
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
          if (
            key === "primary" ||
            key === "ring" ||
            (pinned && (key === "accent" || key === "secondary"))
          ) {
            for (const m of ["light", "dark"])
              assert.deepEqual(
                result[m][key],
                start[m][key === "ring" ? "primary" : key],
              );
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
          ) > 0.7,
        );
        if (!pinned) assert.ok(polar(result.light.accent).l >= 0.86 - 1e-6);
        for (const m of ["light", "dark"]) {
          const danger = polar(result[m].destructive),
            red = polar(result[m].primary);
          assert.equal(result[m].destructive.s, 100);
          assert.ok(
            danger.c >= 0.15 &&
              gap(danger.h, red.h) >= 30 &&
              Math.abs(danger.l - red.l) >= 0.18,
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
