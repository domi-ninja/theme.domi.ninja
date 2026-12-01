"use client";

import { useEffect, useRef, useState } from "react";

import {
  APCA_LARGE_TEXT_MIN,
  APCA_TEXT_MIN,
  apcaFromRgb,
  cssToHsl,
  textPairs,
  type Ink,
  type Target,
} from "@/shared/contrast-audit";

import { alphaBlend } from "apca-w3";
import { converter, parse } from "culori";

export type RenderedIssue = {
  node: string;
  label: string;
  contrast: string;
  target?: Target;
  element?: HTMLElement;
};

const toRgb = converter("rgb");
const clampByte = (value: number) => Math.max(0, Math.min(255, value * 255));
const clampUnit = (value: number) => Math.max(0, Math.min(1, value));

type Rgba = [number, number, number, number];
type Rgb = [number, number, number];

function parseRgba(value: string): Rgba {
  if (!value || value === "transparent") return [0, 0, 0, 0];
  const parsed = parse(value);
  if (!parsed) return [0, 0, 0, 0];
  const rgb = toRgb(parsed);
  return [
    clampByte(rgb.r),
    clampByte(rgb.g),
    clampByte(rgb.b),
    clampUnit(rgb.alpha ?? 1),
  ];
}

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

function isIgnoredElement(el: HTMLElement, root: HTMLElement) {
  const tag = el.tagName;
  if (
    tag === "SCRIPT" ||
    tag === "STYLE" ||
    tag === "NOSCRIPT" ||
    tag === "TEMPLATE"
  ) {
    return true;
  }
  if (el.closest("svg")) return true;
  for (let cur: HTMLElement | null = el; cur; cur = cur.parentElement) {
    if (
      cur.getAttribute("aria-hidden") === "true" ||
      cur.getAttribute("aria-disabled") === "true" ||
      cur.hasAttribute("inert") ||
      cur.hasAttribute("disabled") ||
      cur.classList.contains("contrast-callout")
    ) {
      return true;
    }
    if (cur === root) break;
  }
  return false;
}

function isVisuallyHidden(el: HTMLElement, style: CSSStyleDeclaration) {
  if (style.display === "none" || style.visibility !== "visible") return true;
  if (
    style.clip === "rect(0px, 0px, 0px, 0px)" ||
    style.clipPath === "inset(50%)"
  ) {
    return true;
  }
  const rect = el.getBoundingClientRect();
  return rect.width <= 1 && rect.height <= 1;
}

function resolveColors(
  el: HTMLElement,
): { ink: Rgb; bg: Rgb; bgCss: string } | null {
  const chain: { el: HTMLElement; style: CSSStyleDeclaration }[] = [];
  for (let cur: HTMLElement | null = el; cur; cur = cur.parentElement) {
    const style = getComputedStyle(cur);
    if (style.display === "none") return null;
    if (Number.parseFloat(style.opacity) === 0) return null;
    chain.push({ el: cur, style });
  }
  chain.reverse();

  let bg: Rgb = document.documentElement.classList.contains("dark")
    ? [0, 0, 0]
    : [255, 255, 255];
  let cumulativeOpacity = 1;
  let blockedByImage = false;

  for (const { style } of chain) {
    const opacity = clampUnit(Number.parseFloat(style.opacity) || 1);
    const layer = parseRgba(style.backgroundColor);
    const hasImage = style.backgroundImage !== "none";

    if (layer[3] > 0) {
      const effectiveAlpha = clampUnit(layer[3] * cumulativeOpacity * opacity);
      bg = alphaBlend([layer[0], layer[1], layer[2], effectiveAlpha], bg, false);
      if (effectiveAlpha >= 0.999 && !hasImage) {
        blockedByImage = false;
      }
    }
    if (hasImage) {
      blockedByImage = true;
    }
    cumulativeOpacity *= opacity;
  }

  if (blockedByImage) return null;

  const elStyle = chain[chain.length - 1]!.style;
  const fg = parseRgba(elStyle.color);
  const fgAlpha = clampUnit(fg[3] * cumulativeOpacity);
  if (fgAlpha === 0) return null;
  const ink = alphaBlend([fg[0], fg[1], fg[2], fgAlpha], bg, false);
  const bgCss = `rgb(${Math.round(bg[0])}, ${Math.round(bg[1])}, ${Math.round(bg[2])})`;
  return { ink, bg, bgCss };
}

function auditElementTree(root: HTMLElement): RenderedIssue[] {
  const seen = new Set<HTMLElement>();
  const issues: RenderedIssue[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);

  for (let text = walker.nextNode(); text; text = walker.nextNode()) {
    if (!text.nodeValue?.trim()) continue;
    const el = text.parentElement;
    if (!el || seen.has(el) || !el.isConnected) continue;
    seen.add(el);

    if (isIgnoredElement(el, root)) continue;
    const style = getComputedStyle(el);
    if (isVisuallyHidden(el, style)) continue;

    const colors = resolveColors(el);
    if (!colors) continue;

    const fontSize = Number.parseFloat(style.fontSize) || 16;
    const fontWeight = Number.parseInt(style.fontWeight, 10) || 400;
    const isLarge =
      fontSize >= 24 || (fontSize >= 18.67 && fontWeight >= 700);
    const minLc = isLarge ? APCA_LARGE_TEXT_MIN : APCA_TEXT_MIN;

    const lc = apcaFromRgb(colors.ink, colors.bg);
    if (lc >= minLc) continue;

    const surface = cssToHsl(colors.bgCss);
    const ink = foregroundToken(el, root);
    const tokenColor =
      ink &&
      cssToHsl(
        "hsl(" +
          style.getPropertyValue(
            "--" + ink.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase()),
          ) +
          ")",
      );
    const actual = cssToHsl(style.color);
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

    issues.push({
      node: nodeKey(el, root),
      element: el,
      label: elementLabel(el),
      contrast: `Lc ${lc.toFixed(1)} (needs Lc ${minLc})`,
      target:
        ink && surface && matches ? { ink, surface, minLc } : undefined,
    });
  }

  return issues;
}

export function useRenderedContrast(revision: unknown, enabled = true) {
  const ref = useRef<HTMLDivElement>(null);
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
          if (id !== seq || !root?.getClientRects().length) return;
          try {
            const issues = auditElementTree(root);
            if (id === seq) setReport({ revision, issues, failed: false });
          } catch {
            if (id === seq) setReport({ revision, issues: [], failed: true });
          }
        }, 250);
      }
      const mutations = new MutationObserver((records) => {
        // The text audit skips SVG. Charts and icons can redraw after a report.
        const affectsText = records.some((record) => {
          const element =
            record.target instanceof Element
              ? record.target
              : record.target.parentElement;
          if (element?.closest("svg")) return false;
          if (record.type !== "childList") return true;
          return [...record.addedNodes, ...record.removedNodes].some(
            (node) => !(node instanceof SVGElement),
          );
        });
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
