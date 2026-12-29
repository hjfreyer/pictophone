import { useEffect, useRef, useState } from "react";
import { CANVAS_HEIGHT, CANVAS_WIDTH, MAX_DRAWING_POINTS, type Stroke } from "../shared/game";
import type { Palette } from "../shared/palette";
import { drawStrokes, fitCanvas } from "./canvas";

/** Minimum distance between recorded points, in canvas units. */
const MIN_STEP = 3;

/**
 * A canvas to draw on with a few pens. No eraser, no undo. Made for a
 * PlayScreen: the canvas takes whatever room is left above the pens.
 */
export function DrawingPad({
  colors,
  onSubmit,
}: {
  colors: Palette;
  onSubmit: (strokes: Stroke[]) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const current = useRef<Stroke | null>(null);
  /** The pointer drawing the current stroke. */
  const drawingPointer = useRef<number | null>(null);
  const [pen, setPen] = useState(0);
  const [empty, setEmpty] = useState(true);
  const [full, setFull] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const paint = () => drawStrokes(fitCanvas(ref.current!), strokes.current);

  useEffect(() => {
    paint();
    const canvas = ref.current!;
    const observer = new ResizeObserver(paint);
    observer.observe(canvas);
    // iOS Safari starts text selection, the magnifier and the callout from
    // touch events, not pointer events, so cancelling those is what stops a
    // long or wandering stroke from selecting text on the page. React's touch
    // listeners are passive, so this one has to be added by hand.
    const block = (event: TouchEvent) => event.preventDefault();
    canvas.addEventListener("touchstart", block, { passive: false });
    canvas.addEventListener("touchmove", block, { passive: false });
    return () => {
      observer.disconnect();
      canvas.removeEventListener("touchstart", block);
      canvas.removeEventListener("touchmove", block);
    };
  }, []);

  function toCanvas(event: React.PointerEvent): [number, number] {
    const rect = ref.current!.getBoundingClientRect();
    const clamp = (v: number, max: number) => Math.max(0, Math.min(max, Math.round(v)));
    return [
      clamp(((event.clientX - rect.left) / rect.width) * CANVAS_WIDTH, CANVAS_WIDTH),
      clamp(((event.clientY - rect.top) / rect.height) * CANVAS_HEIGHT, CANVAS_HEIGHT),
    ];
  }

  function pointCount(): number {
    return strokes.current.reduce((n, s) => n + s.points.length / 2, 0);
  }

  function down(event: React.PointerEvent) {
    // One stroke at a time: a second finger or a resting palm is ignored
    // rather than joined to the stroke being drawn.
    if (drawingPointer.current !== null || event.button !== 0) return;
    if (submitted || pointCount() >= MAX_DRAWING_POINTS) return;
    ref.current!.setPointerCapture(event.pointerId);
    drawingPointer.current = event.pointerId;
    current.current = { color: colors[pen], points: toCanvas(event) };
    strokes.current.push(current.current);
    setEmpty(false);
    paint();
  }

  function move(event: React.PointerEvent) {
    const stroke = current.current;
    if (!stroke || event.pointerId !== drawingPointer.current) return;
    if (pointCount() >= MAX_DRAWING_POINTS) {
      current.current = null;
      setFull(true);
      return;
    }
    const [x, y] = toCanvas(event);
    const n = stroke.points.length;
    if (Math.hypot(x - stroke.points[n - 2], y - stroke.points[n - 1]) < MIN_STEP) return;
    stroke.points.push(x, y);
    paint();
  }

  function up(event: React.PointerEvent) {
    if (event.pointerId !== drawingPointer.current) return;
    drawingPointer.current = null;
    current.current = null;
  }

  return (
    <>
      <div className="play-stage">
        <canvas
          ref={ref}
          className="drawing pad"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onLostPointerCapture={up}
        />
      </div>
      {full && <p className="play-note">That's as much detail as a drawing can hold.</p>}
      <div className="play-bar">
        <div className="pens">
          {colors.map((color, i) => (
            <button
              key={color}
              className={`pen${pen === i ? " selected" : ""}`}
              style={{ background: color }}
              aria-label={`Pen ${i + 1}`}
              aria-pressed={pen === i}
              onClick={() => setPen(i)}
            />
          ))}
        </div>
        <button
          disabled={empty || submitted}
          onClick={() => {
            setSubmitted(true);
            onSubmit(strokes.current);
          }}
          style={{ marginLeft: "auto" }}
        >
          Done
        </button>
      </div>
    </>
  );
}
