"use client";

import { useRef, useState } from "react";

import type { RenderedIssue } from "@/client/lib/rendered-contrast";
import {
  contrastWarningsOpenAtom,
  previewAtom,
} from "@/client/lib/workspace-state";
import type { Target } from "@/shared/contrast-audit";
import type { ThemeConfig } from "@/shared/theme-config";
import type { ContrastDiagnostic, StudioTheme } from "@/shared/theme-links";

import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "./ui/dialog";
import { atom, useAtom, useSetAtom } from "jotai";
import { ChevronRight, Contrast } from "lucide-react";
import { toast } from "sonner";

// The preview owns both audits. Render their controls in the theme toolbar.
export const contrastControlsHostAtom = atom<HTMLDivElement | null>(null);

type WarningGroup = {
  mode: keyof ThemeConfig;
  status: "checking" | "unavailable" | "complete";
  paletteWarnings: { target: Target; lc: number }[];
  issues: RenderedIssue[];
};

export type ContrastReport = {
  conflicts: ContrastDiagnostic[];
  components: { mode: keyof ThemeConfig; node: string; contrast: string }[];
  stalled?: {
    reason: "cycle" | "pass-limit";
    passes: number;
    current: Pick<StudioTheme, "light" | "dark" | "linkedColors">;
    attempted: Pick<StudioTheme, "light" | "dark" | "linkedColors">;
  };
};

function tokenLabel(token: string) {
  return token.replace(/[A-Z]/g, (letter) => " " + letter.toLowerCase());
}

export function ContrastWarningsDialog({
  groups,
  diagnostic,
  rerolling = false,
}: {
  groups: WarningGroup[];
  diagnostic?: ContrastReport;
  rerolling?: boolean;
}) {
  const [open, setOpen] = useAtom(contrastWarningsOpenAtom);
  const setPreview = useSetAtom(previewAtom);
  const selectedElement = useRef<HTMLElement | undefined>(undefined);
  const title = useRef<HTMLHeadingElement>(null);
  const [showDetails, setShowDetails] = useState(false);
  const blocked =
    diagnostic &&
    (diagnostic.stalled ||
      diagnostic.components.length > 0 ||
      diagnostic.conflicts.some(({ reason }) => reason !== "unlinked"));
  const repairStatus = rerolling
    ? "Rerolling low-contrast colors…"
    : blocked
      ? "Contrast repair blocked"
      : diagnostic
        ? "Colors unlinked for contrast"
        : "";
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <span className="sr-only" role="status">
        {repairStatus}
      </span>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="h-auto min-h-11 w-full justify-start gap-2 whitespace-normal px-2 py-1 lg:min-h-9"
        >
          <Contrast
            aria-hidden="true"
            className="hidden size-4 shrink-0 sm:block"
          />
          <span className="flex flex-wrap items-baseline gap-x-2 text-left">
            Contrast warnings
            {repairStatus && (
              <span className="font-semibold">{repairStatus}</span>
            )}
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
        {(diagnostic ||
          groups.some(
            (group) => group.issues.length || group.paletteWarnings.length,
          )) && (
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
          {diagnostic && (
            <section
              aria-label="Contrast repair"
              className="grid gap-2 rounded-md border p-2"
            >
              {diagnostic.conflicts.map(({ ink, reason, checks }) => (
                <div key={ink + reason + checks[0]?.mode}>
                  <p>
                    <strong className="capitalize">{tokenLabel(ink)}</strong>{" "}
                    {reason === "unlinked"
                      ? "was unlinked so each mode can meet contrast."
                      : reason === "linked-conflict"
                        ? "cannot meet contrast even with separate colors. Adjust the conflicting surfaces."
                        : "cannot meet contrast on all of its surfaces. Adjust the fill or the component."}
                  </p>
                  {showDetails && (
                    <ul className="pl-2 tabular-nums">
                      {checks.map(
                        (
                          { mode, source, currentLc, attemptedLc, minLc },
                          i,
                        ) => (
                          <li key={i}>
                            <span className="capitalize">{mode}</span> ·{" "}
                            {source.includes(":") ? source : tokenLabel(source)}{" "}
                            · Lc {currentLc.toFixed(1)} →{" "}
                            {attemptedLc.toFixed(1)} (needs {minLc})
                          </li>
                        ),
                      )}
                    </ul>
                  )}
                </div>
              ))}
              {diagnostic.components.length > 0 && (
                <p>Some component text needs a component style fix.</p>
              )}
              {diagnostic.stalled && (
                <p>
                  Repair stopped after the preview kept changing its contrast
                  requirements.
                </p>
              )}
              <Button
                variant="outline"
                className="min-h-11 justify-self-start"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      JSON.stringify(diagnostic, null, 2),
                    );
                    toast.success("Contrast diagnostic copied.");
                  } catch {
                    toast.error("Could not copy the contrast diagnostic.");
                  }
                }}
              >
                Copy contrast diagnostic
              </Button>
            </section>
          )}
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
                    {target.surfaceToken && ` on ${target.surfaceToken}`} · Low
                    contrast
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
