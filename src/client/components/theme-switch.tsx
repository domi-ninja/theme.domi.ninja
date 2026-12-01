"use client";

import * as Icons from "@/client/components/icons";
import { Label } from "@/client/components/ui/label";
import { Switch } from "@/client/components/ui/switch";
import { showBothModesAtom } from "@/client/lib/workspace-state";

import { useAtom } from "jotai";
import { useTheme } from "next-themes";

export const ThemeSwitch = () => {
  const { setTheme, resolvedTheme: theme } = useTheme();
  const [showBoth, setShowBoth] = useAtom(showBothModesAtom);

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="flex items-center gap-2">
        <Label htmlFor="theme-switch" aria-label="Light mode">
          <Icons.Light className="size-4" />
        </Label>
        <Switch
          variant="inverted"
          checked={theme === "dark"}
          onCheckedChange={(checked) => {
            setTheme(checked ? "dark" : "light");
          }}
          id="theme-switch"
        />
        <Label htmlFor="theme-switch" aria-label="Dark mode">
          <Icons.Dark className="size-4" />
        </Label>
      </div>

      <div className="flex items-center gap-2">
        <Switch
          checked={showBoth}
          onCheckedChange={setShowBoth}
          id="both-modes-switch"
        />
        <Label htmlFor="both-modes-switch" className="cursor-pointer text-xs">
          Both
        </Label>
      </div>
    </div>
  );
};
