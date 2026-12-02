"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

import { cssColor, type OklchColor, type PickerMode } from "./color";
import {
  channels,
  fromCoordinates,
  type Coordinates,
  type PlaneMapping,
} from "./picker-modes";
import { type usePlaneRenderer } from "./use-plane-renderer";
import { ArrowLeftRight } from "lucide-react";

export function ColorPlane({
  color,
  mode,
  values,
  mapping,
  control,
  render,
  onChange,
  onCycleAxes,
}: {
  color: OklchColor;
  mode: PickerMode;
  values: Coordinates;
  mapping: PlaneMapping;
  control?: ReactNode;
  render: ReturnType<typeof usePlaneRenderer>;
  onChange: (color: OklchColor) => void;
  onCycleAxes?: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const controlsId = useId();
  const config = channels[mode];
  const fixedValue = values[mapping.fixed];
  const name = `${mode} ${config[mapping.x].name} × ${config[mapping.y].name}`;

  useEffect(() => {
    if (canvas.current) {
      render({ mode, mapping, fixedValue }, canvas.current);
    }
  }, [mode, mapping, fixedValue, render]);

  const xPct = Math.max(
    0,
    Math.min(100, (values[mapping.x] / config[mapping.x].max) * 100),
  );
  const yPct = Math.max(
    0,
    Math.min(100, (1 - values[mapping.y] / config[mapping.y].max) * 100),
  );

  const move = (event: React.PointerEvent<HTMLDivElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const next: Coordinates = [...values];
    next[mapping.x] =
      Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)) *
      config[mapping.x].max;
    next[mapping.y] =
      (1 -
        Math.max(
          0,
          Math.min(1, (event.clientY - bounds.top) / bounds.height),
        )) *
      config[mapping.y].max;
    onChange(fromCoordinates(next, mode, 1));
  };

  return (
    <div className="min-w-0">
      {control ? <div id={controlsId}>{control}</div> : null}
      <div className="relative">
        <div
          className="relative h-40 cursor-crosshair touch-none select-none overflow-hidden rounded-md border border-border/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-44"
          role="slider"
          aria-label={`${name} plane`}
          aria-describedby={control ? controlsId : undefined}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(xPct)}
          aria-valuetext={`${config[mapping.x].name} ${values[mapping.x].toFixed(2)}, ${config[mapping.y].name} ${values[mapping.y].toFixed(2)}`}
          tabIndex={0}
          onPointerDown={(event) => {
            if (document.activeElement instanceof HTMLInputElement) {
              document.activeElement.blur();
            }
            event.currentTarget.setPointerCapture(event.pointerId);
            move(event);
          }}
          onPointerMove={(event) => {
            if (event.buttons) move(event);
          }}
          onKeyDown={(event) => {
            const axis =
              event.key === "ArrowLeft" || event.key === "ArrowRight"
                ? mapping.x
                : event.key === "ArrowUp" || event.key === "ArrowDown"
                  ? mapping.y
                  : null;
            if (axis === null) return;
            event.preventDefault();
            const next: Coordinates = [...values];
            const direction =
              event.key === "ArrowLeft" || event.key === "ArrowDown" ? -1 : 1;
            next[axis] = Math.max(
              0,
              Math.min(
                config[axis].max,
                values[axis] +
                  direction * config[axis].step * (event.shiftKey ? 10 : 1),
              ),
            );
            onChange(fromCoordinates(next, mode, 1));
          }}
        >
          <canvas
            ref={canvas}
            width={256}
            height={160}
            className="block h-full w-full"
            aria-label={`Browser rendered ${name} plane`}
          />
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <circle
              cx={`${xPct}%`}
              cy={`${yPct}%`}
              r="8"
              fill={cssColor({ ...color, a: 1 })}
              stroke="black"
            />
            <circle
              cx={`${xPct}%`}
              cy={`${yPct}%`}
              r="6.5"
              fill="none"
              stroke="white"
              strokeWidth="2"
            />
          </svg>
          {!onCycleAxes && (
            <div className="pointer-events-none absolute inset-x-2 bottom-1.5 z-10 flex justify-between gap-2 font-mono text-[11px] font-medium text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.9)]">
              <span>{config[mapping.y].name} ↑</span>
              <span>{config[mapping.x].name} →</span>
            </div>
          )}
        </div>
        {onCycleAxes && (
          <button
            type="button"
            onClick={onCycleAxes}
            aria-label={`Switch chart axes (${config[mapping.x].name} × ${config[mapping.y].name})`}
            title="Click to switch chart axes"
            className="absolute bottom-1.5 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/25 bg-black/70 px-2.5 py-0.5 font-mono text-[11px] font-medium text-white shadow-sm backdrop-blur-[2px] transition-colors hover:bg-black/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-black"
          >
            <span>{config[mapping.y].name} ↑</span>
            <span aria-hidden="true" className="opacity-60">
              ×
            </span>
            <span>{config[mapping.x].name} →</span>
            <ArrowLeftRight
              className="size-3 shrink-0 opacity-85"
              aria-hidden="true"
            />
          </button>
        )}
      </div>
    </div>
  );
}
