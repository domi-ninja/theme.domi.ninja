"use client";

import { useEffect, useId, useRef, useState } from "react";

import { Button } from "@/client/components/ui/button";
import { cn } from "@/client/lib/cn";
import { useResolvedTheme } from "@/client/lib/use-resolved-theme";
import {
  useActiveTheme,
  useSetThemeConfig,
} from "@/client/lib/use-theme-config";
import {
  createContrastHsl,
  createThemeConfig,
} from "@/shared/create-theme-config";
import { type Hsl } from "@/shared/theme-config";

import { ChevronDown, Plus, Sparkles, X } from "lucide-react";

import {
  cssColor,
  hslToOklch,
  oklchToHsl,
  PICKER_MODES,
  round,
  sampleColor,
  type OklchColor,
  type PickerMode,
} from "./color";
import { ColorEditors } from "./color-editors";
import { ColorPlane } from "./color-plane";
import { NumericInput } from "./numeric-input";
import {
  channels,
  coordinateCss,
  coordinates,
  fromCoordinates,
  pickerPlanes,
  type Coordinates,
} from "./picker-modes";
import { usePlaneRenderer } from "./use-plane-renderer";

type ColorSlot = "primary" | "secondary";

const hslKey = (hsl: Hsl) => `${hsl.h},${hsl.s},${hsl.l}`;

export function OkhclThemePicker() {
  const id = useId();
  const appTheme = useResolvedTheme();
  const activeTheme = useActiveTheme();
  const setThemeConfig = useSetThemeConfig();
  const render = usePlaneRenderer();

  const [mode, setMode] = useState<PickerMode>("OKHCL");
  const [slot, setSlot] = useState<ColorSlot>("primary");
  const [useSecondary, setUseSecondary] = useState(false);
  const [showEditors, setShowEditors] = useState(false);

  const [primaryColor, setPrimaryColor] = useState<OklchColor>(() =>
    activeTheme ? hslToOklch(activeTheme.primary) : { l: 0.62, c: 0.18, h: 265, a: 1 },
  );
  const [secondaryColor, setSecondaryColor] = useState<OklchColor>(() =>
    activeTheme
      ? hslToOklch(activeTheme.secondary)
      : { l: 0.68, c: 0.14, h: 185, a: 1 },
  );

  const lastEmittedPrimaryRef = useRef<string | null>(null);
  const lastEmittedSecondaryRef = useRef<string | null>(null);

  useEffect(() => {
    if (!activeTheme) return;
    const currentPrimaryKey = hslKey(activeTheme.primary);
    if (currentPrimaryKey !== lastEmittedPrimaryRef.current) {
      lastEmittedPrimaryRef.current = currentPrimaryKey;
      setPrimaryColor(hslToOklch(activeTheme.primary));
    }
    const currentSecondaryKey = hslKey(activeTheme.secondary);
    if (currentSecondaryKey !== lastEmittedSecondaryRef.current) {
      lastEmittedSecondaryRef.current = currentSecondaryKey;
      setSecondaryColor(hslToOklch(activeTheme.secondary));
    }
  }, [activeTheme]);

  const activeColor = slot === "secondary" && useSecondary ? secondaryColor : primaryColor;
  const values = coordinates(activeColor, mode);
  const config = channels[mode];

  const applySlotColor = (targetSlot: ColorSlot, next: OklchColor) => {
    const hsl = oklchToHsl(next);
    const key = hslKey(hsl);

    if (targetSlot === "primary") {
      lastEmittedPrimaryRef.current = key;
      setPrimaryColor(next);
    } else {
      lastEmittedSecondaryRef.current = key;
      setSecondaryColor(next);
    }

    if (!appTheme) return;
    const fg = createContrastHsl(hsl);

    setThemeConfig((prev) => {
      const current = prev[appTheme];
      if (targetSlot === "primary") {
        return {
          ...prev,
          [appTheme]: {
            ...current,
            primary: hsl,
            primaryForeground: fg,
            ring: hsl,
            "chart-1": hsl,
          },
        };
      }
      return {
        ...prev,
        [appTheme]: {
          ...current,
          secondary: hsl,
          secondaryForeground: fg,
          "chart-2": hsl,
        },
      };
    }, false);
  };

  const handleColorChange = (next: OklchColor) => {
    applySlotColor(slot === "secondary" && useSecondary ? "secondary" : "primary", next);
  };

  const handleEnableSecondary = () => {
    setUseSecondary(true);
    setSlot("secondary");
  };

  const handleClearSecondary = () => {
    setUseSecondary(false);
    setSlot("primary");
  };

  const handleGenerateTheme = () => {
    const primaryHsl = oklchToHsl(primaryColor);
    const secondaryHsl = useSecondary ? oklchToHsl(secondaryColor) : undefined;
    const generated = createThemeConfig(primaryHsl, secondaryHsl);
    lastEmittedPrimaryRef.current = hslKey(generated.light.primary);
    lastEmittedSecondaryRef.current = hslKey(generated.light.secondary);
    setThemeConfig(generated, true);
  };

  const primaryHex = sampleColor(cssColor(primaryColor)).hex;
  const secondaryHex = sampleColor(cssColor(secondaryColor)).hex;

  const sliders = config.map((channel, index) => {
    const value = values[index]!;
    const change = (val: number) => {
      const next: Coordinates = [...values];
      next[index] = val;
      handleColorChange(fromCoordinates(next, mode, 1));
    };
    const paint = (val: number) => {
      const next: Coordinates = [...values];
      next[index] = val;
      return coordinateCss(next, mode);
    };

    return (
      <div
        className="mb-2 grid grid-cols-[68px_minmax(0,1fr)_64px_56px] items-center gap-1.5 text-xs"
        key={channel.name}
      >
        <label
          htmlFor={`${id}-${channel.name}`}
          className="font-mono text-[11px] font-medium text-muted-foreground"
        >
          {channel.name}
        </label>
        <input
          id={`${id}-${channel.name}`}
          aria-label={channel.name}
          type="range"
          min="0"
          max={100}
          step={0.1}
          value={(value / channel.max) * 100}
          className="okhcl-range"
          style={{
            backgroundImage: `linear-gradient(to right, ${Array.from({ length: 37 }, (_, i) => paint((i / 36) * channel.max)).join(",")})`,
          }}
          onChange={(e) => change((Number(e.target.value) / 100) * channel.max)}
        />
        <div className="flex items-center rounded border border-input bg-background px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
          <NumericInput
            aria-label={`${channel.name} value`}
            min={0}
            max={channel.max}
            step={channel.step}
            value={round(value, 3)}
            onValueChange={change}
            className="w-full min-w-0 appearance-none bg-transparent text-right text-foreground focus:outline-none [&::-webkit-inner-spin-button]:appearance-none"
          />
          {channel.unit && <span className="ml-0.5">{channel.unit}</span>}
        </div>
        <div className="flex items-center rounded border border-input bg-background px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
          <NumericInput
            aria-label={`${channel.name} percentage`}
            min={0}
            max={100}
            step={0.1}
            value={round((value / channel.max) * 100, 1)}
            onValueChange={(pct) => change((pct / 100) * channel.max)}
            className="w-full min-w-0 appearance-none bg-transparent text-right text-foreground focus:outline-none [&::-webkit-inner-spin-button]:appearance-none"
          />
          <span className="ml-0.5">%</span>
        </div>
      </div>
    );
  });

  return (
    <div className="okhcl-picker flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">
            OKHCL Color Picker
          </h2>
          <p className="text-xs text-muted-foreground">
            Pick primary and optional secondary, then generate the theme
          </p>
        </div>
        <div
          role="group"
          aria-label="Color picker space"
          className="inline-flex rounded-md border border-border bg-muted/50 p-0.5 font-mono text-[11px]"
        >
          {PICKER_MODES.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              aria-pressed={mode === m}
              className={cn(
                "rounded px-2 py-1 font-medium transition-colors",
                mode === m
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setSlot("primary")}
          aria-pressed={slot === "primary"}
          className={cn(
            "flex min-w-0 items-center gap-2.5 rounded-lg border p-2.5 text-left transition-all",
            slot === "primary"
              ? "border-foreground bg-accent/50 ring-1 ring-foreground/20"
              : "border-border bg-card hover:bg-accent/30",
          )}
        >
          <span
            className="size-8 shrink-0 rounded-md border border-black/15 shadow-inner"
            style={{ backgroundColor: cssColor(primaryColor) }}
            aria-hidden="true"
          />
          <span className="min-w-0">
            <span className="block text-xs font-semibold">Primary</span>
            <span className="block truncate font-mono text-[11px] tabular-nums text-muted-foreground">
              {primaryHex}
            </span>
          </span>
        </button>

        {useSecondary ? (
          <div
            className={cn(
              "flex min-w-0 items-center gap-1 rounded-lg border p-2.5 transition-all",
              slot === "secondary"
                ? "border-foreground bg-accent/50 ring-1 ring-foreground/20"
                : "border-border bg-card hover:bg-accent/30",
            )}
          >
            <button
              type="button"
              onClick={() => setSlot("secondary")}
              aria-pressed={slot === "secondary"}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
            >
              <span
                className="size-8 shrink-0 rounded-md border border-black/15 shadow-inner"
                style={{ backgroundColor: cssColor(secondaryColor) }}
                aria-hidden="true"
              />
              <span className="min-w-0">
                <span className="block text-xs font-semibold">Secondary</span>
                <span className="block truncate font-mono text-[11px] tabular-nums text-muted-foreground">
                  {secondaryHex}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={handleClearSecondary}
              aria-label="Remove secondary color"
              title="Use auto-generated secondary"
              className="inline-flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleEnableSecondary}
            className="flex min-w-0 items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/20 p-2.5 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/50 hover:bg-muted/40 hover:text-foreground"
          >
            <Plus className="size-4 shrink-0" />
            <span className="truncate">Add Secondary (optional)</span>
          </button>
        )}
      </div>

      <Button
        type="button"
        onClick={handleGenerateTheme}
        className="w-full gap-2 font-medium"
      >
        <Sparkles className="size-4" />
        {useSecondary
          ? "Generate Theme from Primary + Secondary"
          : "Generate Theme from Primary"}
      </Button>

      <div className="grid gap-3.5">
        {pickerPlanes(mode).map((mapping) => (
          <ColorPlane
            key={mapping.fixed}
            color={activeColor}
            mode={mode}
            values={values}
            mapping={mapping}
            control={sliders[mapping.fixed]}
            render={render}
            onChange={handleColorChange}
          />
        ))}
      </div>

      <div className="rounded-md border border-border bg-muted/30 px-2.5 py-2 font-mono text-xs tabular-nums text-foreground">
        {coordinateCss(
          [round(values[0], 3), round(values[1], 3), round(values[2], 3)],
          mode,
        )}
      </div>

      <div className="rounded-lg border border-border">
        <button
          type="button"
          onClick={() => setShowEditors((prev) => !prev)}
          aria-expanded={showEditors}
          className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <span>CSS, Display P3 &amp; Gamut</span>
          <ChevronDown
            className={cn(
              "size-4 transition-transform",
              showEditors && "rotate-180",
            )}
          />
        </button>
        {showEditors && (
          <div className="border-t border-border p-3">
            <ColorEditors
              color={activeColor}
              mode={mode}
              onChange={handleColorChange}
            />
          </div>
        )}
      </div>
    </div>
  );
}
