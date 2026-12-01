"use client";

import { useEffect, useId, useRef } from "react";

import { useResolvedTheme } from "@/client/lib/use-resolved-theme";
import {
  accentSeedAtom,
  generateUnlinkedAtom,
  secondarySeedAtom,
  themeConfigAtom,
  useGenerateTheme,
} from "@/client/lib/use-theme-config";
import { applyGenerateUnlinkedToggle } from "@/shared/theme-links";

import { GenerateShortcut } from "./generate-shortcut";
import { Button } from "./ui/button";
import { Switch } from "./ui/switch";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { Sparkles } from "lucide-react";

export function GenerateUnlinkedToggle() {
  const unlinkSwitchId = useId();
  const mode = useResolvedTheme() ?? "light";
  const [generateUnlinked, setGenerateUnlinked] = useAtom(generateUnlinkedAtom);
  const setTheme = useSetAtom(themeConfigAtom);

  return (
    <div className="flex min-h-11 items-center gap-2 text-sm lg:min-h-9">
      <Switch
        id={unlinkSwitchId}
        checked={generateUnlinked}
        onCheckedChange={(checked) => {
          setGenerateUnlinked(checked);
          setTheme((current) =>
            applyGenerateUnlinkedToggle(current, mode, checked),
          );
        }}
      />
      <label
        htmlFor={unlinkSwitchId}
        className="inline-flex min-h-11 cursor-pointer items-center whitespace-nowrap lg:min-h-9"
      >
        Generate unlinked
      </label>
    </div>
  );
}

export function GenerateThemeButton() {
  const colorSummaryId = useId();
  const secondary = useAtomValue(secondarySeedAtom);
  const accent = useAtomValue(accentSeedAtom);
  const colors = [
    "primary",
    ...(secondary ? ["secondary"] : []),
    ...(accent ? ["accent"] : []),
  ];
  const generate = useGenerateTheme();
  const generateButton = useRef<HTMLButtonElement>(null);
  const summary = `Based on ${new Intl.ListFormat("en").format(colors)}.`;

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
    <div className="flex min-w-0 flex-[1_1_11rem] items-center gap-2">
      <Button
        type="button"
        ref={generateButton}
        title={summary}
        aria-describedby={colorSummaryId}
        aria-keyshortcuts="Control+Enter Meta+Enter"
        onClick={generate}
        className="h-auto min-h-11 w-full flex-wrap gap-x-2 gap-y-0.5 px-2.5 lg:min-h-9"
      >
        <Sparkles className="hidden size-4 sm:block" aria-hidden="true" />
        Generate theme
        <GenerateShortcut />
      </Button>
      <span id={colorSummaryId} className="sr-only">
        {summary}
      </span>
    </div>
  );
}
