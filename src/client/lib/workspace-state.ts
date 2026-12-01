"use client";

import { backfillCharts } from "@/shared/create-theme-config";
import { chartKeys } from "@/shared/theme-config";
import type { StudioTheme } from "@/shared/theme-links";
import {
  defaultInvoices,
  defaultPanels,
  invoiceStatusFilter,
  studioViewSchema,
  workspaceSchema,
  type PickerModeState,
  type PickerPanelState,
  type PicksState,
  type PreviewState,
  type SlotState,
  type WorkspaceState,
} from "@/shared/workspace-codec";

import { selectedThemeAtomId } from "./use-selected-theme";
import {
  accentSeedAtom,
  generateUnlinkedAtom,
  secondarySeedAtom,
  themeConfigAtom,
  themeStackAtom,
} from "./use-theme-config";
import { addDays, format, startOfMonth } from "date-fns";
import { atom, useAtom } from "jotai";

export { invoiceStatusFilter, studioViewSchema, workspaceSchema };

const monthStart = startOfMonth(new Date());
export const defaultPreview: PreviewState = {
  invoices: defaultInvoices,
  controls: {},
  mobile: "colors",
  accountTab: "account",
  functional: true,
  performance: false,
  username: "@jln dev",
  name: "Julian",
  from: format(addDays(monthStart, 7), "yyyy-MM-dd"),
  to: format(addDays(monthStart, 11), "yyyy-MM-dd"),
  month: format(monthStart, "yyyy-MM-dd"),
  explore: "shadcn",
};
export const previewAtom = atom<PreviewState>(defaultPreview);
// Only named preview controls are shared. Passwords and payment details never enter this store.
export function usePreviewControl(key: string, fallback: string) {
  const [state, setState] = useAtom(previewAtom);
  return [
    state.controls[key] ?? fallback,
    (value: string) =>
      setState((p) => ({ ...p, controls: { ...p.controls, [key]: value } })),
  ] as const;
}
export const panelsAtom = atom<PickerPanelState[]>(defaultPanels);
export const slotAtom = atom<SlotState>("primary");
export const showBothModesAtom = atom(false);
export const contrastWarningsOpenAtom = atom(false);
export const compactPickerModeAtom = atom<PickerModeState>("RGB");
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
    set(themeConfigAtom, restoreStyle(state.theme));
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
