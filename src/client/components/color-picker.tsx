"use client";

import { useId, useRef, useState, type RefObject } from "react";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/client/components/ui/popover";
import { compactPickerModeAtom } from "@/client/lib/workspace-state";
import type { Hsl, Theme } from "@/shared/theme-config";

import {
  PICKER_MODES,
  round,
  type OklchColor,
  type PickerMode,
} from "./okhcl-picker/color";
import { ColorPlane } from "./okhcl-picker/color-plane";
import { NumericInput } from "./okhcl-picker/numeric-input";
import { PickerContrast } from "./okhcl-picker/picker-contrast";
import {
  channels,
  coordinates,
  fromCoordinates,
  parsePickerExpression,
  pickerPlanes,
  type Coordinates,
} from "./okhcl-picker/picker-modes";
import { usePlaneRenderer } from "./okhcl-picker/use-plane-renderer";
import { useThemePickerColors } from "./okhcl-picker/use-theme-picker-colors";
import { hslaToHsva, hsvaToHex } from "@uiw/react-color";
import ChromeColorPicker from "@uiw/react-color-chrome";
import { useAtom } from "jotai";

const inputClass =
  "h-9 w-full min-w-0 rounded border border-input bg-background px-1 font-mono text-base tabular-nums text-foreground sm:text-sm";

function HexField({
  hex,
  onChange,
  inputRef,
}: {
  hex: string;
  onChange: (color: OklchColor) => void;
  inputRef: RefObject<HTMLInputElement>;
}) {
  const id = useId();
  const [draft, setDraft] = useState<{
    source: string;
    value: string;
    invalid: boolean;
  } | null>(null);
  const current = draft?.source === hex ? draft : null;
  const invalid = current?.invalid ?? false;
  function apply(text: string) {
    if (!/^#?(?:[\da-f]{3}|[\da-f]{6})$/i.test(text.trim())) return false;
    const value = "#" + text.trim().replace(/^#/, "");
    const parsed = parsePickerExpression(value, "RGB");
    if (!parsed) return false;
    if (value.toLowerCase() !== hex.toLowerCase()) onChange(parsed);
    return true;
  }
  function finish() {
    if (!current) return;
    if (apply(current.value)) setDraft(null);
    else setDraft({ ...current, invalid: true });
  }
  return (
    <div className="grid min-w-0 gap-1">
      <label htmlFor={id} className="text-xs">
        Hex
      </label>
      <input
        id={id}
        ref={inputRef}
        value={current?.value ?? hex}
        className={inputClass}
        spellCheck={false}
        autoComplete="off"
        aria-invalid={invalid}
        aria-describedby={invalid ? id + "-error" : undefined}
        onChange={(event) => {
          const value = event.currentTarget.value;
          setDraft({ source: hex, value, invalid: false });
          if (/^#?[\da-f]{6}$/i.test(value)) apply(value);
        }}
        onBlur={finish}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            finish();
          }
        }}
      />
      {invalid && (
        <span id={id + "-error"} role="alert" className="text-xs">
          Use 3 or 6 hex digits.
        </span>
      )}
    </div>
  );
}

function CompactPlane({
  mode,
  color,
  values,
  onChange,
}: {
  mode: Exclude<PickerMode, "RGB">;
  color: OklchColor;
  values: Coordinates;
  onChange: (color: OklchColor) => void;
}) {
  const render = usePlaneRenderer();
  const mapping = pickerPlanes(mode)[0];
  const channel = channels[mode][mapping.fixed];
  return (
    <ColorPlane
      mode={mode}
      color={color}
      values={values}
      mapping={mapping}
      render={render}
      onChange={onChange}
      control={
        <input
          type="range"
          className="w-full"
          aria-label={channel.name + " slider"}
          min={0}
          max={channel.max}
          step={channel.step}
          value={values[mapping.fixed]}
          onChange={(event) => {
            const next: Coordinates = [...values];
            next[mapping.fixed] = event.currentTarget.valueAsNumber;
            onChange(fromCoordinates(next, mode));
          }}
        />
      }
    />
  );
}

function CompactEditor({
  themeKey,
  mode: paletteMode,
}: {
  themeKey: keyof Theme;
  mode?: "light" | "dark";
}) {
  const [mode, setMode] = useAtom(compactPickerModeAtom);
  const hexInput = useRef<HTMLInputElement>(null);
  const { theme, colorFor, changeColor } = useThemePickerColors(paletteMode);
  const actual = theme[themeKey];
  const picked = colorFor(themeKey);
  const hsva = hslaToHsva({ ...actual, a: 1 });
  const hex = hsvaToHex(hsva);
  const values: Coordinates =
    mode === "RGB"
      ? [
          parseInt(hex.slice(1, 3), 16),
          parseInt(hex.slice(3, 5), 16),
          parseInt(hex.slice(5, 7), 16),
        ]
      : coordinates(picked, mode);
  const change = (next: OklchColor) => changeColor(themeKey, next);
  return (
    <div className="grid gap-2">
      <select
        aria-label="Color mode"
        value={mode}
        className="h-9 rounded border border-input bg-background px-2 text-sm"
        onChange={(event) => {
          const selected = PICKER_MODES.find((m) => m === event.target.value);
          if (selected) setMode(selected);
        }}
      >
        {PICKER_MODES.map((m) => (
          <option key={m}>{m}</option>
        ))}
      </select>
      {mode === "RGB" ? (
        <ChromeColorPicker
          className="!w-full"
          color={actual.s === 0 ? { ...hsva, h: picked.h } : hsva}
          showEditableInput={false}
          showAlpha={false}
          onChange={({ hsl }) =>
            change(fromCoordinates([hsl.h, hsl.s, hsl.l], "HSL"))
          }
        />
      ) : (
        <CompactPlane
          mode={mode}
          color={picked}
          values={values}
          onChange={change}
        />
      )}
      <div className="grid grid-cols-[1.4fr_repeat(3,minmax(0,1fr))] items-start gap-1">
        <HexField hex={hex} onChange={change} inputRef={hexInput} />
        {channels[mode].map((channel, i) => {
          const displayed = round(values[i]!, -Math.log10(channel.step));
          return (
            <label
              key={mode + channel.name}
              className="grid min-w-0 gap-1 text-xs"
            >
              {channel.name}
              <NumericInput
                className={
                  inputClass +
                  " [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                }
                aria-label={channel.name}
                min={0}
                max={channel.max}
                step={channel.step}
                value={displayed}
                onValueChange={(value) => {
                  if (value === displayed) return;
                  const next: Coordinates = [...values];
                  next[i] = value;
                  change(fromCoordinates(next, mode));
                }}
              />
            </label>
          );
        })}
      </div>
      <PickerContrast
        colorKey={themeKey}
        mode={paletteMode}
        focusPicker={hexInput}
      />
    </div>
  );
}

export function ColorPicker({
  id,
  color,
  themeKey,
  label,
  mode,
}: {
  id: string;
  color: Hsl;
  themeKey: keyof Theme;
  label: string;
  mode?: "light" | "dark";
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          aria-label={label}
          title={label}
          className="size-6 flex-shrink-0 overflow-hidden rounded border"
        >
          <svg className="size-full" aria-hidden="true">
            <rect
              width="100%"
              height="100%"
              fill={hsvaToHex(hslaToHsva({ ...color, a: 1 }))}
            />
          </svg>
        </button>
      </PopoverTrigger>
      <PopoverContent
        aria-label={label + " color picker"}
        collisionPadding={8}
        className="max-h-[var(--radix-popover-content-available-height)] w-80 max-w-[calc(100vw-1rem)] overflow-y-auto p-3"
      >
        <CompactEditor themeKey={themeKey} mode={mode} />
      </PopoverContent>
    </Popover>
  );
}
