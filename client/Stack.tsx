import type { ReactNode, Ref } from "react";
import type { ShownEntry } from "../shared/view";
import { navigate } from "./App";
import { Drawing } from "./Drawing";

/** A link within the app that doesn't reload the page, so a game stays connected. */
export function Link({
  to,
  className,
  children,
}: {
  to: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a
      href={to}
      className={className}
      onClick={(e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        navigate(to);
      }}
    >
      {children}
    </a>
  );
}

/** A whole stack, every entry shown: for the review and the archive. */
export function Stack({
  title,
  intro,
  entries,
}: {
  title: string;
  intro?: string;
  entries: ShownEntry[];
}) {
  return (
    <>
      <h2>{title}</h2>
      {intro && <p className="muted">{intro}</p>}
      {entries.map((entry, i) => (
        <EntryCard key={i} entry={entry} first={i === 0} />
      ))}
    </>
  );
}

export function EntryCard({
  entry,
  first,
  cardRef,
}: {
  entry: ShownEntry;
  first: boolean;
  cardRef?: Ref<HTMLDivElement>;
}) {
  return (
    <div className="card entry" ref={cardRef}>
      <div className="by">
        {entry.kind === "caption" ? (first ? "Started by" : "Captioned by") : "Drawn by"} {entry.author}
      </div>
      {entry.kind === "caption" ? (
        <div className="caption">{entry.text}</div>
      ) : (
        <Drawing strokes={entry.strokes} />
      )}
    </div>
  );
}

