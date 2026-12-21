import { useState } from "react";
import { CODE_LENGTH, isCode, normalizeCode } from "../shared/code";
import { createGame } from "./api";
import { navigate } from "./App";
import { type PastGame, pastGames } from "./history";
import { Link } from "./Stack";

export function Home() {
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  async function create() {
    setCreating(true);
    setError(null);
    try {
      navigate(`/g/${await createGame()}`);
    } catch (e) {
      setError((e as Error).message);
      setCreating(false);
    }
  }

  async function join() {
    const wanted = normalizeCode(code);
    if (!isCode(wanted)) {
      setJoinError(`Codes are ${CODE_LENGTH} letters.`);
      return;
    }
    setJoining(true);
    setJoinError(null);
    try {
      const response = await fetch(`/api/codes/${wanted}`);
      if (response.status === 404) {
        setJoinError("No game is waiting with that code. Check it, or ask for the link.");
        setJoining(false);
        return;
      }
      if (!response.ok) throw new Error(await response.text());
      const { id } = (await response.json()) as { id: string };
      navigate(`/g/${id}`);
    } catch {
      setJoinError("Couldn't look up that code. Try again.");
      setJoining(false);
    }
  }

  return (
    <>
      <p className="muted">
        Write a phrase, draw someone else's, caption a drawing, and see how it all went wrong.
      </p>
      <div className="card">
        <p>Joining a game? Enter its code.</p>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            join();
          }}
        >
          <input
            type="text"
            className="code-input"
            placeholder="Code"
            aria-label="Game code"
            value={code}
            maxLength={CODE_LENGTH + 2}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase());
              setJoinError(null);
            }}
          />
          <button disabled={joining || !code.trim()}>Join</button>
        </form>
        {joinError && <div className="error">{joinError}</div>}
      </div>
      <div className="card">
        <p>Or start a new game and invite everyone playing.</p>
        <div className="actions">
          <button className="secondary" onClick={create} disabled={creating}>
            Create a game
          </button>
        </div>
        {error && <div className="error">{error}</div>}
      </div>
      <History />
    </>
  );
}

/** The games this browser has played to the end, each linking to its stacks. */
function History() {
  const [games] = useState(pastGames);
  if (games.length === 0) return null;
  return (
    <>
      <h2>Your games</h2>
      <ul className="archive">
        {games.map((g) => (
          <li key={g.gameId}>
            <Link to={`/g/${g.gameId}/view`}>
              <span className="owner">{formatDate(g.finishedAt)}</span>
              <span>{withOthers(g)}</span>
              {g.phrase && <span className="muted">You started with “{g.phrase}”</span>}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

function formatDate(ms: number): string {
  const date = new Date(ms);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: sameYear ? undefined : "numeric",
  });
}

function withOthers(game: PastGame): string {
  const others = game.players.filter((p) => p !== game.name);
  if (others.length <= 1) return `With ${others.join("")}`;
  return `With ${others.slice(0, -1).join(", ")} and ${others[others.length - 1]}`;
}
