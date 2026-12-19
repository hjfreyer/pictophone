import { useEffect, useState } from "react";
import type { Archive } from "../shared/view";
import { Link, Stack } from "./Stack";

/**
 * A finished game's archive. Anyone with the link can see it, whether or not
 * they played: it depends only on the game, never on who is looking.
 */
export function ArchiveScreen({ gameId, stack }: { gameId: string; stack: number | null }) {
  const archive = useArchive(gameId);
  if (archive === "error") {
    return <div className="error">Couldn't load this game. Try reloading the page.</div>;
  }
  if (archive === null) return <p className="muted">Loading…</p>;
  switch (archive.status) {
    case "missing":
      return (
        <div className="card">
          <p>There's no game at this link.</p>
          <p>
            <a href="/">Start a new one</a>
          </p>
        </div>
      );
    case "unfinished":
      return (
        <div className="card">
          <p>This game isn't over yet. Its stacks will be here once show and tell is done.</p>
          <p>
            <Link to={`/g/${gameId}`}>Go to the game</Link>
          </p>
        </div>
      );
    case "done":
      return stack === null ? (
        <StackList archive={archive} gameId={gameId} />
      ) : (
        <ArchivedStack archive={archive} gameId={gameId} stack={stack} />
      );
  }
}

function useArchive(gameId: string): Archive | null | "error" {
  const [archive, setArchive] = useState<Archive | null | "error">(null);
  useEffect(() => {
    let stopped = false;
    async function load() {
      try {
        const res = await fetch(`/api/games/${gameId}/archive`);
        if (!res.ok) throw new Error(res.statusText);
        const next = (await res.json()) as Archive;
        if (!stopped) setArchive(next);
      } catch {
        if (!stopped) setArchive("error");
      }
    }
    load();
    return () => {
      stopped = true;
    };
  }, [gameId]);
  return archive;
}

type Done = Extract<Archive, { status: "done" }>;

function StackList({ archive, gameId }: { archive: Done; gameId: string }) {
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);
  return (
    <>
      <h2>The stacks</h2>
      <ul className="archive">
        {archive.stacks.map((s, i) => {
          const first = s.entries[0];
          return (
            <li key={i}>
              <Link to={`/g/${gameId}/view/stack/${i + 1}`}>
                <span className="owner">{s.owner}'s stack</span>
                {first?.kind === "caption" && <span className="muted">“{first.text}”</span>}
              </Link>
            </li>
          );
        })}
      </ul>
      <p>
        <a href="/">Start a new game</a>
      </p>
    </>
  );
}

function ArchivedStack({ archive, gameId, stack }: { archive: Done; gameId: string; stack: number }) {
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [stack]);
  const list = `/g/${gameId}/view`;
  const shown = archive.stacks[stack];
  if (!shown) {
    return (
      <div className="card">
        <p>This game has no such stack.</p>
        <p>
          <Link to={list}>See all the stacks</Link>
        </p>
      </div>
    );
  }
  const pager = <Pager list={list} stack={stack} stacks={archive.stacks.length} />;
  return (
    <>
      <p className="back">
        <Link to={list}>‹ All stacks</Link>
      </p>
      {pager}
      <Stack title={`${shown.owner}'s stack`} entries={shown.entries} />
      {pager}
    </>
  );
}

/** Previous and next buttons either side of "Stack N of M". */
function Pager({ list, stack, stacks }: { list: string; stack: number; stacks: number }) {
  const button = (to: number, label: string) =>
    to >= 0 && to < stacks ? (
      <Link to={`${list}/stack/${to + 1}`} className="pager-button">
        {label}
      </Link>
    ) : (
      // Keeps the counter centred at either end.
      <span className="pager-button" aria-disabled="true">
        {label}
      </span>
    );
  return (
    <nav className="pager" aria-label="Stacks">
      {button(stack - 1, "‹ Previous")}
      <span className="muted">
        Stack {stack + 1} of {stacks}
      </span>
      {button(stack + 1, "Next ›")}
    </nav>
  );
}
