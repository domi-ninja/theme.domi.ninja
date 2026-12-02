"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";

import { MenuButton } from "@/client/components/menu/menu-button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/client/components/ui/tooltip";
import { useThemeHistory } from "@/client/lib/use-theme-config";

import { Redo2, Undo2 } from "lucide-react";

const editableSelector =
  'input, textarea, select, [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"], [role="dialog"], [role="alertdialog"], dialog';

export function UndoRedo() {
  const { canUndo, canRedo, undo, redo } = useThemeHistory();
  const path = usePathname();
  const router = useRouter();
  const handlers = useRef({ undo, redo, path, router });
  handlers.current = { undo, redo, path, router };

  function runUndo() {
    if (handlers.current.undo() && handlers.current.path !== "/") {
      handlers.current.router.push("/", { scroll: false });
    }
  }

  function runRedo() {
    if (handlers.current.redo() && handlers.current.path !== "/") {
      handlers.current.router.push("/", { scroll: false });
    }
  }

  useEffect(function bindUndoRedoShortcuts() {
    function onKeyDown(event: KeyboardEvent) {
      if (
        !(event.ctrlKey || event.metaKey) ||
        event.altKey ||
        event.isComposing ||
        event.defaultPrevented ||
        (event.target instanceof HTMLElement &&
          event.target.isContentEditable) ||
        (event.target instanceof Element &&
          event.target.closest(editableSelector))
      )
        return;

      const key = event.key.toLowerCase();
      if (key === "z" && !event.shiftKey) {
        if (handlers.current.undo()) {
          event.preventDefault();
          if (handlers.current.path !== "/") {
            handlers.current.router.push("/", { scroll: false });
          }
        }
      } else if (
        (key === "z" && event.shiftKey) ||
        (key === "y" && !event.shiftKey && !event.metaKey)
      ) {
        if (handlers.current.redo()) {
          event.preventDefault();
          if (handlers.current.path !== "/") {
            handlers.current.router.push("/", { scroll: false });
          }
        }
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div
      role="group"
      aria-label="History"
      className="inline-flex shrink-0 items-center gap-1"
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-flex">
            <MenuButton
              type="button"
              disabled={!canUndo}
              onClick={runUndo}
              aria-label="Undo"
              aria-keyshortcuts="Control+Z Meta+Z"
              className="w-11 px-0 lg:w-9"
            >
              <Undo2 aria-hidden="true" className="size-4" />
            </MenuButton>
          </span>
        </TooltipTrigger>
        <TooltipContent>Undo (Ctrl/⌘ + Z)</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-flex">
            <MenuButton
              type="button"
              disabled={!canRedo}
              onClick={runRedo}
              aria-label="Redo"
              aria-keyshortcuts="Control+Y Control+Shift+Z Meta+Shift+Z"
              className="w-11 px-0 lg:w-9"
            >
              <Redo2 aria-hidden="true" className="size-4" />
            </MenuButton>
          </span>
        </TooltipTrigger>
        <TooltipContent>Redo (Ctrl/⌘ + Shift + Z / Ctrl + Y)</TooltipContent>
      </Tooltip>
    </div>
  );
}
