import assert from "node:assert/strict";
import test from "node:test";

import {
  assess,
  cssToHsl,
  measure,
  repairInk,
} from "../src/shared/contrast-audit.ts";

const gray = (l) => ({ h: 0, s: 0, l });
test("OKLCH repairs pass WCAG across both polarities, including conflicting APCA targets", () => {
  for (let l = 0; l <= 100; l++) {
    const surface = gray(l);
    const target = { ink: "foreground", surface, ratio: 4.5, lc: 60 };
    const fixed = repairInk(surface, [target]);
    const score = measure(fixed, surface);
    assert.ok(score.ratio >= 4.5);
    if ([gray(0), gray(100)].some((c) => assess(c, target).passes))
      assert.ok(assess(fixed, target).passes);
    if (l === 0) assert.ok(score.lc < 0);
    if (l === 100) assert.ok(score.lc > 0);
    assert.equal(repairInk(fixed, [target]), fixed);
  }
});

test("repairs honor the destructive text lightness floor even when black passes", () => {
  assert.ok(
    repairInk(
      gray(0),
      [{ ink: "destructiveForeground", surface: gray(100), ratio: 4.5, lc: 0 }],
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
      const score = measure(palette[role + "Foreground"], palette[role]);
      assert.ok(score.ratio >= 7 && Math.abs(score.lc) >= 75);
    }
  }
});

test("rendered near-black on yellow keeps its APCA contrast at the sRGB boundary", () => {
  const ink = cssToHsl("rgb(26, 26, 0)");
  const surface = cssToHsl("#ffff4d");
  const { ratio, lc } = measure(ink, surface);
  assert.ok(Math.abs(ratio - 16.5) < 0.01);
  assert.ok(Math.abs(lc - 99.974) < 0.01);
  assert.ok(measure(surface, ink).lc < -90);
});
