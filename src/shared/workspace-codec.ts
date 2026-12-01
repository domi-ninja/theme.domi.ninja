import { backfillCharts } from "@/shared/create-theme-config";
import {
  appearanceSchema,
  defaultAppearance,
  type ThemeAppearance,
} from "@/shared/theme-appearance";
import {
  chartKeys,
  ThemeConfigSchema,
  type Hsl,
  type Theme,
} from "@/shared/theme-config";
import {
  colorLinks,
  studioThemeSchema,
  type StudioTheme,
} from "@/shared/theme-links";

import { z } from "zod";

export const themeColorKeys = [
  "background",
  "foreground",
  "card",
  "cardForeground",
  "popover",
  "popoverForeground",
  "primary",
  "primaryForeground",
  "secondary",
  "secondaryForeground",
  "muted",
  "mutedForeground",
  "accent",
  "accentForeground",
  "destructive",
  "destructiveForeground",
  "border",
  "input",
  "ring",
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
  "success",
  "successForeground",
  "warning",
  "warningForeground",
  "info",
  "infoForeground",
] as const satisfies readonly (keyof Theme)[];

const slotSchema = z.enum(["primary", "secondary", "accent"]);
const pickerModeSchema = z.enum(["OKHCL", "HCL", "HSL", "RGB"]);
const pickerSchema = z.object({
  id: z.number().int().nonnegative().safe(),
  mode: pickerModeSchema,
  expanded: z.boolean().optional(),
});
const pickSchema = z.object({
  key: z.string(),
  color: z.object({
    l: z.number().min(0).max(1),
    c: z.number().min(0).max(0.4),
    h: z.number().min(0).max(360),
    a: z.number().min(0).max(1),
  }),
});
const picksSchema = z.record(ThemeConfigSchema.shape.light.keyof(), pickSchema);
const dateSchema = z.string().date();
export const invoiceStatusFilter = z.enum([
  "All",
  "Paid",
  "Pending",
  "Unpaid",
  "Sent",
]);
export const defaultInvoices = {
  status: invoiceStatusFilter.enum.All,
  page: 1,
};
export const studioViewSchema = z.enum(["colors", "preview", "editor"]);
export const previewSchema = z.object({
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
  from: dateSchema.nullable(),
  to: dateSchema.nullable(),
  month: dateSchema.nullable(),
  explore: z.string(),
});

export type PickerPanelState = z.infer<typeof pickerSchema>;
export type PicksState = z.infer<typeof picksSchema>;
export type PreviewState = z.infer<typeof previewSchema>;
export type SlotState = z.infer<typeof slotSchema>;
export type PickerModeState = z.infer<typeof pickerModeSchema>;

export const defaultPanels: PickerPanelState[] = [
  { id: 0, mode: "HSL" },
  { id: 1, mode: "OKHCL" },
];

export const workspaceSchema = z.object({
  version: z.literal(1),
  theme: studioThemeSchema,
  generateUnlinked: z.boolean().default(false),
  darkPicks: picksSchema.optional(),
  history: z.array(studioThemeSchema).max(100).default([]),
  selected: z.string().nullable(),
  secondary: ThemeConfigSchema.shape.light.shape.secondary.nullable(),
  accent: ThemeConfigSchema.shape.light.shape.accent.nullable(),
  compactPickerMode: pickerModeSchema.default("RGB"),
  panels: z
    .array(pickerSchema)
    .refine((p) => new Set(p.map((x) => x.id)).size === p.length),
  slot: slotSchema,
  picks: picksSchema,
  preview: previewSchema.extend({ appearance: appearanceSchema.optional() }),
  appearance: z.enum(["system", "light", "dark"]),
  showBothModes: z.boolean().default(false),
  contrastWarningsOpen: z.boolean().default(false),
});

export type WorkspaceState = z.infer<typeof workspaceSchema>;

const hslTupleSchema = z.tuple([z.number(), z.number(), z.number()]);

const compactWorkspaceSchema = z.object({
  v: z.literal(2),
  l: z.array(z.number()).length(themeColorKeys.length * 3),
  d: z.array(z.number()).length(themeColorKeys.length * 3),
  m: z.enum(["system", "light", "dark"]).optional(),
  b: z.boolean().optional(),
  a: appearanceSchema.partial().optional(),
  lk: studioThemeSchema.shape.linkedColors,
  lp: studioThemeSchema.shape.linkPreferences,
  u: z.boolean().optional(),
  s: z.string().optional(),
  sc: hslTupleSchema.optional(),
  ac: hslTupleSchema.optional(),
  cm: pickerModeSchema.optional(),
  pn: z
    .array(pickerSchema)
    .refine((p) => new Set(p.map((x) => x.id)).size === p.length)
    .optional(),
  sl: slotSchema.optional(),
  pk: picksSchema.optional(),
  dp: picksSchema.optional(),
  pv: previewSchema.partial().optional(),
  cw: z.boolean().optional(),
});

const round2 = (n: number) => Math.round(n * 100) / 100;
const round4 = (n: number) => Math.round(n * 10000) / 10000;

function packHsl(color: Hsl): [number, number, number] {
  return [round2(color.h), round2(color.s), round2(color.l)];
}

function unpackHsl([h, s, l]: readonly [number, number, number]): Hsl {
  return { h, s, l };
}

function packPalette(theme: Theme): number[] {
  const filled = backfillCharts(theme, [...chartKeys]);
  const out: number[] = [];
  for (const key of themeColorKeys) {
    const { h, s, l } = filled[key];
    out.push(round2(h), round2(s), round2(l));
  }
  return out;
}

function unpackPalette(values: number[]): Theme {
  const entries = themeColorKeys.map((key, index) => {
    const base = index * 3;
    return [
      key,
      { h: values[base]!, s: values[base + 1]!, l: values[base + 2]! },
    ] as const;
  });
  return Object.fromEntries(entries) as Theme;
}

function roundPicks(picks: PicksState): PicksState {
  const out: PicksState = {};
  for (const [key, value] of Object.entries(picks)) {
    out[key as keyof Theme] = {
      key: value.key,
      color: {
        l: round4(value.color.l),
        c: round4(value.color.c),
        h: round4(value.color.h),
        a: round4(value.color.a),
      },
    };
  }
  return out;
}

function sameJson(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function encodeWorkspacePayload(
  state: Omit<WorkspaceState, "version" | "history">,
  defaultPreview: PreviewState,
) {
  const light = unpackPalette(packPalette(state.theme.light));
  const dark = unpackPalette(packPalette(state.theme.dark));
  const payload: z.infer<typeof compactWorkspaceSchema> = {
    v: 2,
    l: packPalette(state.theme.light),
    d: packPalette(state.theme.dark),
  };

  if (state.appearance !== "system") payload.m = state.appearance;
  if (state.showBothModes) payload.b = true;

  const appearance = state.theme.appearance;
  if (appearance) {
    const diff: Partial<ThemeAppearance> = {};
    for (const key of Object.keys(
      defaultAppearance,
    ) as (keyof ThemeAppearance)[]) {
      if (appearance[key] !== defaultAppearance[key]) {
        (diff as Record<string, unknown>)[key] = appearance[key];
      }
    }
    if (Object.keys(diff).length) payload.a = diff;
  }

  const currentLinks = colorLinks({
    light,
    dark,
    linkedColors: state.theme.linkedColors,
  });
  const implicitLinks = colorLinks({ light, dark });
  if (!sameJson(currentLinks, implicitLinks)) payload.lk = currentLinks;

  if (
    state.theme.linkPreferences &&
    Object.keys(state.theme.linkPreferences).length
  ) {
    payload.lp = state.theme.linkPreferences;
  }

  if (state.generateUnlinked) payload.u = true;
  if (state.selected) payload.s = state.selected;
  if (state.secondary) payload.sc = packHsl(state.secondary);
  if (state.accent) payload.ac = packHsl(state.accent);
  if (state.compactPickerMode !== "RGB") payload.cm = state.compactPickerMode;
  if (!sameJson(state.panels, defaultPanels)) payload.pn = state.panels;
  if (state.slot !== "primary") payload.sl = state.slot;

  if (Object.keys(state.picks).length) payload.pk = roundPicks(state.picks);
  if (state.darkPicks && Object.keys(state.darkPicks).length) {
    payload.dp = roundPicks(state.darkPicks);
  }

  const previewDiff: Partial<PreviewState> = {};
  for (const key of Object.keys(defaultPreview) as (keyof PreviewState)[]) {
    if (!sameJson(state.preview[key], defaultPreview[key])) {
      (previewDiff as Record<string, unknown>)[key] = state.preview[key];
    }
  }
  if (Object.keys(previewDiff).length) payload.pv = previewDiff;

  if (state.contrastWarningsOpen) payload.cw = true;

  return payload;
}

export function decodeWorkspacePayload(
  raw: unknown,
  defaultPreview: PreviewState,
): WorkspaceState | undefined {
  const compact = compactWorkspaceSchema.safeParse(raw);
  if (compact.success) {
    const data = compact.data;
    const light = unpackPalette(data.l);
    const dark = unpackPalette(data.d);
    const theme: StudioTheme = {
      light,
      dark,
      appearance: { ...defaultAppearance, ...data.a },
      ...(data.lk ? { linkedColors: data.lk } : {}),
      ...(data.lp ? { linkPreferences: data.lp } : {}),
    };
    return {
      version: 1,
      theme,
      generateUnlinked: data.u ?? false,
      history: [],
      selected: data.s ?? null,
      secondary: data.sc ? unpackHsl(data.sc) : null,
      accent: data.ac ? unpackHsl(data.ac) : null,
      compactPickerMode: data.cm ?? "RGB",
      panels: data.pn ?? defaultPanels,
      slot: data.sl ?? "primary",
      picks: data.pk ?? {},
      darkPicks: data.dp ?? {},
      preview: { ...defaultPreview, ...data.pv },
      appearance: data.m ?? "system",
      showBothModes: data.b ?? false,
      contrastWarningsOpen: data.cw ?? false,
    };
  }

  const legacy = workspaceSchema.safeParse(raw);
  if (legacy.success) return legacy.data;
}
