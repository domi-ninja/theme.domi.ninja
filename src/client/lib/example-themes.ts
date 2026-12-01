import { createThemeConfig } from "@/shared/create-theme-config";
import {
  defaultAppearance,
  type ThemeAppearance,
} from "@/shared/theme-appearance";

import { colord } from "colord";

const recipes: [string, string, string, Partial<ThemeAppearance>][] = [
  // Ink and parchment
  ["#252422", "#e4d7bf", "#eac270", { radius: "0px", shadow: "none" }],
  // Mint and evergreen
  ["#168361", "#c2e6d3", "#b3e6a0", { radius: "0.75rem" }],
  // Lavender and periwinkle
  ["#7854ce", "#d8cbf4", "#aebff5", { radius: "1rem", shadow: "raised" }],
  // Terracotta and blush
  ["#a3482c", "#f2d8ca", "#f5baab", { secondaryOutline: true }],
  // Ocean blue and sea glass
  ["#176493", "#b5dce7", "#98dfd1", { radius: "0.25rem" }],
  // Graphite and acid lime
  [
    "#c8ee46",
    "#dce4c7",
    "#d6f481",
    { radius: "0px", borderWidth: "2px", shadow: "none" },
  ],
  // Plum and rose
  ["#9e3979", "#ebd1e5", "#f8b8cf", { radius: "2rem", shadow: "raised" }],
  // Amber and honey
  [
    "#f0ab39",
    "#f3ddb0",
    "#fbe38a",
    { primaryOutline: true, radius: "0.75rem" },
  ],
  // Denim and coral
  [
    "#254a88",
    "#bbcdf2",
    "#fac6ad",
    { primaryOutline: true, secondaryOutline: true, borderWidth: "2px" },
  ],
  // Steel and ice
  [
    "#4a586d",
    "#d7e1eb",
    "#c8e8f4",
    { radius: "0.25rem", borderWidth: "0px", shadow: "raised" },
  ],
];

export const exampleThemes = recipes.map(
  ([primary, secondary, accent, style], index) => {
    // Keep the generated palettes reproducible across sessions.
    let seed = index + 1;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    return {
      name: "codex-" + index,
      config: {
        ...createThemeConfig(
          colord(primary).toHsl(),
          colord(secondary).toHsl(),
          colord(accent).toHsl(),
          random,
        ),
        appearance: { ...defaultAppearance, ...style },
      },
    };
  },
);
