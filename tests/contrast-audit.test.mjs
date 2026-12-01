import assert from "node:assert/strict";
import test from "node:test";

import {
  APCA_ENHANCED_MIN,
  APCA_LARGE_TEXT_MIN,
  APCA_TEXT_MIN,
  apcaContrast,
  assess,
  contrastLc,
  cssToHsl,
  repairInk,
  suggestContrastAdjustment,
} from "../src/shared/contrast-audit.ts";
import {
  createThemeConfig,
  primaryForeground,
} from "../src/shared/create-theme-config.ts";

const gray = (l) => ({ h: 0, s: 0, l });

test("a picker suggestion adjusts an ink or a surface without changing its pair", () => {
  const { light } = createThemeConfig();
  const palette = { ...light, primary: gray(96), primaryForeground: gray(96) };

  const ink = suggestContrastAdjustment("primaryForeground", [{ palette }]);
  const surface = suggestContrastAdjustment("primary", [{ palette }]);

  assert.ok(ink?.color);
  assert.ok(surface?.color);
  assert.ok(contrastLc(ink.color, palette.primary) >= APCA_TEXT_MIN);
  assert.ok(
    contrastLc(palette.primaryForeground, surface.color) >= APCA_TEXT_MIN,
  );
  assert.deepEqual(palette.primary, gray(96));
  assert.deepEqual(palette.primaryForeground, gray(96));
  assert.equal(
    suggestContrastAdjustment("primary", [
      { palette: { ...palette, primary: surface.color } },
    ]),
    undefined,
  );
});

test("a picker suggestion preserves passing uses across linked palettes and rendered text", () => {
  const { light, dark } = createThemeConfig();
  const bright = {
    palette: { ...light, background: gray(100), foreground: gray(99) },
  };
  const dim = {
    palette: { ...dark, background: gray(0), foreground: gray(99) },
  };
  assert.deepEqual(suggestContrastAdjustment("foreground", [bright, dim]), {
    color: undefined,
  });
  assert.ok(suggestContrastAdjustment("foreground", [bright])?.color);
  assert.deepEqual(
    suggestContrastAdjustment("foreground", [
      {
        ...bright,
        rendered: [
          { ink: "foreground", surface: gray(0), minLc: APCA_TEXT_MIN },
        ],
      },
    ]),
    { color: undefined },
  );
});

test("OKLCH repairs pass APCA across both polarities whenever black or white can pass", () => {
  for (let l = 0; l <= 100; l++) {
    const surface = gray(l);
    const target = { ink: "foreground", surface, minLc: APCA_TEXT_MIN };
    const fixed = repairInk(surface, [target]);
    const best = Math.max(
      contrastLc(gray(0), surface),
      contrastLc(gray(100), surface),
    );
    if (best >= APCA_TEXT_MIN) {
      assert.ok(assess(fixed, target).passes, `gray(${l}) failed APCA`);
    } else {
      assert.ok(contrastLc(fixed, surface) >= best - 0.5);
    }
    assert.equal(repairInk(fixed, [target]), fixed);
  }
});

test("bright orange-red rgb(240, 52, 0) chooses white text under APCA instead of unreadable black", () => {
  const orange = cssToHsl("rgb(240, 52, 0)");
  assert.ok(orange);
  assert.ok(contrastLc(gray(100), orange) >= APCA_TEXT_MIN);
  assert.ok(contrastLc(gray(0), orange) < 45);
  assert.deepEqual(primaryForeground(orange), gray(100));
  const repaired = repairInk(gray(0), [
    { ink: "primaryForeground", surface: orange, minLc: APCA_TEXT_MIN },
  ]);
  assert.ok(repaired.l > 90);
  assert.ok(contrastLc(repaired, orange) >= APCA_TEXT_MIN);
});

test("contrast repairs preserve the picker hue of neutral ink", () => {
  const target = { ink: "foreground", surface: gray(100), minLc: APCA_TEXT_MIN };
  const repaired = repairInk({ h: 281, s: 0, l: 95 }, [target]);
  assert.ok(assess(repaired, target).passes);
  assert.equal(repaired.s, 0);
  assert.equal(repaired.h, 281);
});

test("repairs honor the destructive text lightness floor even when black passes", () => {
  assert.ok(
    repairInk(
      gray(0),
      [{ ink: "destructiveForeground", surface: gray(100), minLc: APCA_TEXT_MIN }],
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
        contrastLc(palette[role + "Foreground"], palette[role]) >=
          APCA_ENHANCED_MIN,
      );
    }
  }
});

test("APCA is polarity-sensitive and scores near-black on yellow high", () => {
  const ink = cssToHsl("rgb(26, 26, 0)");
  const surface = cssToHsl("#ffff4d");
  const darkOnLight = apcaContrast(ink, surface);
  const lightOnDark = apcaContrast(surface, ink);
  assert.ok(darkOnLight > 95);
  assert.ok(lightOnDark < -95);
  assert.notEqual(Math.abs(darkOnLight), Math.abs(lightOnDark));
});

test("normal and large APCA text thresholds use the unrounded Lc score", () => {
  const surface = gray(100);
  const midGray = gray(56);
  const lc = contrastLc(midGray, surface);
  assert.ok(lc >= APCA_LARGE_TEXT_MIN && lc < APCA_TEXT_MIN, String(lc));
  assert.equal(
    assess(midGray, { ink: "foreground", surface, minLc: APCA_TEXT_MIN }).passes,
    false,
  );
  assert.equal(
    assess(midGray, { ink: "foreground", surface, minLc: APCA_LARGE_TEXT_MIN })
      .passes,
    true,
  );
});
