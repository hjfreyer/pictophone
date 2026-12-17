/** /debug: links to the pages for testing parts of the UI by hand. */
export function DebugIndex() {
  return (
    <>
      <h2>Debug</h2>
      <ul>
        <li>
          <a href="/debug/draw">Drawing pad</a>: the pad on its own. Check strokes, both pens, and that
          scribbling on an iPhone neither scrolls nor selects text.
        </li>
        <li>
          <a href="/debug/drawing">Shown drawing</a>: a fixed drawing laid out like a slideshow stack.
          Check it renders sharply and that the page scrolls when a finger starts on the drawing.
        </li>
      </ul>
    </>
  );
}
