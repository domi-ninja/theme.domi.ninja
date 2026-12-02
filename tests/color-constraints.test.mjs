import assert from "node:assert/strict";
import test from "node:test";

import {
  APCA_ENHANCED_MIN,
  APCA_TEXT_MIN,
  assess,
  contrastLc,
  paletteTargets,
} from "../src/shared/contrast-audit.ts";
import {
  createThemeConfig,
  MIN_CARD_BG_SEPARATION,
  MIN_DANGER_HUE_GAP,
  MIN_INPUT_CARD_SEPARATION,
  MIN_RING_CONTRAST,
  MIN_SECONDARY_SEPARATION,
  oklabDistance,
} from "../src/shared/create-theme-config.ts";
import { themeExportFilename } from "../src/shared/theme-css.ts";
import {
  generateStudioTheme,
  randomStudioTheme,
} from "../src/shared/theme-links.ts";
import { converter } from "culori";

const oklch = converter("oklch");
const rgb = converter("rgb");
const css = ({ h, s, l }) => ({ mode: "hsl", h, s: s / 100, l: l / 100 });

function seededRandom(initialSeed) {
  let seed = initialSeed >>> 0;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
}

test("randomized themes always generate secondary clearly distinct from primary with strong contrast", (t) => {
  t.mock.method(Math, "random", seededRandom(1337));
  for (let i = 0; i < 150; i++) {
    const mode = i % 2 === 0 ? "light" : "dark";
    const unlinkAll = i % 3 === 0;
    const prefs =
      i % 5 === 0
        ? { secondary: true }
        : i % 5 === 1
          ? { secondary: false }
          : undefined;
    const theme = randomStudioTheme(mode, unlinkAll, prefs);
    for (const m of ["light", "dark"]) {
      const palette = theme[m];
      const dist = oklabDistance(palette.primary, palette.secondary);
      assert.ok(
        dist >= MIN_SECONDARY_SEPARATION,
        `run ${i} ${m}: secondary too close to primary (OKLab ΔE=${dist.toFixed(3)})`,
      );
      for (const [fill, fg] of [
        ["primary", "primaryForeground"],
        ["secondary", "secondaryForeground"],
        ["accent", "accentForeground"],
      ]) {
        const lc = contrastLc(palette[fg], palette[fill]);
        assert.ok(
          lc >= APCA_ENHANCED_MIN,
          `run ${i} ${m}: ${fg} on ${fill} Lc=${lc.toFixed(1)} < ${APCA_ENHANCED_MIN}`,
        );
      }
      for (const target of paletteTargets(palette)) {
        const result = assess(palette[target.ink], target);
        assert.ok(
          result.passes,
          `run ${i} ${m}: ${target.ink} on ${target.surfaceToken} Lc=${result.lc.toFixed(1)} < ${target.minLc}`,
        );
      }
    }
  }
});

test("secondary stays clearly distinct from extreme neutral, dark, bright, and vivid primaries", (t) => {
  const edgePrimaries = [
    { h: 0, s: 0, l: 0 },
    { h: 0, s: 0, l: 15 },
    { h: 0, s: 0, l: 47 },
    { h: 0, s: 0, l: 85 },
    { h: 0, s: 0, l: 100 },
    { h: 0, s: 100, l: 50 },
    { h: 60, s: 100, l: 50 },
    { h: 120, s: 100, l: 30 },
    { h: 210, s: 20, l: 18 },
    { h: 280, s: 12, l: 88 },
    { h: 330, s: 85, l: 70 },
  ];
  const random = t.mock.method(Math, "random");
  for (const primary of edgePrimaries) {
    for (const roll of [0, 0.25, 0.5, 0.75, 0.99]) {
      random.mock.mockImplementation(() => roll);
      const base = createThemeConfig(primary);
      for (const m of ["light", "dark"]) {
        const dist = oklabDistance(base[m].primary, base[m].secondary);
        assert.ok(
          dist >= MIN_SECONDARY_SEPARATION,
          `createThemeConfig primary=${JSON.stringify(primary)} roll=${roll} ${m}: ΔE=${dist.toFixed(3)}`,
        );
      }
      for (const unlinkAll of [false, true]) {
        const generated = generateStudioTheme(
          base,
          "light",
          false,
          false,
          unlinkAll,
        );
        for (const m of ["light", "dark"]) {
          const dist = oklabDistance(
            generated[m].primary,
            generated[m].secondary,
          );
          assert.ok(
            dist >= MIN_SECONDARY_SEPARATION,
            `generateStudioTheme primary=${JSON.stringify(primary)} unlinkAll=${unlinkAll} ${m}: ΔE=${dist.toFixed(3)}`,
          );
          assert.ok(
            contrastLc(
              generated[m].secondaryForeground,
              generated[m].secondary,
            ) >= APCA_ENHANCED_MIN,
          );
        }
      }
    }
  }
});

test("all core generated palette constraints hold across 100 random runs", (t) => {
  t.mock.method(Math, "random", seededRandom(20261201));
  let sawLightDarkGray = false;
  let sawNearBlack = false;
  for (let i = 0; i < 100; i++) {
    const theme = randomStudioTheme(i % 2 ? "dark" : "light", false, undefined);
    const darkBgRgb = rgb(css(theme.dark.background));
    const maxCh = Math.max(darkBgRgb.r, darkBgRgb.g, darkBgRgb.b) * 255;
    if (maxCh >= 80) sawLightDarkGray = true;
    if (maxCh <= 15) sawNearBlack = true;
    assert.ok(maxCh <= 125, `dark bg channel too bright: ${maxCh}`);
    assert.ok(oklch(css(theme.light.accent)).l >= 0.86 - 1e-5);
    for (const m of ["light", "dark"]) {
      const p = theme[m];
      assert.ok(
        p.card.l > p.background.l,
        `run ${i} ${m}: expected card (${p.card.l}) to be lighter than background (${p.background.l})`,
      );
      assert.equal(p.destructive.s, 100);
      assert.ok(oklch(css(p.destructive)).c >= 0.15);
      assert.ok(p.destructiveForeground.l >= 10);
      assert.ok(p.input.l < p.border.l);
      assert.ok(contrastLc(p.foreground, p.background) >= APCA_TEXT_MIN);
      const cardGap = oklabDistance(p.card, p.background);
      assert.ok(
        cardGap >= MIN_CARD_BG_SEPARATION,
        `run ${i} ${m}: card too close to background (ΔE=${cardGap.toFixed(4)})`,
      );
      const inputGap = oklabDistance(p.input, p.card);
      assert.ok(
        inputGap >= MIN_INPUT_CARD_SEPARATION,
        `run ${i} ${m}: input too close to card (ΔE=${inputGap.toFixed(4)})`,
      );
      assert.ok(
        contrastLc(p.input, p.card) >= 25,
        `run ${i} ${m}: input Lc against card too low (${contrastLc(p.input, p.card).toFixed(1)})`,
      );
      assert.ok(
        contrastLc(p.ring, p.background) >= MIN_RING_CONTRAST &&
          contrastLc(p.ring, p.card) >= MIN_RING_CONTRAST,
        `run ${i} ${m}: ring contrast too low (bg=${contrastLc(p.ring, p.background).toFixed(1)}, card=${contrastLc(p.ring, p.card).toFixed(1)})`,
      );
    }
  }
  assert.ok(sawLightDarkGray, "expected dark mode to generate lighter grays");
  assert.ok(sawNearBlack, "expected dark mode to still generate near-blacks");
});

test("destructive stays in red/crimson/vermilion range when escaping red primaries (never deep pink)", () => {
  const hueGap = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
  for (const h of [345, 355, 0, 5, 12, 20]) {
    for (const l of [25, 40, 52, 65]) {
      const primary = { h, s: 90, l };
      const primaryOk = oklch(css(primary));
      const { light, dark } = createThemeConfig(primary);
      for (const palette of [light, dark]) {
        const danger = oklch(css(palette.destructive));
        assert.ok(
          hueGap(primaryOk.h, danger.h) >= MIN_DANGER_HUE_GAP,
          `hue gap too small: primary=${primaryOk.h.toFixed(1)} danger=${danger.h.toFixed(1)}`,
        );
        assert.ok(
          hueGap(danger.h, 25) <= 35,
          `destructive drifted into pink: oklch hue=${danger.h.toFixed(1)}`,
        );
      }
    }
  }
});

test("theme export filenames use clean, safe timestamps without random hashes", () => {
  const t1 = new Date("2026-12-01T16:10:00Z");
  const t2 = new Date("2026-12-01T16:10:01Z");

  const nameA1 = themeExportFilename("Neon 0 / Test!", t1);
  const nameA2 = themeExportFilename("Neon 0 / Test!", t2);
  const nameB1 = themeExportFilename(undefined, t1);

  assert.equal(nameA1, "theme-neon-0-test-2026-12-01_16-10-00.css");
  assert.equal(nameA2, "theme-neon-0-test-2026-12-01_16-10-01.css");
  assert.equal(nameB1, "theme-2026-12-01_16-10-00.css");
  assert.notEqual(nameA1, nameA2);
  assert.notEqual(nameA1, nameB1);
});
