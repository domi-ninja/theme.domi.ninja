"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import {
  findPreviewElement,
  renderedContrastTargetsAtom,
  useRenderedContrast,
  type RenderedIssue,
} from "@/client/lib/rendered-contrast";
import { useResolvedTheme } from "@/client/lib/use-resolved-theme";
import {
  generatedThemeAuditAtom,
  themeConfigAtom,
} from "@/client/lib/use-theme-config";
import { previewAtom } from "@/client/lib/workspace-state";
import { assess, paletteTargets, type Target } from "@/shared/contrast-audit";
import type { ThemeConfig } from "@/shared/theme-config";
import {
  colorLinks,
  repairThemeContrast,
  rerollAffectedColors,
  type ContrastDiagnostic,
  type StudioTheme,
} from "@/shared/theme-links";

import {
  contrastControlsHostAtom,
  ContrastWarningsDialog,
  type ContrastReport,
} from "./contrast-warnings-dialog";
import { useAtom, useAtomValue, useSetAtom, useStore } from "jotai";
import type { ExtractAtomValue } from "jotai";
import { createPortal } from "react-dom";
import { toast } from "sonner";

type Mode = keyof ThemeConfig;
export type MirrorRequest = {
  type: "audit-theme";
  id: string;
  mode: Mode;
  config: StudioTheme;
  preview: ExtractAtomValue<typeof previewAtom>;
};
type MirrorResult = {
  type: "audit-result";
  id: string;
  issues: RenderedIssue[];
  targets: Target[];
  failed: boolean;
};

function useModeAudit(
  mode: Mode,
  palette: ThemeConfig[Mode],
  appearance: StudioTheme["appearance"],
  preview: MirrorRequest["preview"],
  host: HTMLElement | null,
) {
  const snapshot = useMemo(
    () => ({
      config: { light: palette, dark: palette, appearance },
      preview,
      id: JSON.stringify([palette, appearance, preview]),
    }),
    [palette, appearance, preview],
  );
  const frame = useRef<HTMLIFrameElement>(null);
  const [result, setResult] = useState<MirrorResult>();
  useEffect(
    function auditMode() {
      const target = frame.current?.contentWindow;
      if (!host || !target) return;
      const request: MirrorRequest = { ...snapshot, type: "audit-theme", mode };
      const send = () => target.postMessage(request, location.origin);
      setResult(undefined);
      const timeout = setTimeout(
        () =>
          setResult({
            id: request.id,
            type: "audit-result",
            issues: [],
            targets: [],
            failed: true,
          }),
        20_000,
      );
      function receive(
        e: MessageEvent<MirrorResult | { type: "audit-ready" }>,
      ) {
        if (e.origin !== location.origin || e.source !== target) return;
        if (e.data?.type === "audit-ready") {
          send();
        } else if (
          e.data?.type === "audit-result" &&
          e.data.id === request.id
        ) {
          clearTimeout(timeout);
          setResult(e.data);
        }
      }
      window.addEventListener("message", receive);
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

export function PreviewContrast({ children }: { children: ReactNode }) {
  const controlsHost = useAtomValue(contrastControlsHostAtom);
  const config = useAtomValue(themeConfigAtom);
  const [generatedAudit, setGeneratedAudit] = useAtom(generatedThemeAuditAtom);
  const setRenderedTargets = useSetAtom(renderedContrastTargetsAtom);
  const [rerolling, setRerolling] = useState(false);
  const store = useStore();
  const preview = useAtomValue(previewAtom);
  const mode = useResolvedTheme() ?? "light";
  const light = useModeAudit(
    "light",
    config.light,
    config.appearance,
    preview,
    controlsHost,
  );
  const dark = useModeAudit(
    "dark",
    config.dark,
    config.appearance,
    preview,
    controlsHost,
  );
  const activePalette = config[mode];
  const liveRevision = useMemo(
    () => ({ activePalette, appearance: config.appearance, preview, mode }),
    [activePalette, config.appearance, preview, mode],
  );
  const { ref, report } = useRenderedContrast(liveRevision);
  const renderedTargets = useMemo(
    () => ({
      light: [
        ...(light.result?.targets ?? []),
        ...(mode === "light" ? (report?.targets ?? []) : []),
      ],
      dark: [
        ...(dark.result?.targets ?? []),
        ...(mode === "dark" ? (report?.targets ?? []) : []),
      ],
    }),
    [dark.result, light.result, mode, report],
  );
  useEffect(
    function publishPickerTargets() {
      const snapshot = { config, targets: renderedTargets };
      setRenderedTargets(snapshot);
      return () =>
        setRenderedTargets((current) =>
          current === snapshot ? undefined : current,
        );
    },
    [config, renderedTargets, setRenderedTargets],
  );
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
        const targets = [...palette, ...renderedTargets[m]];
        const failed = targets
          .map((t) => ({ target: t, ...assess(config[m][t.ink], t) }))
          .filter((check) => !check.passes);
        return { mode: m, status, issues, targets, failed, palette };
      }),
    [config, mode, report, light.result, dark.result, ref, renderedTargets],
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
  const session = useRef<{
    config: StudioTheme;
    preview: MirrorRequest["preview"];
    mode: Mode;
    visited: Set<string>;
  }>();
  const [outcome, setOutcome] = useState<{
    config: StudioTheme;
    diagnostics: ContrastDiagnostic[];
    stalled: ContrastReport["stalled"];
  }>();
  useEffect(
    function rerollGeneratedLowContrast() {
      if (
        generatedAudit?.phase !== "reroll" ||
        audits.some((audit) => audit.status === "checking")
      )
        return;
      const finishRerolls = () => {
        setRerolling(false);
        setGeneratedAudit({ ...generatedAudit, phase: "repair" });
      };
      const failing = audits.flatMap(({ mode: auditMode, failed, issues }) => [
        ...failed.map((item) => ({
          mode: auditMode,
          ink: item.target.ink,
          surface: item.target.surfaceToken ?? item.target.sample ?? "surface",
          lc: Number(item.lc.toFixed(1)),
          minLc: item.target.minLc,
        })),
        ...issues
          .filter((issue) => !issue.target)
          .map((issue) => ({
            mode: auditMode,
            node: issue.node,
            label: issue.label,
            contrast: issue.contrast,
          })),
      ]);
      if (!failing.length) {
        finishRerolls();
        return;
      }
      if (generatedAudit.attempts >= 5) {
        finishRerolls();
        console.warn(
          "Generated theme still had low contrast after reroll attempts",
          { source: generatedAudit.source, failing },
        );
        return;
      }
      const next = rerollAffectedColors(config, audits);
      console.warn(
        "Generated theme had low contrast; rerolling affected colors",
        {
          source: generatedAudit.source,
          attempt: generatedAudit.attempts + 1,
          failing,
          affected: next.rerolled,
        },
      );
      if (next.theme === config) {
        finishRerolls();
        return;
      }
      setRerolling(true);
      toast.warning("Low contrast detected — rerolling affected colors…", {
        id: "contrast-reroll",
      });
      const timer = window.setTimeout(() => {
        if (
          store.get(themeConfigAtom) !== config ||
          store.get(generatedThemeAuditAtom) !== generatedAudit
        )
          return;
        setRerolling(false);
        setGeneratedAudit({
          ...generatedAudit,
          attempts: generatedAudit.attempts + 1,
        });
        store.set(themeConfigAtom, next.theme);
      }, 900);
      return () => {
        window.clearTimeout(timer);
        setRerolling(false);
      };
    },
    [audits, config, generatedAudit, setGeneratedAudit, store],
  );
  useEffect(
    function queueLatestRepairs() {
      // DOM audits can finish more often than the repair interval.
      let attempted = false;
      pending.current = () => {
        if (
          attempted ||
          generatedAudit?.phase !== "repair" ||
          audits.some((audit) => audit.status === "checking")
        )
          return;
        if (
          store.get(themeConfigAtom) !== config ||
          store.get(generatedThemeAuditAtom) !== generatedAudit
        )
          return;
        attempted = true;
        const repair = repairThemeContrast(config, audits);
        const snapshot = (theme: StudioTheme) => ({
          light: theme.light,
          dark: theme.dark,
          linkedColors: colorLinks(theme),
        });
        if (
          session.current?.config !== config ||
          session.current.preview !== preview ||
          session.current.mode !== mode
        ) {
          session.current = {
            config,
            preview,
            mode,
            visited: new Set([JSON.stringify(snapshot(config))]),
          };
        }
        const { visited } = session.current;
        const changed = repair.theme !== config;
        const next = changed ? JSON.stringify(snapshot(repair.theme)) : "";
        const cycle = visited.has(next);
        const stalled = changed && (cycle || visited.size >= 8);
        if (changed && !stalled) {
          visited.add(next);
          store.set(themeConfigAtom, repair.theme);
          session.current.config = store.get(themeConfigAtom);
        } else {
          setGeneratedAudit(null);
          setOutcome({
            config,
            diagnostics: repair.diagnostics.filter(
              ({ reason }) => reason !== "unlinked",
            ),
            stalled: stalled
              ? {
                  reason: cycle ? "cycle" : "pass-limit",
                  passes: visited.size - 1,
                  current: snapshot(config),
                  attempted: snapshot(repair.theme),
                }
              : undefined,
          });
        }
      };
    },
    [audits, config, generatedAudit, mode, preview, setGeneratedAudit, store],
  );
  useEffect(function runRepairsOncePerSecond() {
    const interval = window.setInterval(() => pending.current?.(), 1000);
    return () => window.clearInterval(interval);
  }, []);
  const currentOutcome = outcome?.config === config ? outcome : undefined;
  const dump = useMemo<ContrastReport | undefined>(() => {
    const conflicts = [
      ...(config.contrastUnlinks ?? []),
      ...(currentOutcome?.diagnostics ?? []),
    ];
    const components = currentOutcome
      ? audits.flatMap(({ mode, issues }) =>
          issues
            .filter(({ target }) => !target)
            .map(({ node, contrast }) => ({ mode, node, contrast })),
        )
      : [];
    if (!conflicts.length && !components.length && !currentOutcome?.stalled)
      return;
    return {
      conflicts,
      components,
      stalled: currentOutcome?.stalled,
    };
  }, [audits, config.contrastUnlinks, currentOutcome]);
  const lastDump = useRef("");
  useEffect(
    function logContrastDiagnostic() {
      const key = dump ? JSON.stringify(dump) : "";
      if (key === lastDump.current) return;
      lastDump.current = key;
      if (dump) console.warn("Theme contrast repair diagnostic", dump);
    },
    [dump],
  );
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
      {controlsHost &&
        createPortal(
          <ContrastWarningsDialog
            diagnostic={dump}
            rerolling={rerolling}
            groups={audits.map((a) => ({
              mode: a.mode,
              status: a.status,
              paletteWarnings: a.failed.filter((f) =>
                a.palette.includes(f.target),
              ),
              issues: a.issues,
            }))}
          />,
          controlsHost,
        )}
      <div ref={ref}>{children}</div>
      {callouts.map(({ node, element, text }) => (
        <FloatingWarning key={node} source={element} text={text} />
      ))}
    </>
  );
}
