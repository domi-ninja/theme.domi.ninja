import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";

let version: Promise<string> | undefined;

export function getBuildVersion() {
  if (process.env.NODE_ENV !== "production") return null;
  return (version ??= readFile(
    join(process.cwd(), ".next", "BUILD_ID"),
    "utf8",
  ).then((id) => id.trim()));
}
