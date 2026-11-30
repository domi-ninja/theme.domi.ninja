"use client";

import { useState } from "react";

import { Button } from "@/client/components/customizable/button";
import { Input } from "@/client/components/customizable/input";
import { Label } from "@/client/components/customizable/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/client/components/customizable/popover";
import { usePreviewControl } from "@/client/lib/workspace-state";

export const PopoverDemo = () => {
  const [open, setOpen] = useState(false);

  const [width, setWidth] = usePreviewControl("popover-width", "100%");
  const [maxwidth, setMaxwidth] = usePreviewControl(
    "popover-maxwidth",
    "300px",
  );
  const [height, setHeight] = usePreviewControl("popover-height", "25px");
  const [maxheight, setMaxheight] = usePreviewControl(
    "popover-maxheight",
    "none",
  );
  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="outline">Open popover</Button>
      </PopoverTrigger>
      <PopoverContent className="z-40 w-80">
        <div className="grid gap-4">
          <div className="space-y-2">
            <h4 className="font-medium leading-none">Dimensions</h4>
            <p className="text-sm text-muted-foreground">
              Set the dimensions for the layer.
            </p>
          </div>
          <div className="grid gap-2">
            <div className="grid grid-cols-3 items-center gap-4">
              <Label htmlFor="width">Width</Label>
              <Input
                id="width"
                value={width}
                onChange={(e) => setWidth(e.target.value)}
                className="col-span-2 h-8"
              />
            </div>
            <div className="grid grid-cols-3 items-center gap-4">
              <Label htmlFor="maxWidth">Max. width</Label>
              <Input
                id="maxWidth"
                value={maxwidth}
                onChange={(e) => setMaxwidth(e.target.value)}
                className="col-span-2 h-8"
              />
            </div>
            <div className="grid grid-cols-3 items-center gap-4">
              <Label htmlFor="height">Height</Label>
              <Input
                id="height"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                className="col-span-2 h-8"
              />
            </div>
            <div className="grid grid-cols-3 items-center gap-4">
              <Label htmlFor="maxHeight">Max. height</Label>
              <Input
                id="maxHeight"
                value={maxheight}
                onChange={(e) => setMaxheight(e.target.value)}
                className="col-span-2 h-8"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-6">
          <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>
            Close
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
};
