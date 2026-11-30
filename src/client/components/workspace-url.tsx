"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import { workspaceAtom, workspaceSchema } from "@/client/lib/workspace-state";

import { gunzipSync, gzipSync, strFromU8, strToU8 } from "fflate";
import { useStore } from "jotai";
import { useTheme } from "next-themes";

const prefix = "#studio=";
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
      function flush() {
        clearTimeout(timer);
        timer = undefined;
        if (restoring || location.pathname !== path) return;
        const appearance = localStorage.getItem("theme") ?? "system";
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
      }
      function restore() {
        clearTimeout(timer);
        timer = undefined;
        const state = readWorkspace(location.hash);
        if (state) {
          restoring = true;
          store.set(workspaceAtom, state);
          setTheme(state.appearance);
          restoring = false;
        }
        previous = "";
        flush();
      }
      function schedule() {
        if (!restoring && !timer) timer = setTimeout(flush, 125);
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
      document.addEventListener("visibilitychange", flush);
      return () => {
        unsub();
        observer.disconnect();
        clearTimeout(timer);
        window.removeEventListener("hashchange", restore);
        window.removeEventListener("pagehide", flush);
        document.removeEventListener("visibilitychange", flush);
      };
    },
    [store, path, setTheme],
  );
  return null;
}
