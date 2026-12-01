import { APCA_ENHANCED_MIN, contrastLc } from "@/shared/contrast-audit";

import { type Colord } from "colord";

const toHsl = (color: Colord) => {
  const { h, s, l } = color.toHsl();
  return { h, s, l };
};

export const createContrast = (color: Colord) => {
  const surface = toHsl(color);
  const darken =
    contrastLc({ h: 0, s: 0, l: 0 }, surface) >
    contrastLc({ h: 0, s: 0, l: 100 }, surface);
  let opposite = color;

  let i = 0;
  while (contrastLc(toHsl(opposite), surface) < APCA_ENHANCED_MIN) {
    opposite = darken ? opposite.darken(0.2) : opposite.lighten(0.2);
    if (i++ > 10) break;
  }
  return opposite;
};
