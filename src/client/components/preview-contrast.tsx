"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import {
  useRenderedContrast,
  type RenderedIssue,
} from "@/client/lib/rendered-contrast";
import { useResolvedTheme } from "@/client/lib/use-resolved-theme";
import { themeConfigAtom } from "@/client/lib/use-theme-config";
import { previewAtom } from "@/client/lib/workspace-state";
import { assess, paletteTargets, repairInk } from "@/shared/contrast-audit";
import type { ThemeConfig } from "@/shared/theme-config";

import { useAtomValue, useSetAtom } from "jotai";
import type { ExtractAtomValue } from "jotai";

type Mode = keyof ThemeConfig;
export type MirrorRequest = {
  type: "audit-theme";
  id: string;
  mode: Mode;
  config: ThemeConfig;
  preview: ExtractAtomValue<typeof previewAtom>;
};
type MirrorResult = {
  type: "audit-result";
  id: string;
  issues: RenderedIssue[];
  failed: boolean;
};

function FloatingWarning({
  source,
  text,
}: {
  source: HTMLElement;
  text: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const label = ref.current;
    if (
      !label ||
      !source.isConnected ||
      !label.showPopover ||
      !CSS.supports("position-area", "inline-end center")
    )
      return;
    // The source option creates a native CSS anchor, including for inputs and buttons.
    (
      label as HTMLElement & {
        showPopover(options: { source: HTMLElement }): void;
      }
    ).showPopover({ source });
    return () => {
      if (label.matches(":popover-open")) label.hidePopover();
    };
  }, [source]);
  return (
    <span
      ref={ref}
      popover="manual"
      className="contrast-callout"
      aria-hidden="true"
    >
      {text}
    </span>
  );
}

export function PreviewContrast({ children }: { children: ReactNode }) {
  const config = useAtomValue(themeConfigAtom),
    setConfig = useSetAtom(themeConfigAtom);
  const preview = useAtomValue(previewAtom);
  const mode = useResolvedTheme() ?? "light",
    other = mode === "light" ? "dark" : "light";
  const frame = useRef<HTMLIFrameElement>(null);
  const revision = useMemo(
    () => ({ config, preview, mode }),
    [config, preview, mode],
  );
  const { ref, report } = useRenderedContrast(revision, true);
  const [mirror, setMirror] = useState<MirrorResult>();
  const [ready, setReady] = useState(false);
  const request = useMemo<MirrorRequest>(
    () => ({
      type: "audit-theme",
      mode: other,
      id: JSON.stringify(revision),
      config,
      preview,
    }),
    [revision, other, config, preview],
  );
  useEffect(() => {
    function receive(
      e: MessageEvent<
        | MirrorResult
        | { type: "audit-ready" }
        | { type: "audit-pending"; id: string }
      >,
    ) {
      if (
        e.origin !== location.origin ||
        e.source !== frame.current?.contentWindow
      )
        return;
      if (e.data?.type === "audit-ready") {
        setReady(true);
        frame.current?.contentWindow?.postMessage(request, location.origin);
      }
      if (e.data?.type === "audit-pending" && e.data.id === request.id)
        setMirror(undefined);
      if (e.data?.type === "audit-result" && e.data.id === request.id)
        setMirror(e.data);
    }
    window.addEventListener("message", receive);
    if (ready)
      frame.current?.contentWindow?.postMessage(request, location.origin);
    return () => window.removeEventListener("message", receive);
  }, [ready, request]);
  const remote = mirror?.id === request.id ? mirror : undefined;
  const audits = useMemo(
    () =>
      (["light", "dark"] as const).map((m) => {
        const issues = (m === mode ? report : remote)?.issues ?? [];
        const palette = paletteTargets(config[m]);
        const targets = [
          ...palette,
          ...issues.flatMap((i) => (i.target ? [i.target] : [])),
        ];
        const failed = targets
          .map((t) => ({ target: t, ...assess(config[m][t.ink], t) }))
          .filter((check) => !check.passes);
        return { mode: m, issues, targets, failed, palette };
      }),
    [config, mode, report, remote],
  );
  const pending = useRef<() => void>(() => {});
  useEffect(
    function queueLatestRepairs() {
      // DOM audits can finish more often than the repair interval.
      let attempted = false;
      pending.current = () => {
        if (attempted) return;
        attempted = true;
        setConfig((current) => {
          if (current !== config) return current;
          let next = current;
          for (const audit of audits) {
            const mode = audit.mode;
            for (const ink of new Set(audit.failed.map((f) => f.target.ink))) {
              const color = current[mode][ink];
              const targets = audit.targets.filter((t) => t.ink === ink);
              const repaired = repairInk(
                color,
                targets,
                ink === "destructiveForeground" ? 10 : 0,
              );
              if (repaired === color) continue;
              next = { ...next, [mode]: { ...next[mode], [ink]: repaired } };
              break;
            }
          }
          return next;
        });
      };
    },
    [audits, config, setConfig],
  );
  useEffect(function runRepairsOncePerSecond() {
    const interval = window.setInterval(() => pending.current(), 1000);
    return () => window.clearInterval(interval);
  }, []);
  const failed = report?.failed || remote?.failed;
  return (
    <>
      <iframe
        ref={frame}
        src="/contrast-preview"
        title="Alternate theme contrast audit"
        aria-hidden="true"
        tabIndex={-1}
        inert
        className="contrast-mirror"
      />
      {failed && <p role="status">Rendered contrast check unavailable.</p>}
      {audits.some((a) => a.failed.length || a.issues.length) && (
        <section
          className="preview-contrast-report mb-3 rounded border p-2 text-sm"
          aria-label="Contrast warnings"
        >
          <h3 className="font-medium">Contrast warnings</h3>
          {audits.map(
            (a) =>
              (a.failed.length > 0 || a.issues.length > 0) && (
                <div key={a.mode}>
                  <h4 className="mt-2 font-medium capitalize">{a.mode} mode</h4>
                  <ul className="grid gap-1">
                    {a.failed
                      .filter((f) => a.palette.includes(f.target))
                      .map((f) => (
                        <li key={f.target.ink}>
                          {f.target.ink} · {f.ratio.toFixed(2)}:1 (target{" "}
                          {Number(f.target.ratio.toFixed(2))}:1) · APCA Lc{" "}
                          {f.lc.toFixed(0)} (target |Lc| ≥ {f.target.lc})
                        </li>
                      ))}
                    {a.issues.map((i, n) => (
                      <li key={n}>
                        {i.element ? (
                          <button
                            className="underline"
                            onClick={() =>
                              i.element?.scrollIntoView({ block: "center" })
                            }
                          >
                            {i.label}
                          </button>
                        ) : (
                          i.label
                        )}{" "}
                        — {i.reason}
                      </li>
                    ))}
                  </ul>
                </div>
              ),
          )}
        </section>
      )}
      <div ref={ref}>{children}</div>
      {report?.issues.map(
        (issue, i) =>
          issue.element && (
            <FloatingWarning
              key={i}
              source={issue.element}
              text={issue.badge}
            />
          ),
      )}
    </>
  );
}
