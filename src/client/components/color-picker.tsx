"use client";

import { Popover, PopoverTrigger } from "@/client/components/ui/popover";

import { PopoverContent } from "@radix-ui/react-popover";
import {
  hslaToHsva,
  hsvaToHex,
  type ColorResult,
  type HslColor,
} from "@uiw/react-color";
import ChromeColorPicker from "@uiw/react-color-chrome";

export const ColorPicker = ({
  id,
  color,
  onColorChange,
}: {
  id: string;
  color: HslColor;
  onColorChange: (color: ColorResult) => void;
}) => {
  const hsva = hslaToHsva({
    ...color,
    a: 1,
  });

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          className="size-6 flex-shrink-0 overflow-hidden rounded border"
        >
          <svg className="size-full" aria-hidden="true">
            <rect width="100%" height="100%" fill={hsvaToHex(hsva)} />
          </svg>
        </button>
      </PopoverTrigger>
      <PopoverContent className="isolate z-50">
        <ChromeColorPicker color={hsva} onChange={onColorChange} />
      </PopoverContent>
    </Popover>
  );
};
