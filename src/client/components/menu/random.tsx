import { usePathname, useRouter } from "next/navigation";

import * as Icons from "@/client/components/icons";
import { MenuButton } from "@/client/components/menu/menu-button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/client/components/ui/tooltip";
import { useResolvedTheme } from "@/client/lib/use-resolved-theme";
import { useSelectedThemeId } from "@/client/lib/use-selected-theme";
import {
  accentSeedAtom,
  generatedThemeAuditAtom,
  generateUnlinkedAtom,
  secondarySeedAtom,
  useSetThemeConfig,
} from "@/client/lib/use-theme-config";
import { randomStudioTheme } from "@/shared/theme-links";

import { useAtomValue, useSetAtom } from "jotai";

export const Random = () => {
  const path = usePathname();
  const router = useRouter();
  const mode = useResolvedTheme() ?? "light";
  const unlinkAll = useAtomValue(generateUnlinkedAtom);
  const clearAccent = useSetAtom(accentSeedAtom);
  const clearSecondary = useSetAtom(secondarySeedAtom);
  const setGeneratedAudit = useSetAtom(generatedThemeAuditAtom);
  const setThemeConfig = useSetThemeConfig();
  const [, setSelectedThemeId] = useSelectedThemeId();

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <MenuButton
          type="button"
          onClick={() => {
            clearSecondary(null);
            clearAccent(null);
            setThemeConfig((current) =>
              randomStudioTheme(mode, unlinkAll, current.linkPreferences),
            );
            setGeneratedAudit({
              source: "randomize",
              attempts: 0,
              phase: "reroll",
            });
            setSelectedThemeId(undefined);
            if (path !== "/") router.push("/", { scroll: false });
          }}
          className="gap-1"
        >
          <Icons.Dices className="size-4" />
          Randomize
        </MenuButton>
      </TooltipTrigger>
      <TooltipContent>Generate Random theme</TooltipContent>
    </Tooltip>
  );
};
