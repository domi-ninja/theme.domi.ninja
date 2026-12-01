import { usePathname, useRouter } from "next/navigation";

import * as Icons from "@/client/components/icons";
import { MenuButton } from "@/client/components/menu/menu-button";
import {
  generatedThemeAuditAtom,
  themeStackAtom,
  useSetThemeConfig,
} from "@/client/lib/use-theme-config";

import { useAtom, useSetAtom } from "jotai";

export const GoBack = () => {
  const [stack, setStack] = useAtom(themeStackAtom);
  const setTheme = useSetThemeConfig();
  const setGeneratedAudit = useSetAtom(generatedThemeAuditAtom);
  const path = usePathname();
  const router = useRouter();
  const previous = stack.at(-1);

  if (!previous) return null;

  return (
    <MenuButton
      onClick={() => {
        setGeneratedAudit(null);
        setStack(stack.slice(0, -1));
        setTheme(previous, false);
        if (path !== "/") router.push("/", { scroll: false });
      }}
      className="gap-1"
    >
      <Icons.Previous aria-hidden="true" className="size-4" />
      <span className="max-lg:sr-only">Previous</span>
    </MenuButton>
  );
};
