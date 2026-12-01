"use client";

import { useState } from "react";

import * as Icons from "@/client/components/icons";
import { MenuButton } from "@/client/components/menu/menu-button";
import { ThemeButton } from "@/client/components/theme-link";
import {
  Drawer,
  DrawerContent,
  DrawerTitle,
  DrawerTrigger,
} from "@/client/components/ui/drawer";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/client/components/ui/popover";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/client/components/ui/tabs";
import { exampleThemes } from "@/client/lib/example-themes";
import { shadcnThemes } from "@/client/lib/shadcn-themes";
import { selectedThemeAtomId } from "@/client/lib/use-selected-theme";
import {
  accentSeedAtom,
  secondarySeedAtom,
} from "@/client/lib/use-theme-config";
import { previewAtom } from "@/client/lib/workspace-state";

import { useIsMobile } from "@jlns/hooks";
import { useAtom, useSetAtom } from "jotai";
import { RemoveScroll } from "react-remove-scroll";

export const Explore = () => {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const trigger = (
    <MenuButton className="gap-1">
      <Icons.Globe className="size-4" aria-hidden="true" />
      <span className="max-lg:sr-only">Explore</span>
    </MenuButton>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerTrigger asChild>{trigger}</DrawerTrigger>
        <DrawerContent aria-describedby={undefined}>
          <DrawerTitle className="sr-only">Explore themes</DrawerTitle>
          <RemoveScroll className="max-h-[80svh] overflow-auto p-4 scrollbar-thin">
            <ThemePresets close={close} />
          </RemoveScroll>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        aria-label="Explore themes"
        className="max-h-[var(--radix-popover-content-available-height)] w-[min(30rem,calc(100vw-1rem))] overflow-auto scrollbar-thin"
      >
        <ThemePresets close={close} />
      </PopoverContent>
    </Popover>
  );
};

function ThemePresets({ close }: { close: () => void }) {
  const [{ explore }, setPreview] = useAtom(previewAtom);
  const setSelected = useSetAtom(selectedThemeAtomId);
  const setSecondary = useSetAtom(secondarySeedAtom);
  const setAccent = useSetAtom(accentSeedAtom);

  function selectPreset() {
    setSelected(undefined);
    setSecondary(null);
    setAccent(null);
    close();
  }

  return (
    <Tabs
      value={explore === "examples" ? "examples" : "shadcn"}
      onValueChange={(explore) =>
        setPreview((preview) => ({ ...preview, explore }))
      }
    >
      <TabsList aria-label="Theme collections">
        <TabsTrigger value="shadcn">shadcn</TabsTrigger>
        <TabsTrigger value="examples">Examples</TabsTrigger>
      </TabsList>
      <TabsContent value="shadcn">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {shadcnThemes.map(({ name, config }) => (
            <ThemeButton
              key={name}
              name={name}
              config={config}
              onClick={selectPreset}
            />
          ))}
        </div>
      </TabsContent>
      <TabsContent value="examples">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {exampleThemes.map(({ name, config }) => (
            <ThemeButton
              key={name}
              name={name}
              config={config}
              onClick={selectPreset}
            />
          ))}
        </div>
      </TabsContent>
    </Tabs>
  );
}
