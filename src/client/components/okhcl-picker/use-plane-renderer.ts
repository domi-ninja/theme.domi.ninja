"use client";

import { useCallback, useEffect, useRef } from "react";

import {
  channels,
  coordinateCss,
  type Coordinates,
  type PlaneRequest,
} from "./picker-modes";

type PlaneJob = { request: PlaneRequest; canvas: HTMLCanvasElement };

function paintDirectly(request: PlaneRequest, canvas: HTMLCanvasElement) {
  const ctx =
    canvas.getContext("2d", { colorSpace: "display-p3" }) ??
    canvas.getContext("2d");
  if (!ctx) return;
  const { mode, mapping, fixedValue } = request;
  const point: Coordinates = [0, 0, 0];
  point[mapping.fixed] = fixedValue;
  const maxX = channels[mode][mapping.x].max;
  const maxY = channels[mode][mapping.y].max;
  for (let y = 0; y < canvas.height; y++) {
    point[mapping.y] = (1 - y / (canvas.height - 1)) * maxY;
    for (let x = 0; x < canvas.width; x++) {
      point[mapping.x] = (x / (canvas.width - 1)) * maxX;
      ctx.fillStyle = coordinateCss(point, mode);
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

export function usePlaneRenderer() {
  const worker = useRef<Worker | null>(null);
  const workerFailed = useRef(false);
  const pending = useRef(new Map<HTMLCanvasElement, PlaneJob>());
  const painting = useRef<PlaneJob | null>(null);

  const paint = useCallback(() => {
    if (painting.current) return;
    const job = pending.current.values().next().value;
    if (!job) return;
    if (workerFailed.current) {
      pending.current.delete(job.canvas);
      if (job.canvas.isConnected) paintDirectly(job.request, job.canvas);
      return;
    }
    if (!worker.current) return;
    pending.current.delete(job.canvas);
    painting.current = job;
    worker.current.postMessage(job.request);
  }, []);

  useEffect(() => {
    const pendingMap = pending.current;
    if (
      typeof Worker === "undefined" ||
      typeof OffscreenCanvas === "undefined"
    ) {
      workerFailed.current = true;
      paint();
      return;
    }

    let instance: Worker;
    try {
      instance = new Worker(new URL("./plane.worker.ts", import.meta.url), {
        type: "module",
      });
    } catch {
      workerFailed.current = true;
      paint();
      return;
    }

    worker.current = instance;
    instance.onerror = () => {
      workerFailed.current = true;
      const job = painting.current;
      painting.current = null;
      if (job?.canvas.isConnected) {
        paintDirectly(job.request, job.canvas);
      }
      for (const queued of pendingMap.values()) {
        if (queued.canvas.isConnected) {
          paintDirectly(queued.request, queued.canvas);
        }
      }
      pendingMap.clear();
    };
    instance.onmessage = (event: MessageEvent<ImageBitmap>) => {
      const job = painting.current;
      if (job) {
        const next = pendingMap.get(job.canvas);
        if (
          job.canvas.isConnected &&
          (!next ||
            (next.request.mode === job.request.mode &&
              next.request.mapping.fixed === job.request.mapping.fixed))
        ) {
          const ctx =
            job.canvas.getContext("2d", { colorSpace: "display-p3" }) ??
            job.canvas.getContext("2d");
          ctx?.drawImage(event.data, 0, 0);
        }
      }
      event.data.close();
      painting.current = null;
      paint();
    };
    paint();

    return () => {
      instance.terminate();
      worker.current = null;
      painting.current = null;
      pendingMap.clear();
    };
  }, [paint]);

  return useCallback(
    (request: PlaneRequest, canvas: HTMLCanvasElement) => {
      pending.current.set(canvas, { request, canvas });
      paint();
    },
    [paint],
  );
}
