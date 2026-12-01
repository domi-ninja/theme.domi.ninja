"use client";

import { useId, useState } from "react";

import {
  colorGamut,
  parseDisplayP3,
  type OklchColor,
  type PickerMode,
} from "./color";
import {
  cssFunctions,
  parsePickerExpression,
  pickerExpression,
} from "./picker-modes";
import { Check } from "lucide-react";

function ColorField({
  expression,
  name,
  label,
  percent = false,
  parse,
  applyLabel,
  onChange,
}: {
  expression: string;
  name: string;
  label: string;
  percent?: boolean;
  parse: (text: string) => OklchColor | null;
  applyLabel: string;
  onChange: (color: OklchColor) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState<{
    source: string;
    value: string;
    error: string | null;
  } | null>(null);
  const currentDraft = draft?.source === expression ? draft : null;
  const value = currentDraft?.value ?? expression;
  const error = currentDraft?.error;

  return (
    <form
      className="min-w-0"
      onSubmit={(event) => {
        event.preventDefault();
        const parsed = parse(value);
        if (!parsed) {
          setDraft({
            source: expression,
            value,
            error: `Enter a valid ${name} ${percent ? "percentage expression" : "color"}.`,
          });
          return;
        }
        setDraft(null);
        onChange(parsed);
      }}
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted-foreground"
        >
          {label}
        </label>
        <button
          aria-label={applyLabel}
          type="submit"
          className="inline-flex h-6 w-6 items-center justify-center rounded border border-border bg-muted/60 text-foreground transition-colors hover:bg-muted"
        >
          <Check className="size-3.5" />
        </button>
      </div>
      <input
        id={id}
        className="block w-full min-w-0 rounded border border-input bg-background px-2 py-1 font-mono text-xs tabular-nums text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        aria-label={`${name}${percent ? " percentage" : ""} value`}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        value={value}
        spellCheck={false}
        onChange={(event) => {
          setDraft({
            source: expression,
            value: event.target.value,
            error: null,
          });
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.ctrlKey && !event.metaKey) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }}
      />
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1 text-xs font-semibold text-foreground"
        >
          {error}
        </p>
      )}
    </form>
  );
}

export function ColorEditors({
  color,
  mode,
  onChange,
}: {
  color: OklchColor;
  mode: PickerMode;
  onChange: (color: OklchColor) => void;
}) {
  const gamut = colorGamut(color);

  return (
    <div className="grid gap-2.5">
      {[false, true].map((percent) => (
        <ColorField
          key={String(percent)}
          expression={pickerExpression(color, mode, percent)}
          name={cssFunctions[mode].toUpperCase()}
          label={percent ? "Editor %" : mode === "RGB" ? "Hex · sRGB" : "CSS"}
          percent={percent}
          parse={(text) => parsePickerExpression(text, mode)}
          applyLabel={percent ? "Apply percentage color" : "Apply color"}
          onChange={onChange}
        />
      ))}
      <ColorField
        expression={gamut.p3Css}
        name="Display P3"
        label="Display P3"
        parse={parseDisplayP3}
        applyLabel="Apply Display P3 color"
        onChange={onChange}
      />
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded border border-border/70 bg-muted/40 px-2.5 py-1.5 font-mono text-[11px] tabular-nums text-muted-foreground">
        <output
          aria-label="Color gamut"
          className="font-medium text-foreground"
        >
          {gamut.srgb
            ? "Within sRGB"
            : gamut.p3
              ? "Outside sRGB · within Display P3"
              : "Outside Display P3"}
        </output>
        <output aria-label="Unclipped sRGB channels">
          sRGB {gamut.srgbChannels.join(" ")}
        </output>
      </div>
    </div>
  );
}
