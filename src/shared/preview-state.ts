import { z } from "zod";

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
export const studioViewSchema = z.enum([
  "colors",
  "customize",
  "preview",
  "editor",
]);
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

export type PreviewState = z.infer<typeof previewSchema>;
