"use client";

import { useEffect, useState } from "react";

import type { MirrorRequest } from "@/client/components/preview-contrast";
import { PreviewExamples } from "@/client/components/theme-components";
import { ThemeStyleSheet } from "@/client/components/theme-style-sheet";
import { useRenderedContrast } from "@/client/lib/rendered-contrast";
import { feedbackAttributes } from "@/client/lib/theme-to-styles";
import { themeConfigAtom } from "@/client/lib/use-theme-config";
import { previewAtom } from "@/client/lib/workspace-state";
import {
  buttonTextColors,
  destructiveLabel,
} from "@/shared/create-theme-config";
import { defaultAppearance } from "@/shared/theme-appearance";

import { useStore } from "jotai";

export default function ContrastPreview() {
  const store = useStore();
  const [request, setRequest] = useState<MirrorRequest>();
  useEffect(() => {
    function sync(e: MessageEvent<MirrorRequest>) {
      if (
        window.parent === window ||
        e.origin !== location.origin ||
        e.source !== parent ||
        e.data?.type !== "audit-theme"
      )
        return;
      document.documentElement.classList.toggle("dark", e.data.mode === "dark");
      store.set(themeConfigAtom, e.data.config);
      store.set(previewAtom, e.data.preview);
      setRequest(e.data);
    }
    window.addEventListener("message", sync);
    if (parent !== window)
      parent.postMessage({ type: "audit-ready" }, location.origin);
    return () => window.removeEventListener("message", sync);
  }, [store]);
  const { ref, report } = useRenderedContrast(request, !!request);
  useEffect(() => {
    if (!request) return;
    if (!report) {
      parent.postMessage(
        { type: "audit-pending", id: request.id },
        location.origin,
      );
      return;
    }
    parent.postMessage(
      {
        type: "audit-result",
        id: request.id,
        failed: report.failed,
        issues: report.issues.map(({ element: _element, ...issue }) => issue),
      },
      location.origin,
    );
  }, [request, report]);
  if (!request) return null;
  const { appearance = defaultAppearance } = request.config;
  const colors = buttonTextColors(request.config[request.mode]);
  return (
    <div
      className="contrast-audit-surface customizable bg-background px-4 py-6 text-foreground @container"
      {...feedbackAttributes(request.config[request.mode])}
      data-destructive-ink={destructiveLabel(request.config[request.mode])}
      data-primary-outline={appearance.primaryOutline}
      data-secondary-outline={appearance.secondaryOutline}
      data-radius={appearance.radius}
      data-stroke={appearance.borderWidth}
      data-shadow={appearance.shadow}
      data-primary-ink={colors.filled}
      data-link-ink={colors.link}
    >
      <ThemeStyleSheet />
      <div ref={ref}>
        <PreviewExamples />
      </div>
    </div>
  );
}
