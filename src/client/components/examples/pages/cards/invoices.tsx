"use client";

import { Badge, type BadgeProps } from "@/client/components/customizable/badge";
import { Button } from "@/client/components/customizable/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/client/components/customizable/card";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/client/components/customizable/table";
import { invoiceStatusFilter, previewAtom } from "@/client/lib/preview-state";

import { useAtom } from "jotai";
import { ChevronLeft, ChevronRight } from "lucide-react";

const variants = {
  Paid: "success",
  Pending: "warning",
  Unpaid: "destructive",
  Sent: "info",
} satisfies Record<
  Exclude<keyof typeof invoiceStatusFilter.enum, "All">,
  NonNullable<BadgeProps["variant"]>
>;

const invoices = [
  { id: "INV001", status: "Paid", amount: 250, method: "Credit Card" },
  { id: "INV002", status: "Pending", amount: 150, method: "PayPal" },
  { id: "INV003", status: "Unpaid", amount: 350, method: "Bank Transfer" },
  { id: "INV004", status: "Paid", amount: 450, method: "Credit Card" },
  { id: "INV005", status: "Sent", amount: 550, method: "PayPal" },
  { id: "INV006", status: "Pending", amount: 200, method: "Bank Transfer" },
] as const;
const pageSize = 3;
const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export function Invoices() {
  const [
    {
      invoices: { status, page: selectedPage },
    },
    setPreview,
  ] = useAtom(previewAtom);
  const filtered = invoices.filter(
    (invoice) => status === "All" || invoice.status === status,
  );
  const pages = Math.ceil(filtered.length / pageSize);
  const page = Math.min(selectedPage, pages);
  const start = (page - 1) * pageSize;
  function changePage(page: number) {
    setPreview((p) => ({ ...p, invoices: { ...p.invoices, page } }));
  }
  return (
    <Card role="region" aria-label="Invoices" className="min-w-0 @container">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 p-4">
        <CardTitle>Invoices</CardTitle>
        <label className="flex items-center gap-2 text-sm">
          Status
          <select
            value={status}
            className="h-9 rounded-md border border-input bg-background px-2 text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            onChange={(e) => {
              const result = invoiceStatusFilter.safeParse(e.target.value);
              if (result.success)
                setPreview((p) => ({
                  ...p,
                  invoices: { status: result.data, page: 1 },
                }));
            }}
          >
            {invoiceStatusFilter.options.map((value) => (
              <option key={value} value={value}>
                {value === "All" ? "All statuses" : value}
              </option>
            ))}
          </select>
        </label>
      </CardHeader>
      <CardContent className="px-3 pb-3">
        <Table aria-label="Invoices">
          <TableHeader>
            <TableRow>
              <TableHead className="h-9 px-1.5">Invoice</TableHead>
              <TableHead className="h-9 px-1.5">Status</TableHead>
              <TableHead className="hidden h-9 px-1.5 @md:table-cell">
                Method
              </TableHead>
              <TableHead className="h-9 px-1.5 text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.slice(start, start + pageSize).map((invoice) => (
              <TableRow key={invoice.id}>
                <TableCell className="px-1.5 py-2 font-medium">
                  {invoice.id}
                  <span className="block text-xs font-normal text-muted-foreground @md:hidden">
                    {invoice.method}
                  </span>
                </TableCell>
                <TableCell className="px-1.5 py-2">
                  <Badge variant={variants[invoice.status]}>
                    {invoice.status}
                  </Badge>
                </TableCell>
                <TableCell className="hidden px-1.5 py-2 @md:table-cell">
                  {invoice.method}
                </TableCell>
                <TableCell className="px-1.5 py-2 text-right tabular-nums">
                  {currency.format(invoice.amount)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell className="px-1.5 py-2" colSpan={2}>
                {status === "All" ? "Total" : "Filtered total"}
              </TableCell>
              <TableCell className="hidden @md:table-cell" />
              <TableCell className="px-1.5 py-2 text-right tabular-nums">
                {currency.format(
                  filtered.reduce((sum, invoice) => sum + invoice.amount, 0),
                )}
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
        <nav
          aria-label="Invoice pages"
          className="mt-3 flex items-center justify-between gap-2"
        >
          <span role="status" className="px-1.5 text-xs tabular-nums">
            Page {page} of {pages}
          </span>
          <div className="flex gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Previous invoice page"
              disabled={page <= 1}
              onClick={() => changePage(page - 1)}
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Next invoice page"
              disabled={page >= pages}
              onClick={() => changePage(page + 1)}
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </nav>
      </CardContent>
    </Card>
  );
}
