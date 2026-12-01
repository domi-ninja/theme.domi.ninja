"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";

import { defaultPreview, workspaceAtom } from "@/client/lib/workspace-state";
import {
  decodeWorkspacePayload,
  encodeWorkspacePayload,
} from "@/shared/workspace-codec";

import { gunzipSync, gzipSync, strFromU8, strToU8 } from "fflate";
import { useStore } from "jotai";
import { useTheme } from "next-themes";

const prefix = "#studio=";
export function currentWorkspaceUrl() {
  window.dispatchEvent(new Event("studio:flush"));
  return window.location.href;
}
function readWorkspace(hash: string) {
  if (!hash.startsWith(prefix) || hash.length > 2_000_000) return;
  try {
    const bytes = Uint8Array.from(
      atob(hash.slice(prefix.length).replace(/-/g, "+").replace(/_/g, "/")),
      (c) => c.charCodeAt(0),
    );
    const size = new DataView(bytes.buffer).getUint32(bytes.length - 4, true);
    if (size > 2_000_000) return;
    return decodeWorkspacePayload(
      JSON.parse(strFromU8(gunzipSync(bytes, { out: new Uint8Array(size) }))),
      defaultPreview,
    );
  } catch {
    /* Leave the editor usable when a shared link is incomplete. */
  }
}

export function WorkspaceUrl() {
  const store = useStore();
  const { theme, setTheme } = useTheme();
  const selectedAppearance = useRef(theme);
  useLayoutEffect(
    function syncSelectedAppearance() {
      selectedAppearance.current = theme;
      window.dispatchEvent(new Event("studio:flush"));
    },
    [theme],
  );
  const path = usePathname();
  useEffect(
    function syncWorkspaceUrl() {
      let restoring = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let previous = "";
      let lastWrite = 0;
      function flush() {
        clearTimeout(timer);
        timer = undefined;
        if (restoring || location.pathname !== path) return;
        const appearance = (selectedAppearance.current ??
          (document.documentElement.classList.contains("dark")
            ? "dark"
            : "light")) as "system" | "light" | "dark";
        const json = JSON.stringify(
          encodeWorkspacePayload(
            {
              ...store.get(workspaceAtom),
              appearance,
            },
            defaultPreview,
          ),
        );
        if (previous === json) return;
        const bytes = gzipSync(strToU8(json), { level: 9, mtime: 0 });
        const encoded = btoa(
          Array.from(bytes, (c) => String.fromCharCode(c)).join(""),
        )
          .replace(/\+/g, "-")
          .replace(/\//g, "_")
          .replace(/=+$/, "");
        history.replaceState(
          history.state,
          "",
          location.pathname + location.search + prefix + encoded,
        );
        previous = json;
        lastWrite = performance.now();
      }
      function restore() {
        clearTimeout(timer);
        timer = undefined;
        const state = readWorkspace(location.hash);
        if (state) {
          restoring = true;
          store.set(workspaceAtom, state);
          selectedAppearance.current = state.appearance;
          setTheme(state.appearance);
          restoring = false;
        }
        previous = "";
        flush();
      }
      function schedule() {
        if (restoring || timer) return;
        const delay = 125 - (performance.now() - lastWrite);
        if (delay <= 0) flush();
        else timer = setTimeout(flush, delay);
      }
      restore();
      const unsub = store.sub(workspaceAtom, schedule);
      window.addEventListener("hashchange", restore);
      window.addEventListener("pagehide", flush);
      window.addEventListener("studio:flush", flush);
      document.addEventListener("visibilitychange", flush);
      return () => {
        unsub();
        clearTimeout(timer);
        window.removeEventListener("hashchange", restore);
        window.removeEventListener("pagehide", flush);
        window.removeEventListener("studio:flush", flush);
        document.removeEventListener("visibilitychange", flush);
      };
    },
    [store, path, setTheme],
  );
  return null;
}
