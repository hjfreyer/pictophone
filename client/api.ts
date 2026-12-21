import { playerId } from "./identity";

/**
 * Make a new game, hosted by this player, and resolve to its ID. With
 * `previousGameId`, it's another round of that game. Rejects with a message
 * to show the player.
 */
export async function createGame(previousGameId?: string): Promise<string> {
  let response: Response;
  try {
    response = await fetch("/api/games", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playerId: playerId(), previousGameId }),
    });
  } catch {
    throw new Error("Couldn't reach the server. Try again.");
  }
  // A 409 says why this player can't make that follow-up.
  if (response.status === 409) throw new Error(await response.text());
  if (!response.ok) throw new Error("Couldn't create a game. Try again.");
  return ((await response.json()) as { id: string }).id;
}
