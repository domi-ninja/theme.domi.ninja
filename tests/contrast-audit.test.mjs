import assert from "node:assert/strict";
import test from "node:test";

import {
  assess,
  contrastRatio,
  cssToHsl,
  repairInk,
} from "../src/shared/contrast-audit.ts";

const gray = (l) => ({ h: 0, s: 0, l });
test("OKLCH repairs pass WCAG across both polarities, at every gray lightness", () => {
  for (let l = 0; l <= 100; l++) {
    const surface = gray(l);
    const target = { ink: "foreground", surface, ratio: 4.5 };
    const fixed = repairInk(surface, [target]);
    assert.ok(contrastRatio(fixed, surface) >= 4.5);
    if ([gray(0), gray(100)].some((c) => assess(c, target).passes))
      assert.ok(assess(fixed, target).passes);
    assert.equal(repairInk(fixed, [target]), fixed);
  }
});

test("contrast repairs preserve the picker hue of neutral ink", () => {
  const target = { ink: "foreground", surface: gray(100), ratio: 4.5 };
  const repaired = repairInk({ h: 281, s: 0, l: 95 }, [target]);
  assert.ok(assess(repaired, target).passes);
  assert.equal(repaired.s, 0);
  assert.equal(repaired.h, 281);
});

test("repairs honor the destructive text lightness floor even when black passes", () => {
  assert.ok(
    repairInk(
      gray(0),
      [{ ink: "destructiveForeground", surface: gray(100), ratio: 4.5 }],
      10,
    ).l >= 10,
  );
});

test("old themes gain legible feedback colors in both modes without replacing custom values", async () => {
  const { createThemeConfig } =
    await import("../src/shared/create-theme-config.ts");
  const { feedbackVariables, ThemeConfigSchema, withFeedbackDefaults } =
    await import("../src/shared/theme-config.ts");
  const old = createThemeConfig();
  for (const mode of ["light", "dark"]) {
    for (const key of Object.keys(feedbackVariables)) delete old[mode][key];
  }
  old.light.info = { h: 212, s: 92, l: 94 };
  const normalized = withFeedbackDefaults(old);
  assert.deepEqual(ThemeConfigSchema.parse(old), normalized);
  assert.deepEqual(normalized.light.info, old.light.info);
  for (const mode of ["light", "dark"]) {
    for (const role of ["success", "warning", "info"]) {
      const palette = normalized[mode];
      assert.ok(
        contrastRatio(palette[role + "Foreground"], palette[role]) >= 7,
      );
    }
  }
});

test("rendered near-black on yellow keeps its WCAG contrast at the sRGB boundary", () => {
  const ink = cssToHsl("rgb(26, 26, 0)");
  const surface = cssToHsl("#ffff4d");
  const ratio = contrastRatio(ink, surface);
  assert.ok(Math.abs(ratio - 16.5) < 0.01);
  assert.equal(contrastRatio(surface, ink), ratio);
});

test("normal and large WCAG text thresholds use the unrounded ratio", () => {
  const surface = gray(100);
  const barelyFails = gray(46.54);
  assert.equal(contrastRatio(barelyFails, surface).toFixed(2), "4.50");
  assert.equal(
    assess(barelyFails, { ink: "foreground", surface, ratio: 4.5 }).passes,
    false,
  );
  assert.equal(
    assess(barelyFails, { ink: "foreground", surface, ratio: 3 }).passes,
    true,
  );
});
