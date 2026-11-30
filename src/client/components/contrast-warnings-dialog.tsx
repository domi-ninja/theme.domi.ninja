"use client";

import { useRef } from "react";

import type { RenderedIssue } from "@/client/lib/rendered-contrast";
import { contrastWarningsOpenAtom } from "@/client/lib/workspace-state";
import type { Target } from "@/shared/contrast-audit";
import type { ThemeConfig } from "@/shared/theme-config";

import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "./ui/dialog";
import { atom, useAtom } from "jotai";
import { ChevronRight, Contrast } from "lucide-react";

// The preview owns both audits. Render their controls beside the generator.
export const contrastControlsHostAtom = atom<HTMLDivElement | null>(null);

type WarningGroup = {
  mode: keyof ThemeConfig;
  status: "checking" | "unavailable" | "complete";
  paletteWarnings: { target: Target; ratio: number; lc: number }[];
  issues: RenderedIssue[];
};

export function ContrastWarningsDialog({ groups }: { groups: WarningGroup[] }) {
  const [open, setOpen] = useAtom(contrastWarningsOpenAtom);
  const selectedElement = useRef<HTMLElement | undefined>(undefined);
  const title = useRef<HTMLHeadingElement>(null);
  const count = groups.reduce(
    (total, g) => total + g.paletteWarnings.length + g.issues.length,
    0,
  );
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="min-h-11 w-full justify-start gap-2"
        >
          <Contrast aria-hidden="true" className="size-4 shrink-0" />
          {count
            ? count === 1
              ? "1 contrast warning"
              : `${count} contrast warnings`
            : groups.some((g) => g.status === "checking")
              ? "Checking contrast…"
              : groups.some((g) => g.status === "unavailable")
                ? "Contrast check unavailable"
                : "0 contrast warnings"}
          <ChevronRight
            aria-hidden="true"
            className="ml-auto size-4 shrink-0"
          />
        </Button>
      </DialogTrigger>
      <DialogContent
        data-contrast-dialog
        aria-describedby={undefined}
        className="flex max-h-[85dvh] w-[calc(100%-2rem)] min-w-0 flex-col rounded-lg"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          title.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          const el = selectedElement.current;
          selectedElement.current = undefined;
          if (!el?.isConnected || !el.getClientRects().length) return;
          event.preventDefault();
          if (el.tabIndex < 0 && !el.hasAttribute("tabindex")) el.tabIndex = -1;
          el.focus({ preventScroll: true });
          el.scrollIntoView({ block: "center" });
        }}
      >
        <DialogTitle tabIndex={-1} ref={title} className="pr-6">
          Contrast warnings
        </DialogTitle>
        <div className="grid min-h-0 gap-4 overflow-y-auto overscroll-contain break-words text-sm">
          {groups.map(({ mode, status, paletteWarnings, issues }) => (
            <section key={mode} data-audit-status={status}>
              <h3 className="mb-2 font-semibold capitalize">{mode} mode</h3>
              {status === "checking" && (
                <p role="status">Checking rendered contrast…</p>
              )}
              {status === "unavailable" && (
                <p role="status">Rendered contrast check unavailable.</p>
              )}
              {status === "complete" &&
                !paletteWarnings.length &&
                !issues.length && <p>No contrast warnings.</p>}
              <ul className="grid gap-2 tabular-nums">
                {paletteWarnings.map(({ target, ratio, lc }) => (
                  <li key={target.ink}>
                    {target.ink} · {ratio.toFixed(2)}:1 (target{" "}
                    {Number(target.ratio.toFixed(2))}:1) · APCA Lc{" "}
                    {lc.toFixed(0)} (target |Lc| ≥ {target.lc})
                  </li>
                ))}
                {issues.map((issue, index) => (
                  <li key={index}>
                    {issue.element ? (
                      <button
                        type="button"
                        className="text-left underline"
                        onClick={() => {
                          selectedElement.current = issue.element;
                          setOpen(false);
                        }}
                      >
                        {issue.label}
                      </button>
                    ) : (
                      issue.label
                    )}{" "}
                    — {issue.reason}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
