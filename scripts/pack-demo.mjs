import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { strToU8, zipSync } from "fflate";
import ts from "typescript";

const root = fileURLToPath(new URL("../", import.meta.url));
const template = "export-template";
const entries = {};
const studioPackage = JSON.parse(
  await readFile(path.join(root, "package.json"), "utf8"),
);
const templatePackage = JSON.parse(
  await readFile(path.join(root, template, "package.json"), "utf8"),
);

async function read(relative) {
  return readFile(path.join(root, relative));
}

function exportPath(source) {
  if (source === "src/client/components/preview-examples.tsx")
    return "src/components/demo/preview-examples.tsx";
  if (source === "src/client/components/ui/dialog.tsx")
    return "src/components/demo-ui/base-dialog.tsx";
  if (source === "src/client/lib/cn.ts") return "src/lib/utils.ts";
  if (source === "src/shared/preview-state.ts")
    return "src/lib/preview-schema.ts";
  for (const [prefix, destination] of [
    ["src/client/components/customizable/", "src/components/demo-ui/"],
    ["src/client/components/examples/", "src/components/demo/"],
    ["src/client/components/", "src/components/"],
    ["src/client/lib/", "src/lib/"],
    ["src/shared/", "src/lib/"],
  ]) {
    if (source.startsWith(prefix))
      return destination + source.slice(prefix.length);
  }
  throw new Error("Demo imports unsupported source " + source);
}

const visited = new Set();
const dependencies = { ...templatePackage.dependencies };

async function copySource(file) {
  if (visited.has(file)) return;
  visited.add(file);
  const target = exportPath(file);
  let source = (await read(file)).toString("utf8");
  const imports = ts.preProcessFile(source, true, true).importedFiles;

  for (const { fileName, pos, end } of imports.toReversed()) {
    if (!fileName.startsWith("@/") && !fileName.startsWith(".")) {
      const packageName = fileName
        .split("/")
        .slice(0, fileName.startsWith("@") ? 2 : 1)
        .join("/");
      const version = studioPackage.dependencies[packageName];
      if (!version)
        throw new Error("Demo imports unlisted dependency " + packageName);
      dependencies[packageName] ??= version;
      continue;
    }
    const candidates = fileName.startsWith("@/")
      ? "src/" + fileName.slice(2)
      : path.posix.join(path.posix.dirname(file), fileName);
    const resolved = ts.resolveModuleName(
      "./" + path.posix.relative(path.posix.dirname(file), candidates),
      path.join(root, file),
      { moduleResolution: ts.ModuleResolutionKind.Bundler },
      ts.sys,
    ).resolvedModule?.resolvedFileName;
    if (!resolved)
      throw new Error(file + " imports an unresolved module " + fileName);
    const relative = path.relative(root, resolved).split(path.sep).join("/");
    const alias =
      "@/" +
      exportPath(relative)
        .slice(4)
        .replace(/\.tsx?$/, "");
    source = source.slice(0, pos + 1) + alias + source.slice(end + 1);
    await copySource(relative);
  }

  entries[target] = strToU8(source.replace(/^"use client";\r?\n\r?\n/, ""));
}

for (const name of [
  ".gitignore",
  "LICENSE-shadcn",
  "README.md",
  "components.json",
  "index.html",
  "src/App.tsx",
  "src/components/ui/button.tsx",
  "src/index.css",
  "src/main.tsx",
  "src/theme-mode.ts",
  "tsconfig.json",
  "vite.config.ts",
])
  entries[name] = await read(path.join(template, name));
await copySource("src/client/components/preview-examples.tsx");
entries["package.json"] = strToU8(
  JSON.stringify({ ...templatePackage, dependencies }, null, 2) + "\n",
);
entries.LICENSE = await read("LICENSE");
entries["public/fonts/Geist-Variable.woff2"] = await read(
  "node_modules/geist/dist/fonts/geist-sans/Geist-Variable.woff2",
);
entries["public/fonts/LICENSE-Geist"] = await read(
  "node_modules/geist/LICENSE.txt",
);

for (const name of await readdir(path.join(root, "public/avatars"))) {
  if (name.endsWith(".png"))
    entries["public/avatars/" + name] = await read("public/avatars/" + name);
}

await mkdir(path.join(root, "public/exports"), { recursive: true });
await writeFile(
  path.join(root, "public/exports/vite-template.zip"),
  zipSync(entries, { level: 6 }),
);
