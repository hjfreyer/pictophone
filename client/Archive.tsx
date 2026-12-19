import { useEffect, useState } from "react";
import type { Archive } from "../shared/view";
import { Link, Stack } from "./Stack";

/** How often to look again while the game is still being played. */
const RECHECK_MS = 10_000;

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
    let retry: ReturnType<typeof setTimeout> | undefined;
    async function load() {
      try {
        const res = await fetch(`/api/games/${gameId}/archive`);
        if (!res.ok) throw new Error(res.statusText);
        const next = (await res.json()) as Archive;
        if (stopped) return;
        setArchive(next);
        if (next.status === "unfinished") retry = setTimeout(load, RECHECK_MS);
      } catch {
        if (!stopped) setArchive("error");
      }
    }
    load();
    return () => {
      stopped = true;
      clearTimeout(retry);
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
  const nav = (
    <div className="actions">
      <Link to={list}>← All stacks</Link>
      {stack > 0 && <Link to={`${list}/stack/${stack}`}>Previous stack</Link>}
      {stack + 1 < archive.stacks.length && <Link to={`${list}/stack/${stack + 2}`}>Next stack →</Link>}
    </div>
  );
  return (
    <>
      {nav}
      <p className="muted">
        Stack {stack + 1} of {archive.stacks.length}
      </p>
      <Stack title={`${shown.owner}'s stack`} entries={shown.entries} />
      {nav}
    </>
  );
}
