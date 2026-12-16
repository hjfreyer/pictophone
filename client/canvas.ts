import { CANVAS_HEIGHT, CANVAS_WIDTH, type Stroke } from "../shared/game";

/** Pen width, in canvas units. */
export const PEN_WIDTH = 8;

/** Size a canvas's backing store to its on-screen size, for sharp lines. */
export function fitCanvas(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ratio = window.devicePixelRatio || 1;
  const width = Math.round(canvas.clientWidth * ratio);
  const height = Math.round((width * CANVAS_HEIGHT) / CANVAS_WIDTH);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext("2d")!;
  const scale = width / CANVAS_WIDTH;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  return ctx;
}

export function drawStrokes(ctx: CanvasRenderingContext2D, strokes: Stroke[]): void {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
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
