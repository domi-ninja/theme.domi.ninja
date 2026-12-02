"use client";

import { useId, useRef, useState, type RefObject } from "react";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/client/components/ui/popover";
import { cn } from "@/client/lib/cn";
import { compactPickerModeAtom } from "@/client/lib/workspace-state";
import type { Hsl, Theme } from "@/shared/theme-config";

import { PICKER_MODES, round, type OklchColor } from "./okhcl-picker/color";
import { ColorPlane } from "./okhcl-picker/color-plane";
import { NumericInput } from "./okhcl-picker/numeric-input";
import { PickerContrast } from "./okhcl-picker/picker-contrast";
import {
  channels,
  coordinateCss,
  coordinates,
  fromCoordinates,
  parsePickerExpression,
  pickerPlanes,
  type Coordinates,
} from "./okhcl-picker/picker-modes";
import { usePlaneRenderer } from "./okhcl-picker/use-plane-renderer";
import { useThemePickerColors } from "./okhcl-picker/use-theme-picker-colors";
import { hslaToHsva, hsvaToHex } from "@uiw/react-color";
import { useAtom } from "jotai";

const hexInputClass =
  "h-8 w-full min-w-0 rounded border border-input bg-background px-2 font-mono text-xs tabular-nums text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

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
      <div className="flex items-center gap-1.5">
        <label
          htmlFor={id}
          className="shrink-0 font-mono text-[11px] font-medium"
        >
          Hex
        </label>
        <input
          id={id}
          ref={inputRef}
          value={current?.value ?? hex}
          className={hexInputClass}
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
      </div>
      {invalid && (
        <span id={id + "-error"} role="alert" className="text-[11px]">
          Use 3 or 6 hex digits.
        </span>
      )}
    </div>
  );
}

function CompactEditor({
  themeKey,
  mode: paletteMode,
}: {
  themeKey: keyof Theme;
  mode?: "light" | "dark";
}) {
  const id = useId();
  const [mode, setMode] = useAtom(compactPickerModeAtom);
  const [planeIndex, setPlaneIndex] = useState(0);
  const hexInput = useRef<HTMLInputElement>(null);
  const render = usePlaneRenderer();
  const { theme, colorFor, changeColor } = useThemePickerColors(paletteMode);
  const actual = theme[themeKey];
  const picked = colorFor(themeKey);
  const hex = hsvaToHex(hslaToHsva({ ...actual, a: 1 }));
  const values: Coordinates = coordinates(picked, mode);
  const config = channels[mode];
  const planes = pickerPlanes(mode);
  const mapping = planes[planeIndex % planes.length]!;
  const change = (next: OklchColor) => changeColor(themeKey, next);
  const cycleAxes = () =>
    setPlaneIndex((current) => (current + 1) % planes.length);

  return (
    <div className="grid gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <select
          aria-label="Color mode"
          value={mode}
          className="h-8 rounded border border-input bg-background px-2 text-xs font-medium text-foreground"
          onChange={(event) => {
            const selected = PICKER_MODES.find((m) => m === event.target.value);
            if (selected) setMode(selected);
          }}
        >
          {PICKER_MODES.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>

        <div
          role="group"
          aria-label="Chart axes"
          className="inline-flex h-8 items-center rounded border border-input bg-background p-0.5 font-mono text-[11px]"
        >
          {planes.map((plane, index) => {
            const xName = config[plane.x].name;
            const yName = config[plane.y].name;
            const fixedName = config[plane.fixed].name;
            const shortLabel = `${xName[0]}×${yName[0]}`;
            const active = index === planeIndex % planes.length;
            return (
              <button
                key={plane.fixed}
                type="button"
                aria-pressed={active}
                aria-label={`${xName} × ${yName} plane (fixed ${fixedName})`}
                title={`${xName} × ${yName} (fixed ${fixedName})`}
                onClick={() => setPlaneIndex(index)}
                className={cn(
                  "h-full rounded-sm px-2 font-medium transition-colors",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-foreground hover:bg-accent",
                )}
              >
                {shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      <ColorPlane
        mode={mode}
        color={picked}
        values={values}
        mapping={mapping}
        render={render}
        onChange={change}
        onCycleAxes={cycleAxes}
      />

      <div className="grid gap-1.5">
        {config.map((channel, index) => {
          const value = values[index]!;
          const isFixed = index === mapping.fixed;
          const decimals = Math.max(0, Math.round(-Math.log10(channel.step)));
          const displayed = round(value, decimals);
          const updateChannel = (val: number) => {
            const next: Coordinates = [...values];
            next[index] = val;
            change(fromCoordinates(next, mode, 1));
          };
          const paint = (val: number) => {
            const next: Coordinates = [...values];
            next[index] = val;
            return coordinateCss(next, mode);
          };

          return (
            <div
              key={`${mode}-${channel.name}`}
              className="grid grid-cols-[64px_minmax(0,1fr)_64px] items-center gap-1.5 text-xs"
            >
              <label
                htmlFor={`${id}-slider-${index}`}
                className={cn(
                  "truncate font-mono text-[11px]",
                  isFixed
                    ? "font-semibold text-foreground"
                    : "font-medium text-muted-foreground",
                )}
                title={
                  isFixed
                    ? `${channel.name} (fixed chart axis)`
                    : `${channel.name} (chart axis)`
                }
              >
                {channel.name}
              </label>

              <div className="relative">
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full rounded"
                >
                  <defs>
                    <linearGradient id={`${id}-grad-${mode}-${index}`}>
                      {Array.from({ length: 37 }, (_, i) => (
                        <stop
                          key={i}
                          offset={i / 36}
                          stopColor={paint((i / 36) * channel.max)}
                        />
                      ))}
                    </linearGradient>
                  </defs>
                  <rect
                    width="100%"
                    height="100%"
                    fill={`url(#${id}-grad-${mode}-${index})`}
                  />
                </svg>
                <input
                  id={`${id}-slider-${index}`}
                  aria-label={`${channel.name} slider`}
                  type="range"
                  min={0}
                  max={100}
                  step={0.1}
                  value={(value / channel.max) * 100}
                  className="okhcl-range relative block bg-transparent"
                  onChange={(event) =>
                    updateChannel(
                      (Number(event.currentTarget.value) / 100) * channel.max,
                    )
                  }
                />
              </div>

              <div className="flex h-7 items-center rounded border border-input bg-background px-1.5 font-mono text-[11px] tabular-nums text-muted-foreground">
                <NumericInput
                  aria-label={channel.name}
                  min={0}
                  max={channel.max}
                  step={channel.step}
                  value={displayed}
                  onValueChange={(val) => {
                    if (val === displayed) return;
                    updateChannel(val);
                  }}
                  className="w-full min-w-0 appearance-none bg-transparent text-right text-foreground focus:outline-none [&::-webkit-inner-spin-button]:appearance-none"
                />
                {channel.unit && <span className="ml-0.5">{channel.unit}</span>}
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-2 border-t border-border/60 pt-2">
        <svg
          className="size-8 shrink-0 rounded border border-input"
          aria-hidden="true"
        >
          <rect width="100%" height="100%" fill={hex} />
        </svg>
        <HexField hex={hex} onChange={change} inputRef={hexInput} />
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
