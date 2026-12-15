import clientJs from "../build/client.txt";
import page from "../client/index.html";
import { type GameRoom, isPlayerId } from "./room";

export { GameRoom } from "./room";

export interface Env {
  GAMES: DurableObjectNamespace<GameRoom>;
}

/** 128 random bits, base64url: 22 characters, not practically guessable. */
function newGameId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

const GAME_ID = "[A-Za-z0-9_-]{22}";
const SOCKET_PATH = new RegExp(`^/api/games/(${GAME_ID})/ws$`);
const PAGE_PATH = new RegExp(`^/(g/${GAME_ID})?$`);

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/games" && request.method === "POST") {
      const body = await request.json().catch(() => null);
      const adminId = (body as { playerId?: unknown } | null)?.playerId;
      if (!isPlayerId(adminId)) return new Response("Bad player ID", { status: 400 });
      const id = newGameId();
      await env.GAMES.get(env.GAMES.idFromName(id)).create(adminId);
      return Response.json({ id });
    }

    const socket = url.pathname.match(SOCKET_PATH);
    if (socket) return env.GAMES.get(env.GAMES.idFromName(socket[1])).fetch(request);

    if (url.pathname === "/client.js") {
      return new Response(clientJs, {
        headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-cache" },
      });
    }

    // The SPA handles routing within these pages.
    if (PAGE_PATH.test(url.pathname)) {
      return new Response(page, {
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" },
      });
    }

    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
