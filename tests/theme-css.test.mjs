import assert from "node:assert/strict";
import test from "node:test";

import { exampleThemes } from "../src/client/lib/example-themes.ts";
import {
  APCA_ENHANCED_MIN,
  assess,
  contrastLc,
  paletteTargets,
} from "../src/shared/contrast-audit.ts";
import { appearanceSchema } from "../src/shared/theme-appearance.ts";
import { configToCss, cssToTheme } from "../src/shared/theme-css.ts";
import {
  generateStudioTheme,
  randomStudioTheme,
} from "../src/shared/theme-links.ts";

test("example themes round-trip their component options and both palettes through CSS", () => {
  for (const { config } of exampleThemes) {
    const parsed = cssToTheme(configToCss(config));
    assert.deepEqual(parsed.errors, []);
    assert.deepEqual(parsed.appearance, config.appearance);
    for (const mode of ["light", "dark"]) {
      assert.deepEqual(
        new Set(Object.keys(parsed[mode])),
        new Set(Object.keys(config[mode])),
      );
      const original = config[mode].primary;
      const imported = parsed[mode].primary;
      assert.ok(Math.abs(original.h - imported.h) < 0.01);
      assert.ok(Math.abs(original.s - imported.s) < 0.01);
      assert.ok(Math.abs(original.l - imported.l) < 0.01);
    }
  }
});

test("CSS import separates light and dark, accepts legacy HSL, and reports invalid values", () => {
  const valid = cssToTheme(`@import "tailwindcss";
    :root { --radius: 10px; --primary: 275 54% 60%; }
    @layer base {
    .dark { --primary: #123456; }
  }`);
  assert.deepEqual(valid.errors, []);
  assert.deepEqual(valid.appearance, { radius: "0.625rem" });
  assert.deepEqual(valid.light.primary, { h: 275, s: 54, l: 60 });
  assert.equal(valid.dark.primary.h, 210);

  const invalid = cssToTheme(
    ":root { --studio-card-shadow: blurry; --primary: invalid; }",
  );
  assert.deepEqual(invalid.errors, ["--primary", "--studio-card-shadow"]);
  assert.equal(
    cssToTheme(":root { --primary: red; } .dark { --primary: blue;").balanced,
    false,
  );
});

test("generate keeps the existing style and randomize includes a valid style", () => {
  const { config } = exampleThemes[5];
  const generated = generateStudioTheme(config, "light", false, false, false);
  assert.deepEqual(generated.appearance, config.appearance);
  assert.ok(
    appearanceSchema.safeParse(randomStudioTheme("light", false).appearance)
      .success,
  );
});

test("filled button outlines use semantic inks and the outline variant uses the input border", () => {
  const { config } = exampleThemes[0];
  const css = configToCss({
    ...config,
    appearance: {
      ...config.appearance,
      primaryOutline: true,
      secondaryOutline: true,
    },
  });
  for (const variant of [
    "primary",
    "secondary",
    "success",
    "warning",
    "info",
    "destructive",
  ]) {
    assert.ok(
      css.includes(
        `color-mix(in oklab, var(--${variant}) 72%, var(--${variant}-foreground))`,
      ),
    );
  }
  assert.match(
    css,
    /\.preview-outline-button \{ border: \d+px solid var\(--input\);/,
  );
  assert.doesNotMatch(css, /solid var\(--foreground\)/);
  assert.match(
    css,
    /\[data-slot="button"\]\[data-variant="destructive"\] \{ color: var\(--destructive-foreground\); \}/,
  );
  assert.doesNotMatch(css, /--destructive-on-fill/);
});

test("import uses the winning theme declarations in each mode", () => {
  const parsed = cssToTheme(`
    :root {
      --radius: 10px !important;
      --primary: red !important;
      --secondary: green;
    }
    :root {
      --radius: 1rem;
      --primary: blue ! IMPORTANT;
      --primary: green;
      --secondary: red;
    }
    .dark { --primary: red; }
  `);
  assert.deepEqual(parsed.errors, []);
  assert.equal(parsed.appearance.radius, "0.625rem");
  assert.equal(parsed.light.primary.h, 240);
  assert.equal(parsed.light.secondary.h, 0);
  assert.equal(parsed.dark.primary.h, 0);
});

test("neon-0 through neon-9 example themes exist and pass APCA contrast in both modes", () => {
  const neon = exampleThemes.filter((item) => item.name.startsWith("neon-"));
  assert.deepEqual(
    neon.map((item) => item.name),
    Array.from({ length: 10 }, (_, i) => `neon-${i}`),
  );
  for (const { name, config } of neon) {
    for (const mode of ["light", "dark"]) {
      for (const target of paletteTargets(config[mode])) {
        const { passes, lc } = assess(config[mode][target.ink], target);
        assert.ok(
          passes,
          `${name} ${mode} ${target.ink} on ${target.surfaceToken} Lc=${lc.toFixed(1)}`,
        );
      }
      assert.ok(
        contrastLc(config[mode].primaryForeground, config[mode].primary) >=
          APCA_ENHANCED_MIN,
        `${name} ${mode} primary contrast below Lc ${APCA_ENHANCED_MIN}`,
      );
    }
  }
});
