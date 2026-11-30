"use client";

import * as Icons from "@/client/components/icons";
import { Star } from "@/client/components/star";
import { Button } from "@/client/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/client/components/ui/tooltip";
import { currentWorkspaceUrl } from "@/client/components/workspace-url";
import { useSelectedTheme } from "@/client/lib/use-selected-theme";
import { useSetThemeConfig } from "@/client/lib/use-theme-config";

import { useCopyToClipboard } from "@jlns/hooks";
import { toast } from "sonner";

export const ThemeBanner = () => {
  const theme = useSelectedTheme();
  const setThemeConfig = useSetThemeConfig();
  const { copy } = useCopyToClipboard();

  if (!theme) return null;

  return (
    <div className="sticky inset-x-0 top-0 z-50  backdrop-blur-sm duration-300 animate-in slide-in-from-top-12">
      <div className="flex border-b border-accent bg-background/80 py-2">
        <div className="container flex items-center justify-between gap-6">
          <p className="truncate text-sm font-bold lg:text-xl">{theme.name}</p>

          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 text-sm">
              <Star />
              {theme.starsCount ?? 0}
            </span>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={async () => {
                    const url = currentWorkspaceUrl();

                    await copy(url);
                    toast("Copied theme URL to clipboard", {
                      action: {
                        label: "View",
                        onClick: () => {
                          window.open(url);
                        },
                      },
                    });
                  }}
                >
                  <Icons.Share className="mr-2 size-4" />
                  Share
                </Button>
              </TooltipTrigger>
              <TooltipContent>Share this theme with others.</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setThemeConfig(theme.config);
                  }}
                >
                  <Icons.Reset className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                Reset the current theme to its default values.
              </TooltipContent>
            </Tooltip>
          </div>
        </div>
      </div>
    </div>
  );
};
