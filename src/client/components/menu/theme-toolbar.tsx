"use client";

import { contrastControlsHostAtom } from "@/client/components/contrast-warnings-dialog";
import { CopyCode } from "@/client/components/menu/copy-code";
import { Explore } from "@/client/components/menu/explore";
import { GoBack } from "@/client/components/menu/go-back";
import { Random } from "@/client/components/menu/random";
import { ThemeAppearanceControls } from "@/client/components/theme-appearance-controls";
import {
  GenerateThemeButton,
  GenerateUnlinkedToggle,
} from "@/client/components/theme-generation";
import { Button } from "@/client/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/client/components/ui/popover";
import { TabsList, TabsTrigger } from "@/client/components/ui/tabs";

import { useSetAtom } from "jotai";

export function ThemeToolbar() {
  const setContrastControlsHost = useSetAtom(contrastControlsHostAtom);
  return (
    <section
      aria-label="Theme controls"
      className="z-40 grid max-h-[50dvh] min-w-0 gap-2 overflow-y-auto border-b bg-background p-3 scrollbar-thin lg:col-start-2 lg:row-start-1 lg:px-4 xl:col-start-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        <GoBack />
        <Random />
        <Explore />
        <GenerateUnlinkedToggle />
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className="h-11 shrink-0 px-2.5 lg:h-9">
              Component style
            </Button>
          </PopoverTrigger>
          <PopoverContent
            aria-label="Component style"
            align="start"
            className="max-h-[var(--radix-popover-content-available-height)] w-80 max-w-[calc(100vw-1rem)] overflow-y-auto"
          >
            <ThemeAppearanceControls />
          </PopoverContent>
        </Popover>
        <GenerateThemeButton />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <TabsList
          aria-label="Studio views"
          className="h-auto max-w-full flex-wrap justify-start gap-y-0.5"
        >
          <TabsTrigger
            value="colors"
            className="min-h-11 px-1 sm:px-2 lg:hidden"
          >
            Colors
          </TabsTrigger>
          <TabsTrigger
            value="customize"
            className="min-h-11 px-1 sm:px-2 lg:min-h-9 xl:hidden"
          >
            Customize
          </TabsTrigger>
          <TabsTrigger
            value="preview"
            className="min-h-11 px-1 sm:px-2 lg:min-h-9"
          >
            Preview
          </TabsTrigger>
          <TabsTrigger
            value="editor"
            className="min-h-11 px-1 sm:px-2 lg:min-h-9"
          >
            Theme editor
          </TabsTrigger>
        </TabsList>
        <div
          ref={setContrastControlsHost}
          className="min-w-0 flex-auto empty:hidden"
        />
        <div className="lg:ml-auto">
          <CopyCode />
        </div>
      </div>
    </section>
  );
}
