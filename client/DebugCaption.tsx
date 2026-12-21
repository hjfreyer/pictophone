import { useState } from "react";
import { TEST_DRAWING } from "./DebugDrawing";
import { DebugViewport } from "./DebugViewport";
import { CaptionRound, PlayScreen } from "./Play";

/**
 * /debug/caption: a caption round on its own, for testing, above all how the
 * screen behaves when the keyboard opens. Nothing is saved.
 */
export function DebugCaption() {
  const [round, setRound] = useState(0);
  // Without a drawing, it's the first round: a phrase to start a stack.
  const [withDrawing, setWithDrawing] = useState(true);
  const [result, setResult] = useState<string | null>(null);

  function reset(drawing: boolean) {
    setWithDrawing(drawing);
    setResult(null);
    setRound((r) => r + 1);
  }

  return (
    <PlayScreen
      status={<DebugViewport />}
      label={
        <button className="link" onClick={() => reset(!withDrawing)}>
          {withDrawing ? "First round" : "With a drawing"}
        </button>
      }
    >
      {result !== null && <p className="banner">Submitted “{result}”.</p>}
      <CaptionRound key={round} drawing={withDrawing ? TEST_DRAWING : null} onSubmit={setResult} />
    </PlayScreen>
  );
}
