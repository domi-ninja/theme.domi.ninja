"use client";

import { useRef, useState } from "react";

import type { RenderedIssue } from "@/client/lib/rendered-contrast";
import {
  contrastWarningsOpenAtom,
  previewAtom,
} from "@/client/lib/workspace-state";
import type { Target } from "@/shared/contrast-audit";
import type { ThemeConfig } from "@/shared/theme-config";

import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "./ui/dialog";
import { atom, useAtom, useSetAtom } from "jotai";
import { ChevronRight, Contrast } from "lucide-react";

// The preview owns both audits. Render their controls in the theme toolbar.
export const contrastControlsHostAtom = atom<HTMLDivElement | null>(null);

type WarningGroup = {
  mode: keyof ThemeConfig;
  status: "checking" | "unavailable" | "complete";
  paletteWarnings: { target: Target; lc: number }[];
  issues: RenderedIssue[];
};

export function ContrastWarningsDialog({ groups }: { groups: WarningGroup[] }) {
  const [open, setOpen] = useAtom(contrastWarningsOpenAtom);
  const setPreview = useSetAtom(previewAtom);
  const selectedElement = useRef<HTMLElement | undefined>(undefined);
  const title = useRef<HTMLHeadingElement>(null);
  const [showDetails, setShowDetails] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="h-auto min-h-11 w-full justify-start gap-2 whitespace-normal px-2 py-1"
        >
          <Contrast
            aria-hidden="true"
            className="hidden size-4 shrink-0 sm:block"
          />
          <span className="flex flex-wrap items-baseline gap-x-2 text-left">
            Contrast warnings
            <span className="text-xs font-normal tabular-nums">
              {groups
                .map((g) => {
                  const count = g.issues.length + g.paletteWarnings.length;
                  const value =
                    g.status === "complete"
                      ? count
                      : g.status === "checking"
                        ? count
                          ? count + "…"
                          : "…"
                        : "unavailable";
                  return (g.mode === "light" ? "Light " : "Dark ") + value;
                })
                .join(" · ")}
            </span>
          </span>
          <ChevronRight
            aria-hidden="true"
            className="ml-auto hidden size-4 shrink-0 sm:block"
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
        {groups.some(
          (group) => group.issues.length || group.paletteWarnings.length,
        ) && (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showDetails}
              onChange={(event) => setShowDetails(event.target.checked)}
            />
            Show contrast details
          </label>
        )}
        <div className="grid min-h-0 gap-4 overflow-y-auto overscroll-contain break-words text-sm">
          {groups.map(({ mode, status, paletteWarnings, issues }) => (
            <section key={mode} data-audit-status={status}>
              <h3 className="mb-2 font-semibold capitalize">{mode} mode</h3>
              {status === "checking" && <p role="status">Checking…</p>}
              {status === "unavailable" && (
                <p role="status">Check unavailable.</p>
              )}
              {status === "complete" &&
                !paletteWarnings.length &&
                !issues.length && <p>No warnings.</p>}
              <ul className="grid gap-2 tabular-nums">
                {paletteWarnings.map(({ target, lc }) => (
                  <li key={target.ink + ":" + target.surfaceToken}>
                    {target.ink
                      .replace(/Foreground$/, "")
                      .replace(/^./, (c) => c.toUpperCase())}{" "}
                    text
                    {target.ink === "destructiveForeground" &&
                      ` on ${target.surfaceToken}`}{" "}
                    · Low contrast
                    {showDetails &&
                      ` · Lc ${lc.toFixed(1)} (needs Lc ${target.minLc})`}
                  </li>
                ))}
                {issues.map((issue) => {
                  const label = issue.label.replace(/\s+/g, " ").trim();
                  const name =
                    !showDetails && label.length > 52
                      ? label.slice(0, 51).trimEnd() + "…"
                      : label;
                  const text = name + " · Low contrast";
                  return (
                    <li key={issue.node}>
                      {issue.element ? (
                        <button
                          type="button"
                          className="text-left underline"
                          onClick={() => {
                            selectedElement.current = issue.element;
                            setPreview((preview) =>
                              preview.mobile === "preview"
                                ? preview
                                : { ...preview, mobile: "preview" },
                            );
                            setOpen(false);
                          }}
                        >
                          {text}
                        </button>
                      ) : (
                        text
                      )}
                      {showDetails && ` · ${issue.contrast}`}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
