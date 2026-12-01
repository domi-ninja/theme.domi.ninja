"use client";

import { useEffect, useId, useRef } from "react";

import {
  accentSeedAtom,
  generateUnlinkedAtom,
  secondarySeedAtom,
  useGenerateTheme,
} from "@/client/lib/use-theme-config";

import { GenerateShortcut } from "./generate-shortcut";
import { Button } from "./ui/button";
import { Switch } from "./ui/switch";
import { useAtom, useAtomValue } from "jotai";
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
    <section
      aria-label="Generate theme"
      className="flex min-w-0 flex-wrap items-start gap-2"
    >
      <div className="flex min-h-11 items-center gap-2 text-sm">
        <Switch
          id={unlinkSwitchId}
          checked={generateUnlinked}
          onCheckedChange={setGenerateUnlinked}
        />
        <label
          htmlFor={unlinkSwitchId}
          className="inline-flex min-h-11 items-center"
        >
          Generate unlinked
        </label>
      </div>
      <div className="grid min-w-0 flex-[1_1_6rem] gap-1">
        <Button
          type="button"
          ref={generateButton}
          aria-describedby={colorSummaryId}
          aria-keyshortcuts="Control+Enter Meta+Enter"
          onClick={generate}
          className="h-auto min-h-11 w-full flex-wrap gap-x-2 gap-y-0.5 px-1 sm:px-2"
        >
          <Sparkles className="hidden size-4 sm:block" aria-hidden="true" />
          Generate theme
          <GenerateShortcut />
        </Button>
        <p id={colorSummaryId} className="text-xs text-muted-foreground">
          Based on {new Intl.ListFormat("en").format(colors)}.
        </p>
      </div>
    </section>
  );
}
