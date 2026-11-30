"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import { workspaceAtom, workspaceSchema } from "@/client/lib/workspace-state";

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
    const decoded = workspaceSchema.safeParse(
      JSON.parse(strFromU8(gunzipSync(bytes, { out: new Uint8Array(size) }))),
    );
    if (decoded.success) return decoded.data;
  } catch {
    /* Leave the editor usable when a shared link is incomplete. */
  }
}

export function WorkspaceUrl() {
  const store = useStore();
  const { setTheme } = useTheme();
  const path = usePathname();
  useEffect(
    function syncWorkspaceUrl() {
      let restoring = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let previous = "";
      let restoredAppearance: string | undefined;
      let lastWrite = 0;
      function flush() {
        clearTimeout(timer);
        timer = undefined;
        if (restoring || location.pathname !== path) return;
        let appearance =
          restoredAppearance ??
          (document.documentElement.classList.contains("dark")
            ? "dark"
            : "light");
        try {
          appearance = localStorage.getItem("theme") ?? appearance;
        } catch {
          /* Storage may be disabled. */
        }
        const json = JSON.stringify({
          ...store.get(workspaceAtom),
          appearance,
        });
        if (previous === json) return;
        const bytes = gzipSync(strToU8(json), { level: 3, mtime: 0 });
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
          restoredAppearance = state.appearance;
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
      const observer = new MutationObserver(schedule);
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["class"],
      });
      window.addEventListener("hashchange", restore);
      window.addEventListener("pagehide", flush);
      window.addEventListener("studio:flush", flush);
      document.addEventListener("visibilitychange", flush);
      return () => {
        unsub();
        observer.disconnect();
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
