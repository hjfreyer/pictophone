import { useState } from "react";
import { navigate } from "./App";
import { playerId } from "./identity";

export function Home() {
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setCreating(true);
    setError(null);
    try {
      const response = await fetch("/api/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerId: playerId() }),
      });
      if (!response.ok) throw new Error(await response.text());
      const { id } = (await response.json()) as { id: string };
      navigate(`/g/${id}`);
    } catch {
      setError("Couldn't create a game. Try again.");
      setCreating(false);
    }
  }

  return (
    <>
      <p className="muted">
        Write a phrase, draw someone else's, caption a drawing, and see how it all went wrong.
      </p>
      <div className="card">
        <p>Start a game, then send the link to everyone playing.</p>
        <div className="actions">
          <button onClick={create} disabled={creating}>
            Create a game
          </button>
        </div>
        {error && <div className="error">{error}</div>}
      </div>
    </>
  );
}
