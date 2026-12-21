import { CODE_LIFETIME_MS, randomCode } from "../shared/code";
import type { Player } from "../shared/game";
import { gameIndex } from "./games";
import type { Env } from "./index";

/**
 * Make a new game in its lobby, with a fresh ID and, if one is free, a short
 * code. With `previousGameId`, it's another round of that game: the earlier
 * game must allow it, and its host, `adminId`, starts seated under the same
 * name. Resolves to the reason when it isn't allowed.
 */
export async function createGame(
  env: Env,
  adminId: string,
  previousGameId: string | null = null,
): Promise<{ id: string; code: string | null } | { error: string }> {
  const id = newGameId();
  const previous = previousGameId ? env.GAMES.get(env.GAMES.idFromName(previousGameId)) : null;
  let players: Player[] = [];
  if (previous) {
    const claim = await previous.claimFollowUp(id, adminId);
    if ("error" in claim) return claim;
    // RPC results lose tuple types: colors comes back as string[].
    players = [claim.host as Player];
  }
  try {
    const expiresAt = Date.now() + CODE_LIFETIME_MS;
    const code = await claimCode(env, id, expiresAt);
    await env.GAMES.get(env.GAMES.idFromName(id)).create(id, adminId, code, expiresAt, players);
    await gameIndex(env).add(id, Date.now());
    return { id, code };
  } catch (e) {
    await previous?.releaseFollowUp(id);
    throw e;
  }
}

/** 128 random bits, base64url: 22 characters, not practically guessable. */
function newGameId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/** Uniform in [0, 1), from the crypto RNG. */
function secureRandom(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
}

/**
 * Claim a free short code for a game. Codes are random, so with few games
 * running the first try almost always works. If every try collides, the game
 * goes without a code and is shared by link only.
 */
async function claimCode(env: Env, gameId: string, expiresAt: number): Promise<string | null> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = randomCode(secureRandom);
    if (await env.CODES.get(env.CODES.idFromName(code)).claim(gameId, expiresAt)) return code;
  }
  return null;
}
