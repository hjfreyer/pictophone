import { CANVAS_SIZE, type Stroke } from "../shared/game";

/** Pen width, in canvas units. */
export const PEN_WIDTH = 8;

/** Size a canvas's backing store to its on-screen size, for sharp lines. */
export function fitCanvas(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ratio = window.devicePixelRatio || 1;
  const width = Math.round(canvas.clientWidth * ratio);
  if (canvas.width !== width || canvas.height !== width) {
    canvas.width = width;
    canvas.height = width;
  }
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(width / CANVAS_SIZE, 0, 0, width / CANVAS_SIZE, 0, 0);
  return ctx;
}

export function drawStrokes(ctx: CanvasRenderingContext2D, strokes: Stroke[]): void {
  ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  ctx.lineWidth = PEN_WIDTH;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const { color, points } of strokes) {
    ctx.beginPath();
    if (points.length === 2) {
      // A single tap shows as a dot. Browsers don't stroke a zero-length
      // line, round caps or not, so fill a circle instead.
      ctx.fillStyle = color;
      ctx.arc(points[0], points[1], PEN_WIDTH / 2, 0, 2 * Math.PI);
      ctx.fill();
      continue;
    }
    ctx.strokeStyle = color;
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.stroke();
  }
}
