"use client";

import { useEffect } from "react";

export function ReloadOnDeploy({ version }: { version: string | null }) {
  useEffect(
    function watchDeployment() {
      if (!version) return;

      const controller = new AbortController();
      let checking = false;
      let reloading = false;

      async function checkVersion() {
        if (document.hidden || checking || reloading) return;
        checking = true;
        try {
          const response = await fetch("/api/version", {
            cache: "no-store",
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(10000),
            ]),
          });
          if (!response.ok) return;
          const current = (await response.json()).version;
          if (
            !controller.signal.aborted &&
            typeof current === "string" &&
            current &&
            current !== version
          ) {
            reloading = true;
            window.location.reload();
          }
        } catch {
          // A tab can lose its connection while the server switches releases.
        } finally {
          checking = false;
        }
      }

      void checkVersion();
      const interval = window.setInterval(checkVersion, 30000);
      window.addEventListener("focus", checkVersion);
      window.addEventListener("pageshow", checkVersion);
      document.addEventListener("visibilitychange", checkVersion);
      return () => {
        controller.abort();
        window.clearInterval(interval);
        window.removeEventListener("focus", checkVersion);
        window.removeEventListener("pageshow", checkVersion);
        document.removeEventListener("visibilitychange", checkVersion);
      };
    },
    [version],
  );

  return null;
}
