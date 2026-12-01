"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/client/components/ui/button";
import { Textarea } from "@/client/components/ui/textarea";
import {
  generatedThemeAuditAtom,
  useSetThemeConfig,
  useThemeConfig,
} from "@/client/lib/use-theme-config";
import { defaultAppearance } from "@/shared/theme-appearance";
import { configToCss, cssToTheme } from "@/shared/theme-css";

import { useSetAtom } from "jotai";
import { toast } from "sonner";

export function ThemeEditor() {
  const config = useThemeConfig();
  const setTheme = useSetThemeConfig();
  const setGeneratedAudit = useSetAtom(generatedThemeAuditAtom);
  const css = useMemo(() => configToCss(config, "editor"), [config]);
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const dirty = draft !== null && draft !== css;

  useEffect(
    function protectDraft() {
      if (!dirty) return;
      function warn(event: BeforeUnloadEvent) {
        event.preventDefault();
      }
      window.addEventListener("beforeunload", warn);
      return () => window.removeEventListener("beforeunload", warn);
    },
    [dirty],
  );

  function applyTheme() {
    if (!dirty) return;
    const { light, dark, appearance, errors, found, balanced } =
      cssToTheme(draft);
    if (!balanced || errors.length || !found) {
      setError(
        !balanced
          ? "Check the CSS for unmatched braces."
          : errors.length
            ? "Invalid values for " + errors.join(", ") + "."
            : "Add theme variables in a :root or .dark block.",
      );
      input.current?.focus();
      return;
    }
    setGeneratedAudit(null);
    setTheme((current) => ({
      ...current,
      light: { ...current.light, ...light },
      dark: { ...current.dark, ...dark },
      appearance: {
        ...(current.appearance ?? defaultAppearance),
        ...appearance,
      },
    }));
    reset();
    toast.success("Theme applied.");
  }

  function reset() {
    setDraft(null);
    setError("");
  }

  return (
    <form
      className="flex h-full flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        applyTheme();
      }}
    >
      <label htmlFor="theme-css" className="sr-only">
        Theme CSS
      </label>
      <Textarea
        ref={input}
        id="theme-css"
        name="theme-css"
        className="min-h-24 flex-1 resize-none whitespace-pre font-mono text-base lg:text-sm"
        wrap="off"
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="off"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? "theme-css-error" : undefined}
        value={draft ?? css}
        onChange={(event) => {
          const value = event.target.value;
          setDraft(value === css ? null : value);
          setError("");
        }}
        onKeyDown={(event) => {
          if (
            event.key === "Enter" &&
            (event.ctrlKey || event.metaKey) &&
            !event.shiftKey &&
            !event.altKey &&
            !event.nativeEvent.isComposing &&
            !event.repeat
          ) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }}
      />
      {error && (
        <p id="theme-css-error" role="alert" className="text-sm">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          className="h-11"
          onClick={reset}
          disabled={!dirty}
        >
          Reset draft
        </Button>
        <Button
          type="submit"
          className="h-11"
          aria-keyshortcuts="Control+Enter Meta+Enter"
          disabled={!dirty}
        >
          Apply theme
        </Button>
      </div>
    </form>
  );
}
