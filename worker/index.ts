import { isCode, normalizeCode } from "../shared/code";
import type { CodeSlot } from "./codes";
import { createGame } from "./create";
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


const GAME_ID = "[A-Za-z0-9_-]{22}";

function isGameId(id: unknown): id is string {
  return typeof id === "string" && new RegExp(`^${GAME_ID}$`).test(id);
}
const SOCKET_PATH = new RegExp(`^/api/games/(${GAME_ID})/ws$`);
const ARCHIVE_PATH = new RegExp(`^/api/games/(${GAME_ID})/archive$`);
const CODE_PATH = /^\/api\/codes\/([^/]+)$/;

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/games" && request.method === "POST") {
      // previousGameId, if given, makes the new game another round of that one.
      const body = (await request.json().catch(() => null)) as {
        playerId?: unknown;
        previousGameId?: unknown;
      } | null;
      const adminId = body?.playerId;
      if (!isPlayerId(adminId)) return new Response("Bad player ID", { status: 400 });
      const previousGameId = body?.previousGameId ?? null;
      if (previousGameId !== null && !isGameId(previousGameId)) {
        return new Response("Bad previous game ID", { status: 400 });
      }
      const result = await createGame(env, adminId, previousGameId);
      if ("error" in result) return new Response(result.error, { status: 409 });
      return Response.json(result);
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
