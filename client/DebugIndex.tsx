/** /debug: links to the pages for testing parts of the UI by hand. */
export function DebugIndex() {
  return (
    <>
      <h2>Debug</h2>
      <ul>
        <li>
          <a href="/debug/draw">Drawing pad</a>
        </li>
        <li>
          <a href="/debug/drawing">Shown drawing</a>
        </li>
      </ul>
    </>
  );
}
