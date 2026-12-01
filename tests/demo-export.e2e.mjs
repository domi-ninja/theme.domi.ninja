import { execFile, spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import { promisify } from "node:util";

import { expect, test } from "@playwright/test";
import { converter } from "culori";
import { unzipSync } from "fflate";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

const exec = promisify(execFile);
const toRgb = converter("rgb");

function expectSameColor(actual, expected) {
  const a = toRgb(actual);
  const b = toRgb(expected);
  expect(a, `Could not read exported color "${actual}"`).toBeDefined();
  expect(b, `Could not read studio color "${expected}"`).toBeDefined();
  for (const channel of ["r", "g", "b"]) {
    expect(Math.abs(a[channel] - b[channel])).toBeLessThan(2 / 255);
  }
}

async function extract(download, directory) {
  const files = unzipSync(
    new Uint8Array(await readFile(await download.path())),
  );
  for (const [file, bytes] of Object.entries(files)) {
    const target = resolve(directory, file);
    expect(target.startsWith(directory + sep)).toBe(true);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, bytes);
  }
  expect(
    files["src/components/demo/pages/cards/notifications.tsx"],
  ).toBeDefined();
  expect(
    files["src/components/demo/pages/cards/charts/chart-bar-mixed.tsx"],
  ).toBeDefined();
  expect(files["src/components/ui/button.tsx"]).toBeDefined();
  expect(files["src/theme.css"]).toBeDefined();
  expect(files["components.json"]).toBeDefined();
}

async function startVite(directory) {
  const server = createServer();
  await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
  const { port } = server.address();
  await new Promise((closed) => server.close(closed));
  const child = spawn(
    process.execPath,
    [
      "node_modules/vite/bin/vite.js",
      "preview",
      "--host",
      "127.0.0.1",
      "--port",
      String(port),
      "--strictPort",
    ],
    { cwd: directory, stdio: "ignore" },
  );
  const url = "http://127.0.0.1:" + port;
  try {
    await expect
      .poll(async () => {
        if (child.exitCode !== null)
          throw new Error("Vite exited with " + child.exitCode);
        try {
          return (await fetch(url)).status;
        } catch {
          return 0;
        }
      })
      .toBe(200);
  } catch (error) {
    child.kill();
    throw error;
  }
  return { url, stop: () => child.kill() };
}

async function visibleThemeDemo(page) {
  const demo = page.locator("[data-theme-demo]:visible");
  await expect(
    demo.getByRole("group", { name: "Button variants" }),
  ).toBeVisible();
  await expect(
    demo
      .getByRole("region", { name: "Chart samples" })
      .locator(".recharts-surface"),
  ).toHaveCount(3);
  await demo.evaluate(async (element) => {
    await document.fonts.ready;
    await Promise.all(
      [...element.querySelectorAll("img")].map((image) => image.decode()),
    );
  });
  return demo;
}

async function waitForStudioTheme(page) {
  await page.getByRole("button", { name: /Contrast warnings/ }).click();
  const dialog = page.getByRole("dialog", { name: "Contrast warnings" });
  await expect(dialog.locator('[data-audit-status="complete"]')).toHaveCount(2);
  await page.keyboard.press("Escape");
  const theme = page
    .getByRole("tabpanel", { name: "Preview" })
    .locator("[data-preview-mode]");
  let previous = "";
  let sameSince = 0;
  await expect
    .poll(
      async () => {
        const colors = await theme.getAttribute("style");
        const now = Date.now();
        if (colors !== previous) {
          previous = colors;
          sameSince = now;
        }
        return now - sameSince;
      },
      { intervals: [300] },
    )
    .toBeGreaterThan(1500);
}

async function tintColors(demo) {
  const variants = demo.getByRole("group", { name: "Button variants" });
  return {
    primary: await variants
      .getByRole("button", { name: "Primary", exact: true })
      .evaluate((el) => getComputedStyle(el).borderTopColor),
    secondary: await variants
      .getByRole("button", { name: "Secondary", exact: true })
      .evaluate((el) => getComputedStyle(el).borderTopColor),
    outline: await variants
      .getByRole("button", { name: "Outline", exact: true })
      .evaluate((el) => getComputedStyle(el).borderTopColor),
    success: await demo
      .getByRole("button", { name: "Success", exact: true })
      .evaluate((el) => getComputedStyle(el).borderTopColor),
    destructive: await variants
      .getByRole("button", { name: "Destructive", exact: true })
      .evaluate((el) => getComputedStyle(el).borderTopColor),
  };
}

async function expectDestructiveForeground(demo) {
  const button = demo
    .getByRole("group", { name: "Button variants" })
    .getByRole("button", { name: "Destructive", exact: true });
  const { foreground, token } = await button.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      foreground: style.color,
      token: style.getPropertyValue("--destructive-foreground").trim(),
    };
  });
  expectSameColor(foreground, token.includes("(") ? token : `hsl(${token})`);
}

async function compareDemos(studio, exported, testInfo) {
  await studio.page().mouse.move(0, 0);
  await exported.page().mouse.move(0, 0);
  async function settledScreenshot(demo) {
    let shot;
    await expect
      .poll(async () => {
        const next = await demo.screenshot({ animations: "disabled" });
        const unchanged = shot?.equals(next) ?? false;
        shot = next;
        return unchanged;
      })
      .toBe(true);
    return shot;
  }
  const [studioShot, exportedShot] = await Promise.all([
    settledScreenshot(studio),
    settledScreenshot(exported),
  ]);
  async function attach(name, data) {
    const path = testInfo.outputPath(name + ".png");
    await writeFile(path, data);
    await testInfo.attach(name, { path, contentType: "image/png" });
  }
  await attach("studio-preview", studioShot);
  await attach("exported-demo", exportedShot);
  const a = PNG.sync.read(studioShot);
  const b = PNG.sync.read(exportedShot);
  expect(b.width).toBe(a.width);
  expect(Math.abs(a.height - b.height)).toBeLessThan(30);

  const height = Math.min(a.height, b.height);
  const diff = new PNG({ width: a.width, height });
  const differences = pixelmatch(
    a.data.subarray(0, a.width * height * 4),
    b.data.subarray(0, b.width * height * 4),
    diff.data,
    a.width,
    height,
    { threshold: 0.14 },
  );
  await attach("visual-diff", PNG.sync.write(diff));
  expect(differences / (a.width * height)).toBeLessThan(0.035);
}

async function expectTwoColumnFlow(demo) {
  const { columnCount, largestGap } = await demo
    .locator("[data-demo-cards] > div > div")
    .evaluateAll((cards) => {
      const columns = new Map();
      for (const card of cards) {
        const bounds = card.getBoundingClientRect();
        const left = Math.round(bounds.left);
        const column = columns.get(left) ?? [];
        column.push(bounds);
        columns.set(left, column);
      }

      let largestGap = 0;
      for (const column of columns.values()) {
        column.sort((a, b) => a.top - b.top);
        for (let i = 1; i < column.length; i++) {
          largestGap = Math.max(
            largestGap,
            column[i].top - column[i - 1].bottom,
          );
        }
      }
      return { columnCount: columns.size, largestGap };
    });
  expect(columnCount).toBe(2);
  expect(largestGap).toBeLessThan(30);
}

test("the preview scrolls inside the workspace while export stays in view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 430, height: 780 });
  await page.goto("/");
  await page.getByRole("tab", { name: "Preview", exact: true }).click();
  const preview = page.getByRole("tabpanel", { name: "Preview", exact: true });
  await visibleThemeDemo(page);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const root = document.documentElement;
        return root.scrollHeight - root.clientHeight;
      }),
    )
    .toBe(0);

  await preview.hover();
  await page.mouse.wheel(0, 800);
  await expect
    .poll(() => preview.evaluate((panel) => panel.scrollTop))
    .toBeGreaterThan(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(
    page.getByRole("button", { name: "Export", exact: true }),
  ).toBeInViewport();
});

test("the CSS export keeps a low-contrast manual pick until it is adjusted", async ({
  page,
}) => {
  await page.setViewportSize({ width: 430, height: 900 });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await page.getByRole("tab", { name: "Theme editor", exact: true }).click();
  await page.getByRole("textbox", { name: "Theme CSS" }).fill(`:root {
  --popover: #ffffff;
  --popover-foreground: #000000;
  --destructive: #141414;
  --destructive-foreground: #213447;
}`);
  await page.getByRole("button", { name: "Apply theme", exact: true }).click();

  const customize = page.getByRole("tab", { name: "Customize", exact: true });
  const swatch = page.getByRole("button", {
    name: "Popover Foreground",
    exact: true,
  });
  const picker = page.getByRole("dialog", {
    name: "Popover Foreground color picker",
  });
  const hex = picker.getByRole("textbox", { name: "Hex", exact: true });
  const adjust = picker.getByRole("button", { name: "Adjust color" });
  await customize.click();
  await swatch.click();
  await hex.fill("#ffffff");
  await expect(adjust).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("tab", { name: "Preview", exact: true }).click();
  await waitForStudioTheme(page);
  const demo = await visibleThemeDemo(page);
  await expectDestructiveForeground(demo);
  await expect(
    demo.getByRole("button", { name: "Destructive", exact: true }),
  ).toHaveCSS("color", "rgb(33, 52, 71)");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const css = page.getByRole("dialog", { name: "Export theme" }).locator("pre");
  await expect(css).toContainText(
    /:root\s*\{[^}]*--popover-foreground: oklch\(1 0 [\d.]+\);/,
  );
  await page.keyboard.press("Escape");

  await customize.click();
  await swatch.click();
  await expect(hex).toHaveValue("#ffffff");
  await adjust.click();
  await expect(hex).not.toHaveValue("#ffffff");
  await expect(adjust).toBeHidden();
  await expect(hex).toBeFocused();
});

for (const [colorScheme, width] of [
  ["light", 430],
  ["dark", 720],
]) {
  test(
    "a random " + colorScheme + " theme builds and matches its preview",
    async ({ browser, baseURL }, testInfo) => {
      const viewport = { width, height: 6600 };
      const studio = await browser.newPage({
        viewport,
        colorScheme,
        reducedMotion: "reduce",
        baseURL,
      });
      const dependencies = await mkdtemp(join(tmpdir(), "theme-vite-test-"));
      let vite;
      let exported;
      try {
        await studio.goto("/");
        await studio.getByRole("tab", { name: "Preview", exact: true }).click();
        await studio
          .getByRole("button", { name: "Randomize", exact: true })
          .click();
        const optionsToggle = studio.getByRole("button", {
          name: "Theme options",
          exact: true,
        });
        const options = studio.getByRole("group", {
          name: "Theme options",
          exact: true,
        });
        await expect(optionsToggle).toHaveAttribute("aria-expanded", "false");
        await optionsToggle.click();
        await expect(
          options.getByRole("switch", { name: "Generate unlinked" }),
        ).toBeVisible();
        for (const name of ["Primary outline", "Secondary outline"]) {
          await options.getByRole("switch", { name, exact: true }).check();
        }
        await options
          .getByRole("combobox", { name: "Border width" })
          .selectOption("2px");
        await optionsToggle.click();
        await expect(options).toBeHidden();
        await waitForStudioTheme(studio);
        const studioDemo = await visibleThemeDemo(studio);

        await studio
          .getByRole("button", { name: "Export", exact: true })
          .click();
        const exportDialog = studio.getByRole("dialog", {
          name: "Export theme",
        });
        const download = studio.waitForEvent("download");
        await exportDialog
          .getByRole("button", {
            name: "Download Vite app (.zip)",
            exact: true,
          })
          .click();
        const archive = await download;
        expect(archive.suggestedFilename()).toMatch(/-vite\.zip$/);
        await extract(archive, dependencies);
        await studio.keyboard.press("Escape");

        await exec("npm", ["install", "--no-audit", "--no-fund"], {
          cwd: dependencies,
        });
        await exec(
          "npx",
          ["--yes", "shadcn@latest", "add", "button", "--overwrite", "--yes"],
          { cwd: dependencies },
        );
        const { stdout: shadcn } = await exec(
          "npx",
          ["--yes", "shadcn@latest", "--version"],
          { cwd: dependencies },
        );
        testInfo.annotations.push({
          type: "shadcn",
          description: shadcn.trim(),
        });
        await exec("npm", ["run", "build"], { cwd: dependencies });
        vite = await startVite(dependencies);
        exported = await browser.newPage({
          viewport,
          colorScheme,
          reducedMotion: "reduce",
        });
        const errors = [];
        exported.on("pageerror", (error) => errors.push(error.message));
        await exported.goto(vite.url);
        const exportedDemo = await visibleThemeDemo(exported);
        const darkMode = exported.getByRole("button", { name: "Dark mode" });
        await expect(darkMode).toHaveAttribute("data-slot", "button");
        await expect(darkMode).toHaveAttribute("data-variant", "outline");
        await expect(darkMode).toHaveAttribute(
          "aria-pressed",
          String(colorScheme === "dark"),
        );

        // The strokes use their own color rules in the studio and in the ZIP.
        const studioTints = await tintColors(studioDemo);
        expect(new Set(Object.values(studioTints)).size).toBe(5);
        await expectDestructiveForeground(studioDemo);
        await expectDestructiveForeground(exportedDemo);
        for (const [variant, actual] of Object.entries(
          await tintColors(exportedDemo),
        )) {
          expectSameColor(actual, studioTints[variant]);
        }
        expectSameColor(
          await darkMode.evaluate((el) => getComputedStyle(el).borderTopColor),
          studioTints.outline,
        );
        for (const [selector, property] of [
          [".recharts-bar-rectangle .recharts-rectangle", "fill"],
          [".recharts-line-curve", "stroke"],
          [".recharts-pie-sector .recharts-sector", "fill"],
        ]) {
          const paint = (demo) =>
            demo
              .locator(selector)
              .first()
              .evaluate((el, prop) => getComputedStyle(el)[prop], property);
          // Recharts can mount a path before assigning its animated paint.
          await expect(async () => {
            expectSameColor(await paint(exportedDemo), await paint(studioDemo));
          }, `Matching ${property} for ${selector}`).toPass({ timeout: 5000 });
        }
        await compareDemos(studioDemo, exportedDemo, testInfo);
        if (width === 720) {
          await expectTwoColumnFlow(studioDemo);
          await expectTwoColumnFlow(exportedDemo);
        }

        await darkMode.click();
        await expect(darkMode).toHaveAttribute(
          "aria-pressed",
          String(colorScheme !== "dark"),
        );
        const status = exportedDemo.getByRole("button", {
          name: "Success",
          exact: true,
        });
        await status.click();
        await expect(status).toHaveAttribute("aria-expanded", "false");
        await expect(exportedDemo.getByText("Changes saved.")).toBeHidden();
        expect(errors).toEqual([]);
      } finally {
        await exported?.close();
        vite?.stop();
        await studio.close();
        await rm(dependencies, { recursive: true, force: true });
      }
    },
  );
}
