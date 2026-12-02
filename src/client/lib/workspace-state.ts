"use client";

import { backfillCharts } from "@/shared/create-theme-config";
import { chartKeys } from "@/shared/theme-config";
import type { StudioTheme } from "@/shared/theme-links";
import {
  defaultPanels,
  workspaceSchema,
  type PickerModeState,
  type PickerPanelState,
  type PicksState,
  type SlotState,
  type WorkspaceState,
} from "@/shared/workspace-codec";

import { previewAtom } from "./preview-state";
import { selectedThemeAtomId } from "./use-selected-theme";
import {
  accentSeedAtom,
  generatedThemeAuditAtom,
  generateUnlinkedAtom,
  historyCoalesceAtom,
  secondarySeedAtom,
  themeConfigAtom,
  themeRedoStackAtom,
  themeStackAtom,
} from "./use-theme-config";
import { atom } from "jotai";

export { invoiceStatusFilter, studioViewSchema } from "@/shared/preview-state";
export { defaultPreview, previewAtom } from "./preview-state";
export { workspaceSchema };

export const panelsAtom = atom<PickerPanelState[]>(defaultPanels);
export const slotAtom = atom<SlotState>("primary");
export const showBothModesAtom = atom(false);
export const contrastWarningsOpenAtom = atom(false);
export const compactPickerModeAtom = atom<PickerModeState>("OKHCL");
export const picksAtom = atom<PicksState>({});
export const darkPicksAtom = atom<PicksState>({});

// Older gallery presets predate chart tokens. Give shared links the same chart
// colors as the preview before validating them on another device.
function shareableTheme(config: StudioTheme) {
  return {
    ...config,
    light: backfillCharts(config.light, [...chartKeys]),
    dark: backfillCharts(config.dark, [...chartKeys]),
  };
}
export const workspaceAtom = atom(
  (get) => ({
    theme: shareableTheme(get(themeConfigAtom)),
    selected: get(selectedThemeAtomId) ?? null,
    secondary: get(secondarySeedAtom),
    accent: get(accentSeedAtom),
    panels: get(panelsAtom),
    compactPickerMode: get(compactPickerModeAtom),
    slot: get(slotAtom),
    picks: get(picksAtom),
    darkPicks: get(darkPicksAtom),
    generateUnlinked: get(generateUnlinkedAtom),
    showBothModes: get(showBothModesAtom),
    preview: get(previewAtom),
    contrastWarningsOpen: get(contrastWarningsOpenAtom),
  }),
  (_get, set, state: WorkspaceState) => {
    const { appearance: legacyStyle, ...preview } = state.preview;
    const restoreStyle = (theme: StudioTheme) => ({
      ...theme,
      appearance: theme.appearance ?? legacyStyle,
    });
    set(generatedThemeAuditAtom, null);
    set(themeConfigAtom, restoreStyle(state.theme));
    set(themeRedoStackAtom, []);
    set(historyCoalesceAtom, null);
    if (state.history.length) {
      set(themeStackAtom, state.history.map(restoreStyle));
    }
    set(selectedThemeAtomId, state.selected ?? undefined);
    set(secondarySeedAtom, state.secondary);
    set(accentSeedAtom, state.accent);
    set(panelsAtom, state.panels);
    set(compactPickerModeAtom, state.compactPickerMode);
    set(slotAtom, state.slot);
    set(picksAtom, state.picks);
    set(darkPicksAtom, state.darkPicks ?? state.picks);
    set(generateUnlinkedAtom, state.generateUnlinked);
    set(showBothModesAtom, state.showBothModes);
    set(previewAtom, preview);
    set(contrastWarningsOpenAtom, state.contrastWarningsOpen);
  },
);
