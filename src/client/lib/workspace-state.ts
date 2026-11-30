"use client";

import { ThemeConfigSchema } from "@/shared/theme-config";

import { selectedThemeAtomId } from "./use-selected-theme";
import {
  accentSeedAtom,
  secondarySeedAtom,
  themeConfigAtom,
  themeStackAtom,
} from "./use-theme-config";
import { addDays, format, startOfMonth } from "date-fns";
import { atom } from "jotai";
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
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const preview = z.object({
  mobile: z.enum(["colors", "preview"]),
  tab: z.string(),
  chart: z.string(),
  accountTab: z.string(),
  functional: z.boolean(),
  performance: z.boolean(),
  username: z.string(),
  name: z.string(),
  from: date.nullable(),
  to: date.nullable(),
  month: date.nullable(),
  chartMonth: z.string(),
  chartDays: z.string(),
  barSeries: z.enum(["desktop", "mobile"]),
  lineSeries: z.enum(["desktop", "mobile"]),
  explore: z.string(),
  sort: z.enum(["createdAt", "stars"]),
  query: z.string(),
});
const monthStart = startOfMonth(new Date());
export const previewAtom = atom<z.infer<typeof preview>>({
  mobile: "colors",
  tab: "components",
  chart: "area-chart",
  accountTab: "account",
  functional: true,
  performance: false,
  username: "@jln dev",
  name: "Julian",
  from: format(addDays(monthStart, 7), "yyyy-MM-dd"),
  to: format(addDays(monthStart, 11), "yyyy-MM-dd"),
  month: format(monthStart, "yyyy-MM-dd"),
  chartMonth: "january",
  chartDays: "90d",
  barSeries: "desktop",
  lineSeries: "desktop",
  explore: "community",
  sort: "createdAt",
  query: "",
});
export const panelsAtom = atom<z.infer<typeof picker>[]>([
  { id: 0, mode: "OKHCL" },
  { id: 1, mode: "RGB" },
]);
export const slotAtom = atom<z.infer<typeof slot>>("primary");
const picks = z.record(slot, pick);
export const picksAtom = atom<z.infer<typeof picks>>({});
export const workspaceSchema = z.object({
  version: z.literal(1),
  theme: ThemeConfigSchema,
  history: z.array(ThemeConfigSchema).max(100),
  selected: z.string().nullable(),
  secondary: ThemeConfigSchema.shape.light.shape.secondary.nullable(),
  accent: ThemeConfigSchema.shape.light.shape.accent.nullable(),
  panels: z
    .array(picker)
    .refine((p) => new Set(p.map((x) => x.id)).size === p.length),
  slot,
  picks,
  preview,
  appearance: z.enum(["system", "light", "dark"]),
});
export const workspaceAtom = atom(
  (get) => ({
    version: 1 as const,
    theme: get(themeConfigAtom),
    history: get(themeStackAtom),
    selected: get(selectedThemeAtomId) ?? null,
    secondary: get(secondarySeedAtom),
    accent: get(accentSeedAtom),
    panels: get(panelsAtom),
    slot: get(slotAtom),
    picks: get(picksAtom),
    preview: get(previewAtom),
  }),
  (_get, set, state: z.infer<typeof workspaceSchema>) => {
    set(themeConfigAtom, state.theme);
    set(themeStackAtom, state.history);
    set(selectedThemeAtomId, state.selected ?? undefined);
    set(secondarySeedAtom, state.secondary);
    set(accentSeedAtom, state.accent);
    set(panelsAtom, state.panels);
    set(slotAtom, state.slot);
    set(picksAtom, state.picks);
    set(previewAtom, state.preview);
  },
);
