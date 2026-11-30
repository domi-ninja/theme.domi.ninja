import {
  channels,
  coordinateCss,
  type Coordinates,
  type PlaneRequest,
} from "./picker-modes";

const canvas = new OffscreenCanvas(256, 160);
const context = canvas.getContext("2d", { colorSpace: "display-p3" })!;

self.onmessage = (event: MessageEvent<PlaneRequest>) => {
  const { mode, mapping, fixedValue } = event.data;
  const point: Coordinates = [0, 0, 0];
  point[mapping.fixed] = fixedValue;
  const maxX = channels[mode][mapping.x].max;
  const maxY = channels[mode][mapping.y].max;
  for (let y = 0; y < canvas.height; y++) {
    point[mapping.y] = (1 - y / (canvas.height - 1)) * maxY;
    for (let x = 0; x < canvas.width; x++) {
      point[mapping.x] = (x / (canvas.width - 1)) * maxX;
      context.fillStyle = coordinateCss(point, mode);
      context.fillRect(x, y, 1, 1);
    }
  }
  const bitmap = canvas.transferToImageBitmap();
  self.postMessage(bitmap, { transfer: [bitmap] });
};
