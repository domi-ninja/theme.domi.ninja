import assert from "node:assert/strict";
import test from "node:test";

import {
  createThemeConfig,
  primaryForeground,
} from "../src/shared/create-theme-config.ts";
import { wcagContrast } from "culori";

const css = ({ h, s, l }) => ({ mode: "hsl", h, s: s / 100, l: l / 100 });

test("primary labels use the lightest readable neutral for saturated and gray fills", () => {
  for (const h of [0, 60, 120, 180, 240, 300]) {
    for (const s of [0, 50, 100]) {
      for (let l = 0; l <= 100; l++) {
        const background = { h, s, l };
        const label = primaryForeground(background);
        assert.ok(wcagContrast(css(background), css(label)) >= 4.5);
        if (label.l < 100) {
          assert.ok(
            wcagContrast(css(background), css({ ...label, l: label.l + 1 })) <
              4.5,
          );
          assert.ok(wcagContrast(css(background), "white") < 4.5);
        }
      }
    }
  }
});

test("generation preserves both selected seeds and uses both to derive the palette", (t) => {
  t.mock.method(Math, "random", () => 0.25);
  const primary = { h: 215.62, s: 77.22, l: 48.8 };
  const secondary = { h: 35.45, s: 56.78, l: 49.45 };
  const theme = createThemeConfig(primary, secondary);
  for (const mode of [theme.light, theme.dark]) {
    assert.deepEqual(mode.primary, primary);
    assert.deepEqual(mode.secondary, secondary);
  }
  const other = createThemeConfig(primary, { ...secondary, h: 150 });
  assert.notDeepEqual(theme.light.accent, other.light.accent);
});
