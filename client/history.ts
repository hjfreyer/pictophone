// This browser's history of the games it played to the end, kept in local
// storage. There are no accounts, so this is the only record a player has of
// which games they were in.

const KEY = "pictophone.history";
/** Enough for years of game nights, and still tiny. */
const MAX_GAMES = 200;

export type PastGame = {
  gameId: string;
  /** When this browser first saw the game over, in milliseconds since the epoch. */
  finishedAt: number;
  /** This player's name in that game. */
  name: string;
  /** Everyone who played, in seating order. */
  players: string[];
  /** The phrase that started this player's own stack, if any. */
  phrase: string | null;
};

/** The games this browser has finished, newest first. */
export function pastGames(): PastGame[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isPastGame) : [];
  } catch {
    return [];
  }
}

/** Note a finished game. Seeing it again, say after a reload, changes nothing. */
export function recordGame(game: PastGame): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(withGame(pastGames(), game)));
  } catch {
    // Storage full or blocked: the history is a nicety, so do without it.
  }
}

/** `games` with `game` added at the front, unless it's there already. */
export function withGame(games: PastGame[], game: PastGame): PastGame[] {
  if (games.some((g) => g.gameId === game.gameId)) return games;
  return [game, ...games].slice(0, MAX_GAMES);
}

function isPastGame(x: unknown): x is PastGame {
  const g = x as PastGame;
  return (
    typeof g === "object" &&
    g !== null &&
    typeof g.gameId === "string" &&
    typeof g.finishedAt === "number" &&
    typeof g.name === "string" &&
    Array.isArray(g.players) &&
    (g.phrase === null || typeof g.phrase === "string")
  );
}
