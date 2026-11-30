"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import {
  findPreviewElement,
  useRenderedContrast,
  type RenderedIssue,
} from "@/client/lib/rendered-contrast";
import { useResolvedTheme } from "@/client/lib/use-resolved-theme";
import { themeConfigAtom } from "@/client/lib/use-theme-config";
import { previewAtom } from "@/client/lib/workspace-state";
import { assess, paletteTargets, repairInk } from "@/shared/contrast-audit";
import type { ThemeConfig } from "@/shared/theme-config";

import {
  contrastControlsHostAtom,
  ContrastWarningsDialog,
} from "./contrast-warnings-dialog";
import { useAtomValue, useSetAtom } from "jotai";
import type { ExtractAtomValue } from "jotai";
import { createPortal } from "react-dom";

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

function useModeAudit(
  mode: Mode,
  palette: ThemeConfig[Mode],
  preview: MirrorRequest["preview"],
  host: HTMLElement | null,
) {
  const snapshot = useMemo(
    () => ({
      config: { light: palette, dark: palette },
      preview,
      id: JSON.stringify([palette, preview]),
    }),
    [palette, preview],
  );
  const frame = useRef<HTMLIFrameElement>(null);
  const [result, setResult] = useState<MirrorResult>();
  useEffect(
    function auditMode() {
      const target = frame.current?.contentWindow;
      if (!host || !target) return;
      const request: MirrorRequest = { ...snapshot, type: "audit-theme", mode };
      const send = () => target.postMessage(request, location.origin);
      let timeout: ReturnType<typeof setTimeout>;
      function pending() {
        setResult(undefined);
        clearTimeout(timeout);
        timeout = setTimeout(
          () =>
            setResult({
              id: request.id,
              type: "audit-result",
              issues: [],
              failed: true,
            }),
          20_000,
        );
      }
      function receive(
        e: MessageEvent<
          | MirrorResult
          | { type: "audit-ready" }
          | { type: "audit-pending"; id: string }
        >,
      ) {
        if (e.origin !== location.origin || e.source !== target) return;
        if (e.data?.type === "audit-ready") {
          pending();
          send();
        } else if (e.data?.id === request.id) {
          if (e.data.type === "audit-pending") pending();
          if (e.data.type === "audit-result") {
            clearTimeout(timeout);
            setResult(e.data);
          }
        }
      }
      window.addEventListener("message", receive);
      pending();
      send();
      return () => {
        clearTimeout(timeout);
        window.removeEventListener("message", receive);
      };
    },
    [mode, snapshot, host],
  );
  return { frame, result: result?.id === snapshot.id ? result : undefined };
}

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

const narrowLayout = () => !matchMedia("(min-width: 1024px)").matches;
function subscribeLayout(listener: () => void) {
  const media = matchMedia("(min-width: 1024px)");
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

export function PreviewContrast({ children }: { children: ReactNode }) {
  const controlsHost = useAtomValue(contrastControlsHostAtom);
  const config = useAtomValue(themeConfigAtom),
    setConfig = useSetAtom(themeConfigAtom);
  const preview = useAtomValue(previewAtom);
  const mode = useResolvedTheme() ?? "light";
  const light = useModeAudit("light", config.light, preview, controlsHost);
  const dark = useModeAudit("dark", config.dark, preview, controlsHost);
  const activePalette = config[mode];
  const liveRevision = useMemo(
    () => ({ activePalette, preview, mode }),
    [activePalette, preview, mode],
  );
  const { ref, report } = useRenderedContrast(liveRevision);
  const [mobileHost, setMobileHost] = useState<HTMLDivElement | null>(null);
  const narrow = useSyncExternalStore(
    subscribeLayout,
    narrowLayout,
    () => false,
  );
  const warningHost =
    narrow && preview.mobile === "preview" ? mobileHost : controlsHost;
  const audits = useMemo(
    () =>
      (["light", "dark"] as const).map((m) => {
        const result = m === "light" ? light.result : dark.result;
        const issuesByNode = new Map(result?.issues.map((i) => [i.node, i]));
        if (m === mode) {
          for (const issue of report?.issues ?? [])
            issuesByNode.set(issue.node, issue);
        }
        const issues = Array.from(issuesByNode.values(), (issue) => ({
          ...issue,
          element: issue.element ?? findPreviewElement(ref.current, issue),
        }));
        const status = !result
          ? ("checking" as const)
          : result.failed || (m === mode && report?.failed)
            ? ("unavailable" as const)
            : ("complete" as const);
        const palette = paletteTargets(config[m]);
        const targets = [
          ...palette,
          ...issues.flatMap((i) => (i.target ? [i.target] : [])),
        ];
        const failed = targets
          .map((t) => ({ target: t, ...assess(config[m][t.ink], t) }))
          .filter((check) => !check.passes);
        return { mode: m, status, issues, targets, failed, palette };
      }),
    [config, mode, report, light.result, dark.result, ref],
  );
  const callouts = useMemo(() => {
    const byElement = new Map<HTMLElement, { node: string; modes: string[] }>();
    for (const { mode, issues } of audits)
      for (const issue of issues) {
        if (!issue.element) continue;
        const item = byElement.get(issue.element) ?? {
          node: issue.node,
          modes: [],
        };
        item.modes.push(mode === "light" ? "Light" : "Dark");
        byElement.set(issue.element, item);
      }
    return Array.from(byElement, ([element, { node, modes }]) => ({
      element,
      node,
      text: modes.join(" & ") + " · Low text contrast",
    }));
  }, [audits]);
  useEffect(
    function markBothModes() {
      for (const { element } of callouts)
        element.dataset.contrastWarning = "true";
      return () => {
        for (const { element } of callouts)
          delete element.dataset.contrastWarning;
      };
    },
    [callouts],
  );
  const pending = useRef<() => void>();
  useEffect(
    function queueLatestRepairs() {
      // DOM audits can finish more often than the repair interval.
      let attempted = false;
      pending.current = () => {
        if (attempted || audits.some((audit) => audit.status === "checking"))
          return;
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
    const interval = window.setInterval(() => pending.current?.(), 1000);
    return () => window.clearInterval(interval);
  }, []);
  return (
    <>
      {controlsHost &&
        createPortal(
          (["light", "dark"] as const).map((m) => (
            <iframe
              key={m}
              ref={m === "light" ? light.frame : dark.frame}
              src={`/contrast-preview/${m}`}
              title={`${m} mode contrast audit`}
              className="contrast-mirror"
              aria-hidden="true"
              tabIndex={-1}
              inert
            />
          )),
          controlsHost.ownerDocument.body,
        )}
      {warningHost &&
        createPortal(
          <ContrastWarningsDialog
            groups={audits.map((a) => ({
              mode: a.mode,
              status: a.status,
              paletteWarnings: a.failed.filter((f) =>
                a.palette.includes(f.target),
              ),
              issues: a.issues,
            }))}
          />,
          warningHost,
        )}
      <div ref={setMobileHost} className="mb-3 empty:hidden lg:hidden" />
      <div ref={ref}>{children}</div>
      {callouts.map(({ node, element, text }) => (
        <FloatingWarning key={node} source={element} text={text} />
      ))}
    </>
  );
}
