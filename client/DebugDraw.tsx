import { useState } from "react";
import { randomPalette, type Stroke } from "../shared/game";
import { DrawingPad } from "./DrawingPad";

/** /debug/draw: the drawing pad on its own, for testing. Nothing is saved. */
export function DebugDraw() {
  const [round, setRound] = useState(0);
  const [colors, setColors] = useState(() => randomPalette(Math.random));
  const [result, setResult] = useState<Stroke[] | null>(null);

  function reset() {
    setColors(randomPalette(Math.random));
    setResult(null);
    setRound((r) => r + 1);
  }

  const points = result?.reduce((n, s) => n + s.points.length / 2, 0) ?? 0;
  return (
    <div className="debug-draw">
      <DrawingPad key={round} colors={colors} onSubmit={(strokes) => setResult([...strokes])} />
      {result && (
        <p className="muted">
          Submitted {result.length} strokes, {points} points.
        </p>
      )}
      <div className="actions">
        <button className="secondary" onClick={reset}>
          New canvas
        </button>
      </div>
    </div>
  );
}
