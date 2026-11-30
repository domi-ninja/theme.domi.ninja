"use client";

import { useEffect, useId, useRef } from "react";

import {
  accentSeedAtom,
  generateUnlinkedAtom,
  secondarySeedAtom,
  useGenerateTheme,
} from "@/client/lib/use-theme-config";

import { contrastControlsHostAtom } from "./contrast-warnings-dialog";
import { GenerateShortcut } from "./generate-shortcut";
import { ThemeAppearanceControls } from "./theme-appearance-controls";
import { Button } from "./ui/button";
import { Switch } from "./ui/switch";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { Sparkles } from "lucide-react";

export function ThemeGeneration() {
  const unlinkSwitchId = useId();
  const colorSummaryId = useId();
  const [generateUnlinked, setGenerateUnlinked] = useAtom(generateUnlinkedAtom);
  const secondary = useAtomValue(secondarySeedAtom);
  const accent = useAtomValue(accentSeedAtom);
  const colors = [
    "primary",
    ...(secondary ? ["secondary"] : []),
    ...(accent ? ["accent"] : []),
  ];
  const generate = useGenerateTheme();
  const setContrastControlsHost = useSetAtom(contrastControlsHostAtom);
  const generateButton = useRef<HTMLButtonElement>(null);
  useEffect(function bindGenerateShortcut() {
    function onKeyDown(event: KeyboardEvent) {
      if (
        event.key !== "Enter" ||
        !(event.ctrlKey || event.metaKey) ||
        event.shiftKey ||
        event.altKey ||
        event.repeat ||
        event.isComposing ||
        event.defaultPrevented ||
        (event.target instanceof Element &&
          event.target.closest(
            '[role="dialog"], [role="alertdialog"], dialog, textarea, [contenteditable="true"]',
          ))
      )
        return;
      event.preventDefault();
      generateButton.current?.click();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <section aria-label="Generate theme" className="grid min-w-0 gap-3">
      <ThemeAppearanceControls />
      <div className="flex items-center gap-2 text-sm">
        <Switch
          id={unlinkSwitchId}
          checked={generateUnlinked}
          onCheckedChange={setGenerateUnlinked}
        />
        <label htmlFor={unlinkSwitchId}>
          Generate with all colors unlinked
        </label>
      </div>
      <div className="grid gap-1.5">
        <Button
          type="button"
          ref={generateButton}
          aria-describedby={colorSummaryId}
          aria-keyshortcuts="Control+Enter Meta+Enter"
          onClick={generate}
          className="h-auto min-h-11 w-full flex-wrap gap-x-2 gap-y-0.5"
        >
          <Sparkles className="size-4" aria-hidden="true" />
          Generate theme
          <GenerateShortcut />
        </Button>
        <p id={colorSummaryId} className="text-xs text-muted-foreground">
          Based on {new Intl.ListFormat("en").format(colors)}.
        </p>
      </div>
      <div ref={setContrastControlsHost} className="empty:hidden" />
    </section>
  );
}
