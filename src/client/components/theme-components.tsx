"use client";

import { Cards } from "@/client/components/examples/pages/cards/cards";
import { ChartCards } from "@/client/components/examples/pages/cards/chart-cards";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/client/components/ui/tabs";
import { previewAtom } from "@/client/lib/workspace-state";

import { PreviewContrast } from "./preview-contrast";
import { useAtom } from "jotai";

export const ThemeComponents = () => {
  return (
    <PreviewContrast>
      <PreviewExamples />
    </PreviewContrast>
  );
};

export function PreviewExamples() {
  const [preview, setPreview] = useAtom(previewAtom);
  return (
    <Tabs
      value={preview.tab}
      onValueChange={(value) => setPreview((p) => ({ ...p, tab: value }))}
    >
      <TabsList className="mb-10 grid w-full grid-cols-2">
        <TabsTrigger value="components">Components</TabsTrigger>
        <TabsTrigger value="charts">Charts</TabsTrigger>
      </TabsList>
      <TabsContent value="components">
        <Cards />
      </TabsContent>
      <TabsContent value="charts">
        <ChartCards />
      </TabsContent>
    </Tabs>
  );
}
