import assert from "node:assert/strict";
import test from "node:test";

import { assess, measure, repairInk } from "../src/shared/contrast-audit.ts";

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
