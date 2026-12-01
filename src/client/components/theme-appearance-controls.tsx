"use client";

import { Switch } from "@/client/components/ui/switch";
import { themeConfigAtom } from "@/client/lib/use-theme-config";
import { appearanceSchema, defaultAppearance } from "@/shared/theme-appearance";

import { useAtom } from "jotai";

export function ThemeAppearanceControls() {
  const [{ appearance = defaultAppearance }, setTheme] =
    useAtom(themeConfigAtom);
  function change(patch: Partial<typeof appearance>) {
    setTheme((theme) => ({
      ...theme,
      appearance: { ...(theme.appearance ?? defaultAppearance), ...patch },
    }));
  }
  return (
    <fieldset className="grid min-w-0 max-w-md flex-[1_1_17rem] gap-2">
      <legend className="text-xs font-semibold">Component style</legend>
      <div className="flex flex-wrap gap-x-5">
        {(["primaryOutline", "secondaryOutline"] as const).map((key) => (
          <label
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-xs lg:min-h-9"
            key={key}
          >
            <Switch
              checked={appearance[key]}
              onCheckedChange={(v) => change({ [key]: v })}
            />
            {key === "primaryOutline" ? "Primary outline" : "Secondary outline"}
          </label>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            [
              "radius",
              "Border radius",
              ["Square", "4 px", "8 px", "10 px", "12 px", "16 px", "32 px"],
            ],
            ["borderWidth", "Border width", ["0 px", "1 px", "2 px", "3 px"]],
            ["shadow", "Card shadow", ["None", "Soft", "Raised"]],
          ] as const
        ).map(([key, label, labels]) => (
          <label key={key} className="grid gap-1 text-xs">
            {label}
            <select
              aria-label={label}
              className="min-h-11 w-full min-w-0 rounded-md border bg-background px-2 text-base sm:text-sm lg:min-h-9"
              value={appearance[key]}
              onChange={(e) => {
                const value = appearanceSchema.shape[key].safeParse(
                  e.target.value,
                );
                if (value.success) change({ [key]: value.data });
              }}
            >
              {appearanceSchema.shape[key].options.map((v, i) => (
                <option key={v} value={v}>
                  {labels[i]}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
