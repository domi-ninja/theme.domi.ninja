import assert from "node:assert/strict";
import test from "node:test";

import {
  APCA_ENHANCED_MIN,
  APCA_TEXT_MIN,
  contrastLc,
  cssToHsl,
} from "../src/shared/contrast-audit.ts";
import {
  buttonTextColors,
  createThemeConfig,
  destructiveLabel,
  primaryForeground,
  updateThemeSeed,
} from "../src/shared/create-theme-config.ts";
import { converter } from "culori";

const css = ({ h, s, l }) => ({ mode: "hsl", h, s: s / 100, l: l / 100 });
const gray = (l) => ({ h: 0, s: 0, l });

test("generated input borders are darker than dividers and distinct from their card", (t) => {
  const random = t.mock.method(Math, "random");
  for (const roll of [0, 0.5, 0.999]) {
    random.mock.mockImplementation(() => roll);
    for (const h of [0, 60, 120, 240]) {
      const { light, dark } = createThemeConfig({ h, s: 80, l: 50 });
      assert.ok(contrastLc(light.input, light.card) > 30);
      for (const palette of [light, dark]) {
        assert.ok(palette.input.l < palette.border.l);
        assert.equal(palette.input.h, palette.border.h);
        assert.equal(palette.input.s, palette.border.s);
      }
      assert.ok(dark.input.l > dark.card.l);
    }
  }
});

test("primary labels reach Lc 75 or the best achievable APCA contrast for the chosen fill", () => {
  for (const h of [0, 60, 120, 180, 240, 300]) {
    for (const s of [0, 50, 100]) {
      for (let l = 0; l <= 100; l++) {
        const bg = { h, s, l };
        const best = Math.max(
          contrastLc(gray(100), bg),
          contrastLc(gray(0), bg),
        );
        assert.ok(
          contrastLc(primaryForeground(bg), bg) >=
            Math.min(APCA_ENHANCED_MIN, best),
        );
      }
    }
  }
});

test("link text uses the first readable theme token and filled buttons respect readable custom text", () => {
  const gray = (l) => ({ h: 0, s: 0, l });
  const theme = {
    background: gray(96),
    primary: gray(90),
    primaryForeground: gray(12),
    foreground: gray(4),
  };
  assert.deepEqual(buttonTextColors(theme), {
    link: "primaryForeground",
    filled: "primaryForeground",
  });
  assert.equal(
    buttonTextColors({ ...theme, background: gray(4) }).link,
    "primary",
  );
  assert.deepEqual(
    buttonTextColors({ ...theme, primaryForeground: gray(85) }),
    { link: "foreground", filled: "black" },
  );
  assert.deepEqual(
    buttonTextColors({
      ...theme,
      background: gray(5),
      primary: gray(10),
      primaryForeground: gray(8),
      foreground: gray(12),
    }),
    { link: "white", filled: "white" },
  );
});

test("generated destructive fills and labels respect saturation, lightness and contrast floors", (t) => {
  const random = t.mock.method(Math, "random");
  for (let i = 0; i <= 100; i++) {
    random.mock.mockImplementation(() => i / 101);
    for (const theme of Object.values(createThemeConfig())) {
      assert.equal(theme.destructive.s, 100);
      assert.ok(converter("oklch")(css(theme.destructive)).c >= 0.15);
      assert.ok(theme.destructiveForeground.l >= 10);
      for (const surface of [theme.background, theme.card]) {
        assert.ok(
          contrastLc(theme.destructiveForeground, surface) >= APCA_TEXT_MIN,
        );
      }
      const label = destructiveLabel(theme);
      const labelColor =
        label === "foreground" ? theme.destructiveForeground : cssToHsl(label);
      assert.ok(labelColor);
      assert.ok(contrastLc(labelColor, theme.destructive) >= APCA_TEXT_MIN);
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

test("accent can be pinned independently or together with secondary", () => {
  const primary = { h: 220, s: 84, l: 38 };
  const accent = { h: 52.25, s: 74.18, l: 63.21 };
  for (const secondary of [undefined, { h: 23, s: 80, l: 60 }]) {
    for (const theme of Object.values(
      createThemeConfig(primary, secondary, accent),
    )) {
      assert.deepEqual(theme.accent, accent);

      if (secondary) assert.deepEqual(theme.secondary, secondary);
    }
  }
});

const oklch = converter("oklch");
const hueGap = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

test("five chart inks stay separated in rendered sRGB even for identical and neutral seeds", () => {
  for (const h of [0, 38, 120, 249, 353]) {
    for (const l of [0, 10, 52, 98, 100]) {
      for (const s of [0, 100]) {
        const seed = { h, s, l };
        const theme = createThemeConfig(seed, seed, seed);
        for (const mode of [
          theme.dark,
          theme.light,
          updateThemeSeed(theme.light, "accent", seed),
        ]) {
          const colors = Array.from({ length: 5 }, (_, i) =>
            oklch(css(mode[`chart-${i + 1}`])),
          );
          for (const [i, a] of colors.entries())
            for (const b of colors.slice(i + 1)) {
              assert.ok(hueGap(a.h, b.h) >= 71.9);
              assert.ok(Math.abs(a.l - b.l) >= 0.099);
            }
        }
      }
    }
  }
});

test("danger separates from visible red primaries after generation and live editing", () => {
  const baseline = createThemeConfig().light;
  for (const h of [340, 350, 0, 10, 18])
    for (const l of [22, 38, 50, 65, 80]) {
      const red = { h, s: 90, l };
      const primary = oklch(css(red));
      const modes = Object.values(createThemeConfig(red));
      modes.push(
        updateThemeSeed({ ...baseline, destructive: red }, "primary", red),
      );
      for (const theme of modes) {
        const danger = oklch(css(theme.destructive));
        if (hueGap(primary.h, 20) <= 32) {
          assert.ok(hueGap(primary.h, danger.h) >= 14);
          assert.ok(Math.abs(primary.l - danger.l) >= 0.16);
          assert.ok(
            hueGap(danger.h, 25) <= 35,
            `destructive drifted too far from red (oklch hue=${danger.h})`,
          );
        }
      }
    }
});

test("a red primary edit can separate the destructive fill without replacing custom error text", () => {
  const primary = { h: 0, s: 100, l: 50 };
  const errorInk = { h: 352, s: 80, l: 28 };
  const theme = {
    ...createThemeConfig().light,
    destructive: primary,
    destructiveForeground: errorInk,
  };
  const next = updateThemeSeed(theme, "primary", primary);
  assert.notDeepEqual(next.destructive, primary);
  assert.equal(next.destructiveForeground, errorInk);
});

test("automatic light accents stay bright across every harmony and keep readable text", (t) => {
  const random = t.mock.method(Math, "random");
  for (const roll of [0.1, 0.3, 0.6, 0.8]) {
    random.mock.mockImplementation(() => roll);
    for (const primary of [
      { h: 157, s: 31, l: 54 },
      { h: 0, s: 0, l: 0 },
      { h: 248, s: 100, l: 35 },
      { h: 60, s: 100, l: 93 },
    ]) {
      const { light } = createThemeConfig(primary);
      assert.ok(oklch(css(light.accent)).l >= 0.86 - 1e-6);
      assert.ok(
        contrastLc(light.accentForeground, light.accent) >= APCA_TEXT_MIN,
      );
    }
  }
});

test("dark surfaces span black through lighter slate grays, including neutral and lightly tinted grays", (t) => {
  const random = t.mock.method(Math, "random");
  const rgb = converter("rgb");
  const shades = new Set();
  for (const roll of [0, 0.25, 0.49, 0.75, 0.99999]) {
    random.mock.mockImplementation(() => roll);
    const { dark } = createThemeConfig({ h: 270, s: 100, l: 50 });
    for (const [surface, ink] of [
      [dark.background, dark.foreground],
      [dark.card, dark.cardForeground],
      [dark.popover, dark.popoverForeground],
    ]) {
      const { r, g, b } = rgb(css(surface));
      const channels = [r, g, b].map((n) => Math.round(n * 255));
      assert.ok(Math.max(...channels) <= 123);
      assert.ok(Math.max(...channels) - Math.min(...channels) <= 16);
      assert.ok(contrastLc(ink, surface) >= APCA_TEXT_MIN);
    }
    const { r, g, b } = rgb(css(dark.background));
    if (r === g && g === b) shades.add(Math.round(g * 255));
    if (roll > 0.99) assert.ok(Math.min(r, g, b) * 255 >= 105);
  }
  assert.ok(shades.has(0));
  assert.ok([...shades].some((shade) => shade >= 50));
});
