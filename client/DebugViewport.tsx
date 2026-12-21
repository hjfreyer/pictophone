import { useEffect, useState } from "react";

/**
 * The window's size and the visual viewport's, live. A round of play is laid
 * out from these, and phones disagree about them once the keyboard opens, so
 * the debug rounds show them in the status line.
 */
export function DebugViewport() {
  const [text, setText] = useState(measure);
  useEffect(() => {
    const update = () => setText(measure());
    const viewport = window.visualViewport;
    addEventListener("resize", update);
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    return () => {
      removeEventListener("resize", update);
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
    };
  }, []);
  return <>{text}</>;
}

function measure(): string {
  const round = (n: number) => Math.round(n * 10) / 10;
  const page = `${innerWidth}×${innerHeight}`;
  const viewport = window.visualViewport;
  if (!viewport) return page;
  return `${page}, visible ${round(viewport.width)}×${round(viewport.height)} at ${round(viewport.offsetTop)}`;
}
