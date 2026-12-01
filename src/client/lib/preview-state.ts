"use client";

import { defaultInvoices, type PreviewState } from "@/shared/preview-state";

import { addDays, format, startOfMonth } from "date-fns";
import { atom, useAtom } from "jotai";

export { invoiceStatusFilter } from "@/shared/preview-state";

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
