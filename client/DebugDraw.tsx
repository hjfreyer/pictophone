import { useState } from "react";
import type { Stroke } from "../shared/game";
import { randomPalette } from "../shared/palette";
import { DebugViewport } from "./DebugViewport";
import { DrawingRound, PlayScreen } from "./Play";

/** Phrases of different lengths, up to the longest a caption can be. */
const PROMPTS = [
  "A cottage on a sunny day",
  "A cottage on a sunny day, with smoke coming out of the chimney",
  "A cottage on a sunny day, with smoke coming out of the chimney, a cat asleep on the roof and " +
    "somebody's washing hung out to dry in the garden",
];

/** /debug/draw: a drawing round on its own, for testing. Nothing is saved. */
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
    <PlayScreen
      status={<DebugViewport />}
      label={
        <button className="link" onClick={reset}>
          New canvas
        </button>
      }
    >
      {result && (
        <p className="banner">
          Submitted {result.length} strokes, {points} points.
        </p>
      )}
      <DrawingRound
        key={round}
        prompt={PROMPTS[round % PROMPTS.length]}
        colors={colors}
        onSubmit={(strokes) => setResult([...strokes])}
      />
    </PlayScreen>
  );
}
