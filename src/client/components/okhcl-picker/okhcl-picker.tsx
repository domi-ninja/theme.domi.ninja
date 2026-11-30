"use client";

import { useEffect, useId, useRef } from "react";

import { GenerateShortcut } from "@/client/components/generate-shortcut";
import { ThemeAppearanceControls } from "@/client/components/theme-appearance-controls";
import { Button } from "@/client/components/ui/button";
import { cn } from "@/client/lib/cn";
import { useResolvedTheme } from "@/client/lib/use-resolved-theme";
import {
  accentSeedAtom,
  defaultConfig,
  secondarySeedAtom,
  useActiveTheme,
  useGenerateTheme,
  useSetThemeConfig,
} from "@/client/lib/use-theme-config";
import { panelsAtom, picksAtom, slotAtom } from "@/client/lib/workspace-state";
import { updateThemeSeed } from "@/shared/create-theme-config";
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

const slots = ["primary", "secondary", "accent"] as const;
type ColorSlot = (typeof slots)[number];
const labels = { primary: "Primary", secondary: "Secondary", accent: "Accent" };

const hslKey = (hsl: Hsl) => `${hsl.h},${hsl.s},${hsl.l}`;

export function OkhclThemePicker() {
  const appTheme = useResolvedTheme();
  const activeTheme = useActiveTheme();
  const setThemeConfig = useSetThemeConfig();
  const [panels, setPanels] = useAtom(panelsAtom);
  const focusPanel = useRef<number | null>(null);
  const pickerGroupId = useId();
  const addPickerButton = useRef<HTMLButtonElement>(null);
  const [slot, setSlot] = useAtom(slotAtom);
  const [secondarySeed, setSecondarySeed] = useAtom(secondarySeedAtom);
  const [accentSeed, setAccentSeed] = useAtom(accentSeedAtom);
  const seeds = { secondary: secondarySeed, accent: accentSeed };
  const seedSetters = { secondary: setSecondarySeed, accent: setAccentSeed };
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

  // Keep the original wide-gamut pick while its sRGB theme token still matches.
  const [picks, setPicks] = useAtom(picksAtom);
  const theme = activeTheme ?? defaultConfig.light;
  const selectedSlot = slot !== "primary" && !seeds[slot] ? "primary" : slot;
  const enabled = (name: ColorSlot) =>
    name === "primary" || seeds[name] !== null;
  function slotColor(name: ColorSlot) {
    const value =
      name === "primary" ? theme.primary : (seeds[name] ?? theme[name]);
    const pick = picks[name];
    return pick?.key === hslKey(value) ? pick.color : hslToOklch(value);
  }
  const activeColor = slotColor(selectedSlot);
  function handleColorChange(next: OklchColor) {
    if (!appTheme) return;
    const hsl = oklchToHsl(next);
    setPicks((prev) => ({
      ...prev,
      [selectedSlot]: { key: hslKey(hsl), color: next },
    }));
    if (selectedSlot !== "primary") seedSetters[selectedSlot](hsl);
    setThemeConfig(
      (prev) => ({
        ...prev,
        [appTheme]: updateThemeSeed(prev[appTheme], selectedSlot, hsl),
      }),
      false,
    );
  }

  return (
    <div className="okhcl-picker flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">
            Color pickers
          </h2>
        </div>
        <Button
          ref={addPickerButton}
          variant="outline"
          onClick={() => {
            const mode =
              PICKER_MODES.find(
                (m) => !panels.some((panel) => panel.mode === m),
              ) ?? "OKHCL";
            const id = Math.max(1, ...panels.map((p) => p.id)) + 1;
            focusPanel.current = id;
            setPanels([...panels, { id, mode }]);
          }}
        >
          <Plus size={15} />
          Add picker
        </Button>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-2">
        {slots.map((name) => {
          if (name !== "primary" && !enabled(name))
            return (
              <Button
                key={name}
                variant="outline"
                className="h-auto min-h-12 gap-1 whitespace-normal border-dashed text-xs"
                onClick={() => {
                  seedSetters[name](theme[name]);
                  setSlot(name);
                }}
              >
                <Plus size={14} />
                Add {labels[name]} (optional)
              </Button>
            );
          const fill = cssColor(slotColor(name));
          return (
            <div
              key={name}
              className={cn(
                "flex min-w-0 items-center rounded-lg border px-2 py-1",
                name === selectedSlot
                  ? "border-foreground bg-accent/50"
                  : "bg-card",
              )}
            >
              <button
                type="button"
                aria-pressed={name === selectedSlot}
                onClick={() => setSlot(name)}
                className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left"
              >
                <svg
                  className="size-7 shrink-0 rounded-md border"
                  aria-hidden="true"
                >
                  <rect width="100%" height="100%" fill={fill} />
                </svg>
                <span className="min-w-0 text-xs">
                  <strong className="block">{labels[name]}</strong>
                  <span className="block truncate font-mono">
                    {sampleColor(fill).hex}
                  </span>
                </span>
              </button>
              {name !== "primary" && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-6 shrink-0"
                  aria-label={`Remove ${name} color`}
                  onClick={() => {
                    seedSetters[name](null);
                    if (slot === name) setSlot("primary");
                  }}
                >
                  <X size={14} />
                </Button>
              )}
            </div>
          );
        })}
      </div>

      <ThemeAppearanceControls />
      <Button
        type="button"
        ref={generateButton}
        aria-keyshortcuts="Control+Enter Meta+Enter"
        onClick={generate}
        className="h-auto min-h-10 w-full flex-wrap gap-x-2 gap-y-0.5 whitespace-normal font-medium"
      >
        <Sparkles className="size-4" />
        <span>
          Generate theme based on{" "}
          {new Intl.ListFormat("en", {
            style: "long",
            type: "conjunction",
          }).format(slots.filter(enabled))}
        </span>
        <GenerateShortcut />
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
            focusOnMount={focusPanel.current === panel.id}
            showEditors={!!panel.expanded}
            toggleEditors={() =>
              setPanels((prev) =>
                prev.map((p) =>
                  p.id === panel.id ? { ...p, expanded: !p.expanded } : p,
                ),
              )
            }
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
  showEditors,
  toggleEditors,
  mode,
  selectId,
  focusOnMount,
  activeColor,
  handleColorChange,
  onMode,
  onClose,
}: {
  mode: PickerMode;
  showEditors: boolean;
  toggleEditors: () => void;
  selectId: string;
  focusOnMount: boolean;
  activeColor: OklchColor;
  handleColorChange: (color: OklchColor) => void;
  onMode: (mode: PickerMode) => void;
  onClose: () => void;
}) {
  const id = useId();
  const render = usePlaneRenderer();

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
          onClick={toggleEditors}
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
