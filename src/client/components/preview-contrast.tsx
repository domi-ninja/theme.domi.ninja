"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { useActiveTheme } from "@/client/lib/use-theme-config";

type Finding = { element: HTMLElement; label: string; reason: string };

// Audit rendered components so custom colors, nested surfaces and large text are measured in context.
export function PreviewContrast({ children }: { children: ReactNode }) {
  const region = useRef<HTMLDivElement>(null);
  const queue = useRef(Promise.resolve());
  const theme = useActiveTheme();
  const [findings, setFindings] = useState<Finding[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(
    function auditPreviewContrast() {
      const root = region.current;
      if (!root) return;
      let revision = 0;
      let timer: ReturnType<typeof setTimeout>;
      let marked: HTMLElement[] = [];
      function clearMarks() {
        marked.forEach((element) =>
          element.removeAttribute("data-contrast-warning"),
        );
        marked = [];
      }
      const schedule = () => {
        const current = ++revision;
        clearTimeout(timer);
        timer = setTimeout(() => {
          queue.current = queue.current
            .then(async () => {
              if (current !== revision || !root.checkVisibility()) return;
              const { default: axe } = await import("axe-core");
              if (current !== revision) return;
              const results = await axe.run(root, {
                runOnly: ["color-contrast"],
                elementRef: true,
                resultTypes: ["violations"],
              });
              if (current !== revision) return;
              clearMarks();
              const next: Finding[] = [];
              for (const violation of results.violations) {
                for (const node of violation.nodes) {
                  const element = node.element;
                  if (!element?.isConnected) continue;
                  const reason = node.any
                    .map((check) => check.message)
                    .join(" ");
                  const label =
                    element.getAttribute("aria-label") ||
                    element.innerText?.trim() ||
                    element.tagName;
                  element.dataset.contrastWarning = "true";
                  marked.push(element);
                  next.push({ element, label, reason });
                }
              }
              setFailed(false);
              setFindings(next);
            })
            .catch(() => {
              if (current === revision) {
                clearMarks();
                setFindings([]);
                setFailed(true);
              }
            });
        }, 350);
      };
      const mutations = new MutationObserver(schedule);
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
        revision++;
        clearTimeout(timer);
        mutations.disconnect();
        resize.disconnect();
        clearMarks();
      };
    },
    [theme],
  );

  return (
    <>
      {failed && <p role="status">Contrast check unavailable.</p>}
      {findings.length > 0 && (
        <details className="preview-contrast-report mb-3 rounded border p-2 text-sm">
          <summary className="cursor-pointer font-medium">
            {findings.length} contrast{" "}
            {findings.length === 1 ? "warning" : "warnings"}
          </summary>
          <ul className="mt-2 grid gap-2">
            {findings.map(({ element, label, reason }, i) => (
              <li key={i}>
                <button
                  className="underline"
                  onClick={() => element.scrollIntoView({ block: "center" })}
                >
                  {label}
                </button>{" "}
                — {reason}
              </li>
            ))}
          </ul>
        </details>
      )}
      <div ref={region}>{children}</div>
    </>
  );
}
