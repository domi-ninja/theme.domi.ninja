"use client";

import { useEffect, useRef, useState } from "react";

import {
  cssToHsl,
  textPairs,
  type Ink,
  type Target,
} from "@/shared/contrast-audit";

export type RenderedIssue = {
  node: string;
  label: string;
  contrast: string;
  target?: Target;
  element?: HTMLElement;
};
const inkClasses = new Map(
  textPairs.map(([key]) => [
    `text-${key.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())}`,
    key,
  ]),
);
function foregroundToken(
  element: HTMLElement,
  root: HTMLElement,
): Ink | undefined {
  for (let e: HTMLElement | null = element; e; e = e.parentElement) {
    for (const name of e.classList) {
      if (inkClasses.has(name)) return inkClasses.get(name);
    }
    if (e === root) break;
  }
  return "foreground";
}

function nodeKey(el: HTMLElement, root: HTMLElement) {
  const path: number[] = [];
  for (
    let node: Element | null = el;
    node && node !== root;
    node = node.parentElement
  ) {
    if (node.parentElement)
      path.push(
        Array.prototype.indexOf.call(node.parentElement.children, node),
      );
  }
  return el.tagName + ":" + path.reverse().join(".");
}

function elementLabel(el: HTMLElement) {
  return el.getAttribute("aria-label") || el.textContent?.trim() || el.tagName;
}

export function findPreviewElement(
  root: HTMLElement | null,
  issue: RenderedIssue,
) {
  const [tag, path] = issue.node.split(":");
  if (!root || !path) return;
  let node: Element | null = root;
  for (const index of path.split("."))
    node = node?.children.item(Number(index)) ?? null;
  if (
    node instanceof HTMLElement &&
    node.tagName === tag &&
    elementLabel(node) === issue.label
  )
    return node;
}

export function useRenderedContrast(revision: unknown, enabled = true) {
  const ref = useRef<HTMLDivElement>(null);
  const queue = useRef(Promise.resolve());
  const [report, setReport] = useState<{
    revision: unknown;
    issues: RenderedIssue[];
    failed: boolean;
  }>();
  useEffect(
    function auditRenderedPreview() {
      const root = ref.current;
      if (!root || !enabled) return;
      let seq = 0,
        timer: ReturnType<typeof setTimeout>;
      function schedule() {
        const id = ++seq;
        setReport(undefined);
        clearTimeout(timer);
        timer = setTimeout(() => {
          queue.current = queue.current
            .then(async () => {
              if (id !== seq || !root?.getClientRects().length) return;
              const { default: axe } = await import("axe-core");
              if (id !== seq) return;
              const result = await axe.run(root, {
                runOnly: ["color-contrast"],
                elementRef: true,
                resultTypes: ["violations"],
              });
              if (id !== seq) return;
              const issues: RenderedIssue[] = [];
              for (const v of result.violations)
                for (const n of v.nodes) {
                  const el = n.element;
                  if (!el?.isConnected) continue;
                  const check = n.any.find((c) => c.id === "color-contrast");
                  const data = check?.data as
                    | {
                        bgColor?: string;
                        contrastRatio?: number;
                        expectedContrastRatio?: string;
                      }
                    | undefined;
                  const ratio = Number.parseFloat(
                    data?.expectedContrastRatio ?? "4.5",
                  );
                  const surface = data?.bgColor && cssToHsl(data.bgColor);
                  const ink = foregroundToken(el, root);
                  // Only repair an identified theme token when it actually painted this text.
                  const tokenColor =
                    ink &&
                    cssToHsl(
                      "hsl(" +
                        getComputedStyle(el).getPropertyValue(
                          "--" +
                            ink.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase()),
                        ) +
                        ")",
                    );
                  const actual = cssToHsl(getComputedStyle(el).color);
                  const matches =
                    tokenColor &&
                    actual &&
                    Math.abs(tokenColor.l - actual.l) < 0.4 &&
                    Math.abs(tokenColor.s - actual.s) < 2 &&
                    (actual.s < 2 ||
                      Math.min(
                        Math.abs(tokenColor.h - actual.h),
                        360 - Math.abs(tokenColor.h - actual.h),
                      ) < 2);
                  const contrast =
                    data?.contrastRatio !== undefined
                      ? `${data.contrastRatio}:1 (needs ${ratio}:1)`
                      : `Needs ${ratio}:1`;
                  const label = elementLabel(el);
                  issues.push({
                    node: nodeKey(el, root),
                    element: el,
                    label,
                    contrast,
                    target:
                      ink && surface && matches
                        ? {
                            ink,
                            surface,
                            ratio: Number.isFinite(ratio) ? ratio : 4.5,
                          }
                        : undefined,
                  });
                }
              setReport({ revision, issues, failed: false });
            })
            .catch(() => {
              if (id === seq) {
                setReport({ revision, issues: [], failed: true });
              }
            });
        }, 350);
      }
      const mutations = new MutationObserver((records) => {
        // axe removes and restores icon-only SVGs in buttons while measuring text.
        // Those two mutations would otherwise start a new audit after every run.
        const affectsText = records.some(
          (record) =>
            record.type !== "childList" ||
            !(record.target instanceof HTMLButtonElement) ||
            [...record.addedNodes, ...record.removedNodes].some(
              (node) =>
                !(node instanceof SVGSVGElement) ||
                !!node.querySelector("text, foreignObject"),
            ),
        );
        if (affectsText) schedule();
      });
      mutations.observe(root, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: [
          "class",
          "hidden",
          "data-state",
          "aria-selected",
          "disabled",
        ],
      });
      const resize = new ResizeObserver(schedule);
      resize.observe(root);
      schedule();
      return () => {
        seq++;
        clearTimeout(timer);
        mutations.disconnect();
        resize.disconnect();
      };
    },
    [revision, enabled],
  );
  return { ref, report: report?.revision === revision ? report : undefined };
}
