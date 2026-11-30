"use client";

import { type ReactNode } from "react";

import { CustomizeThemePanel } from "@/client/components/menu/customize";
import { OkhclThemePicker } from "@/client/components/okhcl-picker/okhcl-picker";
import { cn } from "@/client/lib/cn";
import { previewAtom } from "@/client/lib/workspace-state";

import { WorkspaceUrl } from "./workspace-url";
import { useAtom } from "jotai";
import { Eye, Palette } from "lucide-react";

export function ThemeWorkspace({ preview }: { preview: ReactNode }) {
  const [{ mobile: mobileTab }, setPreview] = useAtom(previewAtom);
  const setMobileTab = (mobile: "colors" | "preview") =>
    setPreview((prev) => ({ ...prev, mobile }));

  return (
    <div className="flex min-h-screen w-full flex-col lg:h-[100dvh] lg:overflow-hidden">
      <WorkspaceUrl />
      {/* Mobile tab bar */}
      <div className="sticky top-0 z-40 border-b border-border bg-background/95 px-3 py-2 backdrop-blur lg:hidden">
        <div
          role="tablist"
          aria-label="Theme studio views"
          className="grid w-full grid-cols-2 rounded-lg bg-muted p-1"
        >
          <button
            type="button"
            role="tab"
            id="studio-tab-colors"
            aria-selected={mobileTab === "colors"}
            aria-controls="studio-panel-colors"
            onClick={() => setMobileTab("colors")}
            className={cn(
              "inline-flex items-center justify-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-all",
              mobileTab === "colors"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Palette className="size-4" />
            Colors
          </button>
          <button
            type="button"
            role="tab"
            id="studio-tab-preview"
            aria-selected={mobileTab === "preview"}
            aria-controls="studio-panel-preview"
            onClick={() => setMobileTab("preview")}
            className={cn(
              "inline-flex items-center justify-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-all",
              mobileTab === "preview"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Eye className="size-4" />
            Preview &amp; Export
          </button>
        </div>
      </div>

      {/* Split screen on desktop, tabbed on mobile */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-2">
        {/* Left half: OKHCL Primary/Secondary Picker + Customize Theme column */}
        <section
          id="studio-panel-colors"
          aria-labelledby="studio-tab-colors"
          className={cn(
            "min-w-0 border-border lg:block lg:h-full lg:overflow-y-auto lg:border-r lg:scrollbar-thin",
            mobileTab === "colors" ? "block" : "hidden",
          )}
        >
          <div className="grid grid-cols-1 gap-6 p-4 pb-32 xl:gap-5 xl:p-5 xl:pb-32 min-[1800px]:grid-cols-[minmax(0,1fr)_248px]">
            <div className="min-w-0">
              <OkhclThemePicker />
            </div>
            <div className="min-w-0 border-t border-border pt-6 min-[1800px]:border-l min-[1800px]:border-t-0 min-[1800px]:pl-5 min-[1800px]:pt-0">
              <CustomizeThemePanel compact />
            </div>
          </div>
        </section>

        {/* Right half: shadcn/ui theme preview & export */}
        <section
          id="studio-panel-preview"
          aria-labelledby="studio-tab-preview"
          className={cn(
            "min-w-0 @container lg:block lg:h-full lg:overflow-y-auto lg:scrollbar-thin",
            mobileTab === "preview" ? "block" : "hidden",
          )}
        >
          {preview}
        </section>
      </div>
    </div>
  );
}
