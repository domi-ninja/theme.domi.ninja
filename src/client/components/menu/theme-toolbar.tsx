"use client";

import { contrastControlsHostAtom } from "@/client/components/contrast-warnings-dialog";
import { CopyCode } from "@/client/components/menu/copy-code";
import { Explore } from "@/client/components/menu/explore";
import { Random } from "@/client/components/menu/random";
import { UndoRedo } from "@/client/components/menu/undo-redo";
import { ThemeAppearanceControls } from "@/client/components/theme-appearance-controls";
import {
  GenerateThemeButton,
  GenerateUnlinkedToggle,
} from "@/client/components/theme-generation";
import { TabsList, TabsTrigger } from "@/client/components/ui/tabs";

import { useSetAtom } from "jotai";

export function ThemeToolbar() {
  const setContrastControlsHost = useSetAtom(contrastControlsHostAtom);
  return (
    <section
      aria-label="Theme controls"
      className="z-40 grid max-h-[60dvh] min-w-0 gap-2 overflow-y-auto border-b bg-background p-3 scrollbar-thin lg:col-start-2 lg:row-start-1 lg:max-h-[50dvh] lg:px-4 xl:col-start-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        <UndoRedo />
        <Random />
        <Explore />
        <GenerateThemeButton />
      </div>
      <div
        role="group"
        aria-label="Theme options"
        className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border pt-2"
      >
        <GenerateUnlinkedToggle />
        <ThemeAppearanceControls />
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
