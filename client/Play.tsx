import { type ReactNode, useEffect, useRef, useState } from "react";
import { MAX_CAPTION_LENGTH, type Stroke } from "../shared/game";
import type { Palette } from "../shared/palette";
import { Drawing } from "./Drawing";
import { DrawingPad } from "./DrawingPad";

/**
 * The screen for a round of play. Unlike the rest of the app it never
 * scrolls: it is fixed to the part of the window that is actually visible,
 * and everything in it shares that space. So a stray swipe can't move the
 * page mid-drawing, and when the keyboard opens the drawing being captioned
 * shrinks to fit above it rather than sliding out of view.
 */
export function PlayScreen({
  status,
  label,
  children,
}: {
  /** Left of the status line: where the game is, such as "Round 2 of 5". */
  status: ReactNode;
  /** Right of the status line: what to do, such as "Draw this". */
  label?: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useVisibleViewport();
  useEffect(() => {
    // touch-action: none already stops a finger from panning or zooming the
    // screen. Cancelling the moves as well stops the browser from treating a
    // flick as the start of a scroll at all, which Chrome otherwise does, and
    // then swallows the next tap as if it had been made to stop the scroll.
    // A text field keeps its moves, which place the caret. React's touch
    // listeners are passive, so this one has to be added by hand.
    const block = (event: TouchEvent) => {
      if (!(event.target instanceof HTMLInputElement)) event.preventDefault();
    };
    const screen = ref.current!;
    screen.addEventListener("touchmove", block, { passive: false });
    return () => screen.removeEventListener("touchmove", block);
  }, []);
  return (
    <div className="play" ref={ref}>
      <div className="play-status">
        <span>{status}</span>
        {label && <span>{label}</span>}
      </div>
      {children}
    </div>
  );
}

/**
 * Tracks the visual viewport, which is the part of the window the on-screen
 * keyboard doesn't cover, in --vv-height and --vv-top on <html>. Phones
 * don't shrink the page when the keyboard opens; they shrink the visual
 * viewport and pan it to the focused field, and a fixed element stays put
 * behind the keyboard unless it follows along. Also marks <html> as playing,
 * which stops the page underneath from scrolling or bouncing.
 */
function useVisibleViewport(): void {
  useEffect(() => {
    const root = document.documentElement;
    const viewport = window.visualViewport;
    root.classList.add("playing");
    const update = () => {
      if (!viewport) return;
      root.style.setProperty("--vv-height", `${viewport.height}px`);
      root.style.setProperty("--vv-top", `${viewport.offsetTop}px`);
    };
    update();
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    return () => {
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      root.classList.remove("playing");
      root.style.removeProperty("--vv-height");
      root.style.removeProperty("--vv-top");
    };
  }, []);
}

/** A phrase to draw: the prompt, then the pad in whatever space is left. */
export function DrawingRound({
  prompt,
  colors,
  onSubmit,
}: {
  prompt: string;
  colors: Palette;
  onSubmit: (strokes: Stroke[]) => void;
}) {
  return (
    <>
      {/* A long phrase is set smaller, so it costs the pad fewer lines. */}
      <p className={`play-prompt${prompt.length > LONG_PROMPT ? " long" : ""}`}>{prompt}</p>
      <DrawingPad colors={colors} onSubmit={onSubmit} />
    </>
  );
}

/** Phrases longer than this, in characters, are shown in smaller type. */
const LONG_PROMPT = 60;

/**
 * Something to write: a caption for the drawing, or with no drawing, the
 * phrase that starts a stack.
 */
export function CaptionRound({
  drawing,
  onSubmit,
}: {
  drawing: Stroke[] | null;
  onSubmit: (text: string) => void;
}) {
  if (drawing === null) {
    // Everything sits at the top of the screen, clear of the keyboard.
    return (
      <>
        <p className="play-prompt">Write a phrase for someone else to draw.</p>
        <CaptionForm autoFocus label="Your phrase" onSubmit={onSubmit} />
      </>
    );
  }
  // The field doesn't take focus by itself: the drawing is shown at full
  // size first, and shrinks to make room for the keyboard once it's tapped.
  return (
    <>
      <div className="play-stage">
        <Drawing strokes={drawing} />
      </div>
      <CaptionForm label="Your caption" onSubmit={onSubmit} />
    </>
  );
}

function CaptionForm({
  label,
  autoFocus,
  onSubmit,
}: {
  label: string;
  autoFocus?: boolean;
  onSubmit: (text: string) => void;
}) {
  const [text, setText] = useState("");
  const [submitted, setSubmitted] = useState(false);
  return (
    <form
      className="play-bar"
      onSubmit={(e) => {
        e.preventDefault();
        setSubmitted(true);
        onSubmit(text);
      }}
    >
      <input
        type="text"
        aria-label={label}
        placeholder={label}
        value={text}
        maxLength={MAX_CAPTION_LENGTH}
        autoFocus={autoFocus}
        autoComplete="off"
        enterKeyHint="done"
        onChange={(e) => {
          setText(e.target.value);
          setSubmitted(false);
        }}
      />
      <button disabled={!text.trim() || submitted}>Done</button>
    </form>
  );
}

/** Shown in place of a round's task, once it's handed in. */
export function PlayMessage({ children }: { children: ReactNode }) {
  return <div className="play-message">{children}</div>;
}
