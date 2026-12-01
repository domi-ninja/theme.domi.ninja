import assert from "node:assert/strict";
import test from "node:test";
import { gzipSync } from "node:zlib";

import { defaultAppearance } from "../src/shared/theme-appearance.ts";
import { randomStudioTheme } from "../src/shared/theme-links.ts";
import {
  decodeWorkspacePayload,
  defaultInvoices,
  defaultPanels,
  encodeWorkspacePayload,
} from "../src/shared/workspace-codec.ts";

const defaultPreview = {
  invoices: defaultInvoices,
  controls: {},
  mobile: "colors",
  accountTab: "account",
  functional: true,
  performance: false,
  username: "@jln dev",
  name: "Julian",
  from: "2026-12-08",
  to: "2026-12-12",
  month: "2026-12-01",
  explore: "shadcn",
};

test("default color pickers put HSL on the left and OKHCL on the right", () => {
  assert.deepEqual(
    defaultPanels.map((panel) => panel.mode),
    ["HSL", "OKHCL"],
  );
});

test("compact URL state omits undo history and defaults and stays small", () => {
  const theme = {
    ...randomStudioTheme("dark", false, undefined),
    appearance: defaultAppearance,
  };
  const payload = encodeWorkspacePayload(
    {
      theme,
      selected: null,
      secondary: null,
      accent: null,
      panels: defaultPanels,
      compactPickerMode: "RGB",
      slot: "primary",
      picks: {},
      darkPicks: {},
      generateUnlinked: false,
      showBothModes: false,
      preview: defaultPreview,
      appearance: "dark",
      contrastWarningsOpen: false,
    },
    defaultPreview,
  );

  assert.equal("history" in payload, false);
  assert.equal("b" in payload, false);
  const encoded = gzipSync(Buffer.from(JSON.stringify(payload)), {
    level: 9,
  }).toString("base64url");
  assert.ok(
    encoded.length < 900,
    `Expected compact URL hash < 900 chars, got ${encoded.length}`,
  );

  const decoded = decodeWorkspacePayload(payload, defaultPreview);
  assert.ok(decoded);
  assert.deepEqual(decoded.panels, defaultPanels);
  assert.equal(decoded.appearance, "dark");
  assert.equal(decoded.showBothModes, false);
  assert.equal(decoded.history.length, 0);
  assert.ok(
    Math.abs(decoded.theme.dark.background.l - theme.dark.background.l) < 0.02,
  );

  const splitPayload = encodeWorkspacePayload(
    {
      theme,
      selected: null,
      secondary: null,
      accent: null,
      panels: defaultPanels,
      compactPickerMode: "RGB",
      slot: "primary",
      picks: {},
      darkPicks: {},
      generateUnlinked: false,
      showBothModes: true,
      preview: { ...defaultPreview, mobile: "customize" },
      appearance: "dark",
      contrastWarningsOpen: false,
    },
    defaultPreview,
  );
  assert.equal(splitPayload.b, true);
  const split = decodeWorkspacePayload(splitPayload, defaultPreview);
  assert.equal(split?.showBothModes, true);
  assert.equal(split?.preview.mobile, "customize");
});

test("legacy v1 URL payloads still decode cleanly", () => {
  const theme = {
    ...randomStudioTheme("light", true, undefined),
    appearance: defaultAppearance,
  };
  const decoded = decodeWorkspacePayload(
    {
      version: 1,
      theme,
      history: [theme],
      selected: null,
      secondary: null,
      accent: null,
      panels: [{ id: 0, mode: "OKHCL" }],
      compactPickerMode: "RGB",
      slot: "primary",
      picks: {},
      darkPicks: {},
      generateUnlinked: true,
      preview: defaultPreview,
      appearance: "light",
      contrastWarningsOpen: false,
    },
    defaultPreview,
  );
  assert.ok(decoded);
  assert.equal(decoded.generateUnlinked, true);
  assert.equal(decoded.history.length, 1);
  assert.deepEqual(decoded.panels, [{ id: 0, mode: "OKHCL" }]);
});
