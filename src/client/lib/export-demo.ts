import { demoThemeToCss } from "@/shared/theme-css";
import type { StudioTheme } from "@/shared/theme-links";

import { strToU8, unzipSync, zipSync } from "fflate";

export async function exportDemo(theme: StudioTheme, mode: "light" | "dark") {
  const response = await fetch("/exports/vite-template.zip");
  if (!response.ok) throw new Error("Could not load the demo template.");

  const files = unzipSync(new Uint8Array(await response.arrayBuffer()));
  files["src/theme.css"] = strToU8(demoThemeToCss(theme));
  files["src/theme-mode.ts"] = strToU8(
    `export const initialMode: "light" | "dark" = ${JSON.stringify(mode)};\n`,
  );
  const archive = zipSync(files, { level: 6 });
  return new Blob([archive], { type: "application/zip" });
}
