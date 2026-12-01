"use client";

import { CopyButton } from "@/client/components/copy-button";
import { MenuButton } from "@/client/components/menu/menu-button";
import { Button } from "@/client/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/client/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/client/components/ui/drawer";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/client/components/ui/tooltip";
import { useSelectedTheme } from "@/client/lib/use-selected-theme";
import { useThemeConfig } from "@/client/lib/use-theme-config";
import { configToCss, themeExportFilename } from "@/shared/theme-css";

import { useIsMobile } from "@jlns/hooks";
import { Download } from "lucide-react";
import { RemoveScroll } from "react-remove-scroll";
import { toast } from "sonner";

const title = "Export theme CSS";
const description = "Copy the CSS below or download it as a stylesheet file.";

export const CopyCode = () => {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <Drawer>
        <DrawerTrigger asChild>
          <MenuButton>Export</MenuButton>
        </DrawerTrigger>

        <DrawerContent>
          <RemoveScroll className="flex max-h-[80svh] flex-col p-4">
            <DrawerHeader>
              <DrawerTitle>{title}</DrawerTitle>
              <DrawerDescription>{description}</DrawerDescription>
            </DrawerHeader>
            <Content />
          </RemoveScroll>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog>
      <Tooltip>
        <DialogTrigger asChild>
          <TooltipTrigger asChild>
            <MenuButton>Export</MenuButton>
          </TooltipTrigger>
        </DialogTrigger>
        <TooltipContent>Copy or download current theme CSS</TooltipContent>
      </Tooltip>
      <DialogContent className="flex max-h-[95vh] w-[98vw] max-w-screen-lg flex-col">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <Content />
      </DialogContent>
    </Dialog>
  );
};

const Content = () => {
  const config = useThemeConfig();
  const selectedTheme = useSelectedTheme();

  const themeTemplate = configToCss(config);

  function downloadCss() {
    const filename = themeExportFilename(
      config,
      themeTemplate,
      selectedTheme?.name,
    );
    const blob = new Blob([themeTemplate], {
      type: "text/css;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success(`Downloaded ${filename}`);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button variant="outline" size="sm" onClick={downloadCss}>
          <Download className="mr-2 size-3.5" aria-hidden="true" />
          Download .css
        </Button>
        <CopyButton value={themeTemplate} />
      </div>
      <div className="relative grid min-h-0 flex-1 rounded-md border bg-muted">
        <pre className="h-full overflow-auto">
          <code className="block rounded px-2 py-3 font-mono text-xs lg:text-sm">
            {themeTemplate}
          </code>
        </pre>
      </div>
    </div>
  );
};
