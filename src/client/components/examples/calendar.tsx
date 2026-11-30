"use client";

import { Calendar } from "@/client/components/customizable/calendar";
import { previewAtom } from "@/client/lib/workspace-state";

import { format, parseISO } from "date-fns";
import { useAtom } from "jotai";

export function CalendarDemo() {
  const [preview, setPreview] = useAtom(previewAtom);
  return (
    <Calendar
      mode="range"
      month={preview.month ? parseISO(preview.month) : undefined}
      onMonthChange={(m) =>
        setPreview((p) => ({ ...p, month: format(m, "yyyy-MM-dd") }))
      }
      selected={
        preview.from
          ? {
              from: parseISO(preview.from),
              to: preview.to ? parseISO(preview.to) : undefined,
            }
          : undefined
      }
      onSelect={(range) =>
        setPreview((p) => ({
          ...p,
          from: range?.from ? format(range.from, "yyyy-MM-dd") : null,
          to: range?.to ? format(range.to, "yyyy-MM-dd") : null,
        }))
      }
      className="rounded-md border shadow"
    />
  );
}
