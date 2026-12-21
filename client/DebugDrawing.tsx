import { CANVAS_HEIGHT, CANVAS_WIDTH, type Stroke } from "../shared/game";
import { Drawing } from "./Drawing";

const BLUE = "#1b5fc1";
const ORANGE = "#c1661b";

function circle(cx: number, cy: number, r: number, steps = 40): number[] {
  const points: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 2 * Math.PI;
    points.push(Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a)));
  }
  return points;
}

/** A house under the sun, in two pens, reaching all four edges of the canvas. */
export const TEST_DRAWING: Stroke[] = [
  // Frame, to check nothing is cropped.
  { color: BLUE, points: [0, 0, CANVAS_WIDTH, 0, CANVAS_WIDTH, CANVAS_HEIGHT, 0, CANVAS_HEIGHT, 0, 0] },
  { color: ORANGE, points: circle(580, 170, 90) },
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((i): Stroke => {
    const a = (i / 8) * 2 * Math.PI;
    const p = (r: number) => [Math.round(580 + r * Math.cos(a)), Math.round(170 + r * Math.sin(a))];
    return { color: ORANGE, points: [...p(115), ...p(150)] };
  }),
  // Walls and roof.
  { color: BLUE, points: [150, 850, 150, 550, 450, 550, 450, 850, 150, 850] },
  { color: BLUE, points: [110, 570, 300, 380, 490, 570] },
  // Door and window.
  { color: ORANGE, points: [260, 850, 260, 700, 340, 700, 340, 850] },
  { color: ORANGE, points: [190, 600, 250, 600, 250, 660, 190, 660, 190, 600] },
  // Ground.
  { color: BLUE, points: [30, 850, 120, 845, 250, 855, 400, 848, 560, 856, 720, 850] },
];

/** /debug/drawing: a fixed drawing shown as in a slideshow, for testing display. */
export function DebugDrawing() {
  const entries = [
    { caption: "A house under the sun" },
    { drawing: TEST_DRAWING },
    { caption: "A cottage on a sunny day" },
    { drawing: TEST_DRAWING },
  ];
  return (
    <>
      <h2>Test stack</h2>
      {entries.map((entry, i) => (
        <div className="card entry" key={i}>
          <div className="by">{entry.drawing ? "Drawn by" : "Captioned by"} Test</div>
          {entry.drawing ? <Drawing strokes={entry.drawing} /> : <div className="caption">{entry.caption}</div>}
        </div>
      ))}
    </>
  );
}
