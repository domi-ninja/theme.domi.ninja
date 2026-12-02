"use client";

import { Switch } from "@/client/components/ui/switch";
import {
  useSetThemeConfig,
  useThemeConfig,
} from "@/client/lib/use-theme-config";
import { appearanceSchema, defaultAppearance } from "@/shared/theme-appearance";

export function ThemeAppearanceControls() {
  const { appearance = defaultAppearance } = useThemeConfig();
  const setTheme = useSetThemeConfig();
  function change(patch: Partial<typeof appearance>) {
    setTheme((theme) => ({
      ...theme,
      appearance: { ...(theme.appearance ?? defaultAppearance), ...patch },
    }));
  }
  return (
    <fieldset className="contents">
      <legend className="sr-only">Component style</legend>
      {(["primaryOutline", "secondaryOutline"] as const).map((key) => (
        <label
          className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap text-xs lg:min-h-9"
          key={key}
        >
          <Switch
            checked={appearance[key]}
            onCheckedChange={(v) => change({ [key]: v })}
          />
          {key === "primaryOutline" ? "Primary outline" : "Secondary outline"}
        </label>
      ))}
      <div className="grid min-w-[16rem] flex-[1_1_22rem] grid-cols-3 gap-2">
        {(
          [
            [
              "radius",
              "Radius",
              ["Square", "4 px", "8 px", "10 px", "12 px", "16 px", "32 px"],
            ],
            ["borderWidth", "Border", ["0 px", "1 px", "2 px", "3 px"]],
            ["shadow", "Shadow", ["None", "Soft", "Raised"]],
          ] as const
        ).map(([key, label, labels]) => (
          <label
            key={key}
            className="flex min-w-0 items-center gap-1.5 text-xs"
          >
            <span className="shrink-0 whitespace-nowrap">{label}</span>
            <select
              aria-label={
                key === "radius"
                  ? "Border radius"
                  : key === "borderWidth"
                    ? "Border width"
                    : "Card shadow"
              }
              className="min-h-11 w-full min-w-0 flex-1 rounded-md border bg-background px-2 text-base sm:text-sm lg:min-h-9"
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
