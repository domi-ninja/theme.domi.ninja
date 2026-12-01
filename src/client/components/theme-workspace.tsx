"use client";

import { useSyncExternalStore, type ReactNode } from "react";

import { CustomizeThemePanel } from "@/client/components/menu/customize";
import { ThemeToolbar } from "@/client/components/menu/theme-toolbar";
import { OkhclThemePicker } from "@/client/components/okhcl-picker/okhcl-picker";
import { ThemeEditor } from "@/client/components/theme-editor";
import { Tabs, TabsContent } from "@/client/components/ui/tabs";
import { cn } from "@/client/lib/cn";
import {
  previewAtom,
  showBothModesAtom,
  studioViewSchema,
} from "@/client/lib/workspace-state";

import { WorkspaceUrl } from "./workspace-url";
import { useAtom, useAtomValue } from "jotai";

const desktopLayout = "(min-width: 1024px)";

function subscribeLayout(listener: () => void) {
  const media = matchMedia(desktopLayout);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

export function ThemeWorkspace({ preview }: { preview: ReactNode }) {
  const [{ mobile: selectedView }, setPreview] = useAtom(previewAtom);
  const showBoth = useAtomValue(showBothModesAtom);
  const desktop = useSyncExternalStore(
    subscribeLayout,
    () => matchMedia(desktopLayout).matches,
    () => false,
  );
  const view = desktop && selectedView === "colors" ? "preview" : selectedView;

  return (
    <>
      <WorkspaceUrl />
      <Tabs
        value={view}
        onValueChange={(value) => {
          const view = studioViewSchema.safeParse(value);
          if (view.success)
            setPreview((state) => ({ ...state, mobile: view.data }));
        }}
        className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-cols-2"
      >
        <ThemeToolbar />

        <TabsContent
          forceMount
          value="colors"
          className="mt-0 min-w-0 overflow-y-auto scrollbar-thin data-[state=inactive]:hidden lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:border-r lg:data-[state=inactive]:block"
        >
          <div className="grid grid-cols-1 gap-6 p-4 xl:gap-5 xl:p-5 min-[1800px]:grid-cols-[minmax(0,1fr)_280px]">
            <div className="min-w-0">
              <OkhclThemePicker />
            </div>
            <div className="min-w-0 border-t border-border pt-6 min-[1800px]:border-l min-[1800px]:border-t-0 min-[1800px]:pl-5 min-[1800px]:pt-0">
              <CustomizeThemePanel />
            </div>
          </div>
        </TabsContent>

        <TabsContent
          forceMount
          value="preview"
          className={cn(
            "mt-0 min-h-0 min-w-0 data-[state=inactive]:hidden lg:col-start-2",
            showBoth
              ? "overflow-hidden"
              : "overflow-y-auto @container scrollbar-thin",
          )}
        >
          {preview}
        </TabsContent>

        <TabsContent
          forceMount
          value="editor"
          className="mt-0 min-w-0 overflow-y-auto px-2 py-3 data-[state=inactive]:hidden lg:col-start-2 lg:px-6"
        >
          <ThemeEditor />
        </TabsContent>
      </Tabs>
    </>
  );
}
