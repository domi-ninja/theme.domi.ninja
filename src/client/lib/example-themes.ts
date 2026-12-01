import { paletteTargets } from "@/shared/contrast-audit";
import { createThemeConfig } from "@/shared/create-theme-config";
import {
  defaultAppearance,
  type ThemeAppearance,
} from "@/shared/theme-appearance";
import { repairThemeContrast } from "@/shared/theme-links";

import { colord } from "colord";

type ThemeRecipe = [string, string, string, Partial<ThemeAppearance>];

const codexRecipes: ThemeRecipe[] = [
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

const neonRecipes: ThemeRecipe[] = [
  // Electric cobalt and ice cyan
  [
    "#1d4ed8",
    "#dbeafe",
    "#7dd3fc",
    { radius: "0.25rem", borderWidth: "1px", shadow: "none" },
  ],
  // Acid chartreuse and charcoal
  [
    "#c4f82a",
    "#e5ebd5",
    "#a7f3d0",
    { radius: "0px", borderWidth: "2px", primaryOutline: true, shadow: "none" },
  ],
  // Hyper magenta and soft orchid
  ["#c01872", "#f3d9e9", "#fbcfe8", { radius: "1rem", shadow: "raised" }],
  // Laser teal and seafoam
  ["#0d6e6e", "#cceae8", "#99f6e4", { radius: "0.5rem", shadow: "soft" }],
  // Solar tangerine and apricot
  [
    "#c23a08",
    "#fde2cc",
    "#fed7aa",
    { radius: "0.75rem", secondaryOutline: true, shadow: "soft" },
  ],
  // Ultraviolet and periwinkle
  [
    "#5b21b6",
    "#e2d9f8",
    "#c4b5fd",
    { radius: "0.625rem", borderWidth: "2px", shadow: "raised" },
  ],
  // Signal yellow and warm slate
  [
    "#facc15",
    "#e7e5d8",
    "#fef08a",
    {
      radius: "0px",
      borderWidth: "2px",
      primaryOutline: true,
      secondaryOutline: true,
      shadow: "none",
    },
  ],
  // Emerald neon and mint
  [
    "#047857",
    "#d1fae5",
    "#86efac",
    { radius: "0.5rem", borderWidth: "0px", shadow: "raised" },
  ],
  // Crimson velvet and coral
  [
    "#b91c2c",
    "#f5d5d5",
    "#fecaca",
    { radius: "0.25rem", secondaryOutline: true, shadow: "none" },
  ],
  // Monochrome obsidian and silver
  [
    "#18181b",
    "#e4e4e7",
    "#d4d4d8",
    { radius: "2rem", borderWidth: "1px", shadow: "soft" },
  ],
];

function buildExamples(
  prefix: string,
  recipes: ThemeRecipe[],
  seedOffset: number,
  repairContrast = false,
) {
  return recipes.map(([primary, secondary, accent, style], index) => {
    // Keep the generated palettes reproducible across sessions.
    let seed = seedOffset + index + 1;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    const base = {
      ...createThemeConfig(
        colord(primary).toHsl(),
        colord(secondary).toHsl(),
        colord(accent).toHsl(),
        random,
      ),
      appearance: { ...defaultAppearance, ...style },
    };
    const config = repairContrast
      ? repairThemeContrast(
          base,
          (["light", "dark"] as const).map((mode) => ({
            mode,
            targets: paletteTargets(base[mode]),
          })),
        ).theme
      : base;
    return {
      name: `${prefix}-${index}`,
      config,
    };
  });
}

export const exampleThemes = [
  ...buildExamples("codex", codexRecipes, 0),
  ...buildExamples("neon", neonRecipes, 100, true),
];
