import { CODE_LIFETIME_MS, isCode, normalizeCode, randomCode } from "../shared/code";
import type { CodeSlot } from "./codes";
import type { GameIndex } from "./games";
import { type GameRoom, isPlayerId } from "./room";

export { CodeSlot } from "./codes";
export { GameIndex } from "./games";
export { GameRoom } from "./room";

export interface Env {
  GAMES: DurableObjectNamespace<GameRoom>;
  CODES: DurableObjectNamespace<CodeSlot>;
  INDEX: DurableObjectNamespace<GameIndex>;
}

function gameIndex(env: Env): DurableObjectStub<GameIndex> {
  return env.INDEX.get(env.INDEX.idFromName("all"));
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

const GAME_ID = "[A-Za-z0-9_-]{22}";
const SOCKET_PATH = new RegExp(`^/api/games/(${GAME_ID})/ws$`);
const ARCHIVE_PATH = new RegExp(`^/api/games/(${GAME_ID})/archive$`);
const CODE_PATH = /^\/api\/codes\/([^/]+)$/;

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/games" && request.method === "POST") {
      const body = await request.json().catch(() => null);
      const adminId = (body as { playerId?: unknown } | null)?.playerId;
      if (!isPlayerId(adminId)) return new Response("Bad player ID", { status: 400 });
      const id = newGameId();
      const expiresAt = Date.now() + CODE_LIFETIME_MS;
      const code = await claimCode(env, id, expiresAt);
      await env.GAMES.get(env.GAMES.idFromName(id)).create(id, adminId, code, expiresAt);
      await gameIndex(env).add(id, Date.now());
      return Response.json({ id, code });
    }

    const lookup = url.pathname.match(CODE_PATH);
    if (lookup && request.method === "GET") {
      const code = normalizeCode(decodeURIComponent(lookup[1]));
      const id = isCode(code) ? await env.CODES.get(env.CODES.idFromName(code)).lookup() : null;
      if (!id) return new Response("No game has that code", { status: 404 });
      return Response.json({ id });
    }

    const archive = url.pathname.match(ARCHIVE_PATH);
    if (archive && request.method === "GET") {
      return Response.json(await env.GAMES.get(env.GAMES.idFromName(archive[1])).archive());
    }

    const socket = url.pathname.match(SOCKET_PATH);
    if (socket) return env.GAMES.get(env.GAMES.idFromName(socket[1])).fetch(request);

    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
