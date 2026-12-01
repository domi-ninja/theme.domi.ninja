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
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/client/components/ui/collapsible";
import { TabsList, TabsTrigger } from "@/client/components/ui/tabs";

import { useSetAtom } from "jotai";
import { ChevronDown } from "lucide-react";

export function ThemeToolbar() {
  const setContrastControlsHost = useSetAtom(contrastControlsHostAtom);
  return (
    <Collapsible asChild>
      <section
        aria-label="Theme controls"
        className="z-40 grid max-h-[60dvh] min-w-0 gap-2 overflow-y-auto border-b bg-background p-3 scrollbar-thin data-[state=open]:max-h-[75dvh] lg:col-start-2 lg:row-start-1 lg:max-h-[50dvh] lg:px-4 lg:data-[state=open]:max-h-[65dvh] xl:col-start-3"
      >
        <div className="flex flex-wrap items-center gap-2">
          <GoBack />
          <Random />
          <Explore />
          <GenerateThemeButton />
        </div>
        <div className="border-t border-border">
          <CollapsibleTrigger asChild>
            <Button
              variant="ghost"
              className="h-11 w-full touch-manipulation justify-between px-2.5 lg:h-9 [&[data-state=open]>svg]:rotate-180"
            >
              Theme options
              <ChevronDown className="size-4" aria-hidden="true" />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent role="group" aria-label="Theme options">
            <div className="flex flex-wrap items-start gap-x-5 gap-y-2 px-2.5 pb-1 pt-2">
              <GenerateUnlinkedToggle />
              <ThemeAppearanceControls />
            </div>
          </CollapsibleContent>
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
    </Collapsible>
  );
}
