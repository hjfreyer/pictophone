import { useEffect, useState } from "react";

type GameListing = { id: string; createdAt: number };

/** /admin: every game, newest first. Behind Cloudflare Access. */
export function AdminIndex() {
  const [games, setGames] = useState<GameListing[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/games")
      .then(async (response) => {
        if (response.status === 403) throw new Error("You don't have access to this page.");
        if (!response.ok) throw new Error("Couldn't load the games.");
        setGames((await response.json()) as GameListing[]);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  return (
    <>
      <h2>Games</h2>
      {error ? (
        <div className="error">{error}</div>
      ) : !games ? (
        <p className="muted">Loading…</p>
      ) : games.length === 0 ? (
        <p className="muted">No games yet.</p>
      ) : (
        <ul>
          {games.map((game) => (
            <li key={game.id}>
              <a href={`/g/${game.id}`}>{new Date(game.createdAt).toLocaleString()}</a>{" "}
              <span className="muted">{game.id}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
