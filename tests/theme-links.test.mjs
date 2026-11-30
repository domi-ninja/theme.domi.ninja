import assert from "node:assert/strict";
import test from "node:test";

import { contrastRatio } from "../src/shared/contrast-audit.ts";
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
  const target = (l) => ({ ink, surface: gray(l), ratio: 4.5 });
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
  assert.ok(contrastRatio(independent.dark[ink], dark.surface) >= 4.5);
  const linked = repairThemeContrast(
    setColorLink(start, "light", ink, true),
    audits,
  );
  assert.deepEqual(linked.light[ink], linked.dark[ink]);
  for (const surface of [dark.surface, light.surface])
    assert.ok(contrastRatio(linked.light[ink], surface) >= 4.5);
});
