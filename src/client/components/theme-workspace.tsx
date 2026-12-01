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

// Match the lg and xl layout changes applied by Tailwind.
const splitLayout = "(min-width: 1024px)";
const inlineCustomizeLayout = "(min-width: 1280px)";

function subscribeLayout(listener: () => void) {
  const queries = [splitLayout, inlineCustomizeLayout].map((query) =>
    matchMedia(query),
  );
  queries.forEach((media) => media.addEventListener("change", listener));
  return () =>
    queries.forEach((media) => media.removeEventListener("change", listener));
}

function getLayout() {
  if (matchMedia(inlineCustomizeLayout).matches) return "wide";
  return matchMedia(splitLayout).matches ? "split" : "compact";
}

export function ThemeWorkspace({ preview }: { preview: ReactNode }) {
  const [{ mobile: selectedView }, setPreview] = useAtom(previewAtom);
  const showBoth = useAtomValue(showBothModesAtom);
  const layout = useSyncExternalStore(
    subscribeLayout,
    getLayout,
    () => "compact",
  );
  const alreadyVisible =
    (selectedView === "colors" && layout !== "compact") ||
    (selectedView === "customize" && layout === "wide");
  const view = alreadyVisible ? "preview" : selectedView;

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
        className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_min(60%,40.5rem)] xl:grid-cols-[clamp(22rem,27%,36rem)_16.5rem_minmax(0,1fr)]"
      >
        <ThemeToolbar />

        <TabsContent
          forceMount
          value="colors"
          className="relative mt-0 min-w-0 overflow-y-auto p-4 scrollbar-thin data-[state=inactive]:hidden lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:border-r lg:data-[state=inactive]:block xl:px-2 xl:py-5"
        >
          <OkhclThemePicker />
        </TabsContent>

        <TabsContent
          forceMount
          value="customize"
          className="relative mt-0 min-w-0 overflow-y-auto p-4 scrollbar-thin data-[state=inactive]:hidden lg:col-start-2 xl:row-span-2 xl:row-start-1 xl:border-r xl:px-3 xl:py-5 xl:data-[state=inactive]:block"
        >
          <CustomizeThemePanel />
        </TabsContent>

        <TabsContent
          forceMount
          value="preview"
          className={cn(
            "relative mt-0 min-h-0 min-w-0 data-[state=inactive]:hidden lg:col-start-2 xl:col-start-3",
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
          className="relative mt-0 min-w-0 overflow-y-auto px-2 py-3 data-[state=inactive]:hidden lg:col-start-2 lg:px-6 xl:col-start-3"
        >
          <ThemeEditor />
        </TabsContent>
      </Tabs>
    </>
  );
}
