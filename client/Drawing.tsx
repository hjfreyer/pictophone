import { useEffect, useRef } from "react";
import type { Stroke } from "../shared/game";
import { drawStrokes, fitCanvas } from "./canvas";

/** A finished drawing, read-only. */
export function Drawing({ strokes }: { strokes: Stroke[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const paint = () => drawStrokes(fitCanvas(canvas), strokes);
    paint();
    const observer = new ResizeObserver(paint);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [strokes]);
  return <canvas ref={ref} className="drawing" />;
}
