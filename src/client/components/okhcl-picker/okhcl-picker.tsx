"use client";

import { useEffect, useId, useRef, useState } from "react";

import { Button } from "@/client/components/ui/button";
import { cn } from "@/client/lib/cn";
import { useResolvedTheme } from "@/client/lib/use-resolved-theme";
import {
  secondarySeedAtom,
  useActiveTheme,
  useGenerateTheme,
  useSetThemeConfig,
} from "@/client/lib/use-theme-config";
import {
  createContrastHsl,
  primaryForeground,
} from "@/shared/create-theme-config";
import { type Hsl } from "@/shared/theme-config";

import {
  colorGamut,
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
import { useAtom } from "jotai";
import { ChevronDown, Plus, Sparkles, X } from "lucide-react";

type ColorSlot = "primary" | "secondary";

const hslKey = (hsl: Hsl) => `${hsl.h},${hsl.s},${hsl.l}`;

export function OkhclThemePicker() {
  const appTheme = useResolvedTheme();
  const activeTheme = useActiveTheme();
  const setThemeConfig = useSetThemeConfig();
  const [panels, setPanels] = useState<{ id: number; mode: PickerMode }[]>([
    { id: 0, mode: "OKHCL" },
    { id: 1, mode: "RGB" },
  ]);
  const nextPanelId = useRef(2);
  const pickerGroupId = useId();
  const addPickerButton = useRef<HTMLButtonElement>(null);
  const [slot, setSlot] = useState<ColorSlot>("primary");
  const [secondarySeed, setSecondarySeed] = useAtom(secondarySeedAtom);
  const useSecondary = secondarySeed !== null;
  const generate = useGenerateTheme();

  const [primaryColor, setPrimaryColor] = useState<OklchColor>(() =>
    activeTheme
      ? hslToOklch(activeTheme.primary)
      : { l: 0.62, c: 0.18, h: 265, a: 1 },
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
    const secondary = secondarySeed ?? activeTheme.secondary;
    const currentSecondaryKey = hslKey(secondary);
    if (currentSecondaryKey !== lastEmittedSecondaryRef.current) {
      lastEmittedSecondaryRef.current = currentSecondaryKey;
      setSecondaryColor(hslToOklch(secondary));
    }
  }, [activeTheme, secondarySeed]);

  const activeColor =
    slot === "secondary" && useSecondary ? secondaryColor : primaryColor;

  const applySlotColor = (targetSlot: ColorSlot, next: OklchColor) => {
    const hsl = oklchToHsl(next);
    const key = hslKey(hsl);

    if (targetSlot === "primary") {
      lastEmittedPrimaryRef.current = key;
      setPrimaryColor(next);
    } else {
      lastEmittedSecondaryRef.current = key;
      setSecondaryColor(next);
      setSecondarySeed(hsl);
    }

    if (!appTheme) return;
    const fg =
      targetSlot === "primary"
        ? primaryForeground(hsl)
        : createContrastHsl(hsl);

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
    applySlotColor(
      slot === "secondary" && useSecondary ? "secondary" : "primary",
      next,
    );
  };

  const handleEnableSecondary = () => {
    setSecondarySeed(activeTheme?.secondary ?? oklchToHsl(secondaryColor));
    setSlot("secondary");
  };

  const handleClearSecondary = () => {
    setSecondarySeed(null);
    setSlot("primary");
  };

  const primaryHex = sampleColor(cssColor(primaryColor)).hex;
  const secondaryHex = sampleColor(cssColor(secondaryColor)).hex;

  return (
    <div className="okhcl-picker flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">
            Color pickers
          </h2>
          <p className="text-xs text-muted-foreground">
            Pick primary and optional secondary, then generate the theme
          </p>
        </div>
        <Button
          ref={addPickerButton}
          variant="outline"
          onClick={() => {
            const mode =
              PICKER_MODES.find(
                (m) => !panels.some((panel) => panel.mode === m),
              ) ?? "OKHCL";
            setPanels([...panels, { id: nextPanelId.current++, mode }]);
          }}
        >
          <Plus size={15} />
          Add picker
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setSlot("primary")}
          aria-pressed={slot === "primary" || !useSecondary}
          className={cn(
            "flex min-w-0 items-center gap-2.5 rounded-lg border p-2.5 text-left transition-all",
            slot === "primary" || !useSecondary
              ? "border-foreground bg-accent/50 ring-1 ring-foreground/20"
              : "border-border bg-card hover:bg-accent/30",
          )}
        >
          <svg
            className="size-8 shrink-0 rounded-md border border-black/15 shadow-inner"
            aria-hidden="true"
          >
            <rect width="100%" height="100%" fill={cssColor(primaryColor)} />
          </svg>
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
              <svg
                className="size-8 shrink-0 rounded-md border border-black/15 shadow-inner"
                aria-hidden="true"
              >
                <rect
                  width="100%"
                  height="100%"
                  fill={cssColor(secondaryColor)}
                />
              </svg>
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
        onClick={generate}
        className="w-full gap-2 font-medium"
      >
        <Sparkles className="size-4" />
        {useSecondary
          ? "Generate Theme from Primary + Secondary"
          : "Generate Theme from Primary"}
      </Button>

      <div className="grid grid-cols-2 gap-2">
        {[
          ["sRGB", sampleColor(cssColor(activeColor)).rgb],
          ["Display P3", colorGamut(activeColor).p3Css],
        ].map(([label, fill]) => (
          <figure key={label}>
            <svg
              aria-hidden="true"
              className="h-12 w-full rounded border"
              width="100%"
            >
              <rect width="100%" height="100%" fill={fill} />
            </svg>
            <figcaption className="text-xs">{label}</figcaption>
          </figure>
        ))}
      </div>
      <div className="grid min-w-0 auto-cols-[minmax(10rem,1fr)] grid-flow-col items-start gap-3 overflow-x-auto p-1">
        {panels.map((panel, index) => (
          <PickerPanel
            key={panel.id}
            mode={panel.mode}
            selectId={`${pickerGroupId}-${panel.id}`}
            focusOnMount={panel.id >= 2}
            activeColor={activeColor}
            handleColorChange={handleColorChange}
            onMode={(mode) =>
              setPanels(
                panels.map((p) => (p.id === panel.id ? { ...p, mode } : p)),
              )
            }
            onClose={() => {
              const neighbor = panels[index + 1] ?? panels[index - 1];
              const target = neighbor
                ? document.getElementById(`${pickerGroupId}-${neighbor.id}`)
                : addPickerButton.current;
              target?.focus();
              setPanels(panels.filter((p) => p.id !== panel.id));
            }}
          />
        ))}
      </div>
    </div>
  );
}

function PickerPanel({
  mode,
  selectId,
  focusOnMount,
  activeColor,
  handleColorChange,
  onMode,
  onClose,
}: {
  mode: PickerMode;
  selectId: string;
  focusOnMount: boolean;
  activeColor: OklchColor;
  handleColorChange: (color: OklchColor) => void;
  onMode: (mode: PickerMode) => void;
  onClose: () => void;
}) {
  const id = useId();
  const render = usePlaneRenderer();
  const [showEditors, setShowEditors] = useState(false);
  const values = coordinates(activeColor, mode);
  const config = channels[mode];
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
        className="picker-channel mb-2 grid items-center gap-1.5 text-xs"
        key={channel.name}
      >
        <label
          htmlFor={`${id}-${channel.name}`}
          className="font-mono text-[11px] font-medium text-muted-foreground"
        >
          {channel.name}
        </label>
        <div className="relative">
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full rounded"
          >
            <defs>
              <linearGradient id={`${id}-gradient-${index}`}>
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
              fill={`url(#${id}-gradient-${index})`}
            />
          </svg>
          <input
            id={`${id}-${channel.name}`}
            aria-label={channel.name}
            type="range"
            min="0"
            max={100}
            step={0.1}
            value={(value / channel.max) * 100}
            className="okhcl-range relative block bg-transparent"
            onChange={(e) =>
              change((Number(e.target.value) / 100) * channel.max)
            }
          />
        </div>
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
    <section
      aria-label={mode + " picker"}
      className="grid min-w-0 gap-3 @container"
    >
      <div className="flex items-center justify-between">
        <select
          id={selectId}
          autoFocus={focusOnMount}
          aria-label="Picker type"
          className="rounded border bg-background px-2 py-1 text-sm"
          value={mode}
          onChange={(event) => {
            const selected = PICKER_MODES.find((m) => m === event.target.value);
            if (selected) onMode(selected);
          }}
        >
          {PICKER_MODES.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <Button
          variant="ghost"
          size="icon"
          aria-label={"Close " + mode + " picker"}
          onClick={onClose}
        >
          <X size={15} />
        </Button>
      </div>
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

      <div className="break-words rounded-md border border-border bg-muted/30 px-2.5 py-2 font-mono text-xs tabular-nums text-foreground">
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
    </section>
  );
}
