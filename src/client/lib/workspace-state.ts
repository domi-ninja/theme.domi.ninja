"use client";

import { backfillCharts } from "@/shared/create-theme-config";
import { appearanceSchema } from "@/shared/theme-appearance";
import { chartKeys, ThemeConfigSchema } from "@/shared/theme-config";
import { studioThemeSchema, type StudioTheme } from "@/shared/theme-links";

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
import { z } from "zod";

const slot = z.enum(["primary", "secondary", "accent"]);
const picker = z.object({
  id: z.number().int().nonnegative().safe(),
  mode: z.enum(["OKHCL", "HCL", "HSL", "RGB"]),
  expanded: z.boolean().optional(),
});
const pick = z.object({
  key: z.string(),
  color: z.object({
    l: z.number().min(0).max(1),
    c: z.number().min(0).max(0.4),
    h: z.number().min(0).max(360),
    a: z.number().min(0).max(1),
  }),
});
const date = z.string().date();
export const invoiceStatusFilter = z.enum([
  "All",
  "Paid",
  "Pending",
  "Unpaid",
  "Sent",
]);
const defaultInvoices = { status: invoiceStatusFilter.enum.All, page: 1 };
export const studioViewSchema = z.enum(["colors", "preview", "editor"]);
const preview = z.object({
  invoices: z
    .object({
      status: invoiceStatusFilter,
      page: z.number().int().positive().safe(),
    })
    .default(defaultInvoices),
  controls: z.record(z.string(), z.string()).default({}),
  mobile: studioViewSchema,
  accountTab: z.string(),
  functional: z.boolean(),
  performance: z.boolean(),
  username: z.string(),
  name: z.string(),
  from: date.nullable(),
  to: date.nullable(),
  month: date.nullable(),
  explore: z.string(),
});
const monthStart = startOfMonth(new Date());
export const previewAtom = atom<z.infer<typeof preview>>({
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
});
// Only named preview controls are shared. Passwords and payment details never enter this store.
export function usePreviewControl(key: string, fallback: string) {
  const [state, setState] = useAtom(previewAtom);
  return [
    state.controls[key] ?? fallback,
    (value: string) =>
      setState((p) => ({ ...p, controls: { ...p.controls, [key]: value } })),
  ] as const;
}
export const panelsAtom = atom<z.infer<typeof picker>[]>([
  { id: 0, mode: "OKHCL" },
  { id: 1, mode: "RGB" },
]);
export const slotAtom = atom<z.infer<typeof slot>>("primary");
export const contrastWarningsOpenAtom = atom(false);
const picks = z.record(ThemeConfigSchema.shape.light.keyof(), pick);
export const compactPickerModeAtom =
  atom<z.infer<typeof picker.shape.mode>>("RGB");
export const picksAtom = atom<z.infer<typeof picks>>({});
export const darkPicksAtom = atom<z.infer<typeof picks>>({});
export const workspaceSchema = z.object({
  version: z.literal(1),
  theme: studioThemeSchema,
  generateUnlinked: z.boolean().default(false),
  darkPicks: picks.optional(),
  history: z.array(studioThemeSchema).max(100),
  selected: z.string().nullable(),
  secondary: ThemeConfigSchema.shape.light.shape.secondary.nullable(),
  accent: ThemeConfigSchema.shape.light.shape.accent.nullable(),
  compactPickerMode: picker.shape.mode.default("RGB"),
  panels: z
    .array(picker)
    .refine((p) => new Set(p.map((x) => x.id)).size === p.length),
  slot,
  picks,
  preview: preview.extend({ appearance: appearanceSchema.optional() }),
  appearance: z.enum(["system", "light", "dark"]),
  contrastWarningsOpen: z.boolean().default(false),
});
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
    version: 1 as const,
    theme: shareableTheme(get(themeConfigAtom)),
    history: get(themeStackAtom).map(shareableTheme),
    selected: get(selectedThemeAtomId) ?? null,
    secondary: get(secondarySeedAtom),
    accent: get(accentSeedAtom),
    panels: get(panelsAtom),
    compactPickerMode: get(compactPickerModeAtom),
    slot: get(slotAtom),
    picks: get(picksAtom),
    darkPicks: get(darkPicksAtom),
    generateUnlinked: get(generateUnlinkedAtom),
    preview: get(previewAtom),
    contrastWarningsOpen: get(contrastWarningsOpenAtom),
  }),
  (_get, set, state: z.infer<typeof workspaceSchema>) => {
    const { appearance: legacyStyle, ...preview } = state.preview;
    const restoreStyle = (theme: StudioTheme) => ({
      ...theme,
      appearance: theme.appearance ?? legacyStyle,
    });
    set(themeConfigAtom, restoreStyle(state.theme));
    set(themeStackAtom, state.history.map(restoreStyle));
    set(selectedThemeAtomId, state.selected ?? undefined);
    set(secondarySeedAtom, state.secondary);
    set(accentSeedAtom, state.accent);
    set(panelsAtom, state.panels);
    set(compactPickerModeAtom, state.compactPickerMode);
    set(slotAtom, state.slot);
    set(picksAtom, state.picks);
    set(darkPicksAtom, state.darkPicks ?? state.picks);
    set(generateUnlinkedAtom, state.generateUnlinked);
    set(previewAtom, preview);
    set(contrastWarningsOpenAtom, state.contrastWarningsOpen);
  },
);
