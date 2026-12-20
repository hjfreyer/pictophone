import type { GameIndex } from "../worker/games";
import { renderGames } from "./page";

export interface Env {
  /** The game Worker's GameIndex, bound across Workers by script_name. */
  INDEX: DurableObjectNamespace<GameIndex>;
  /** Where game links point, such as "https://pictophone.app". */
  GAME_ORIGIN: string;
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    // Access sets ctx.access on every request it authenticated. Without it,
    // the request didn't come through Access: refuse, whatever the reason.
    if (!ctx.access) return new Response("Forbidden", { status: 403 });

    const url = new URL(request.url);
    if (url.pathname !== "/") return new Response("Not found", { status: 404 });
    if (request.method !== "GET") return new Response("Method not allowed", { status: 405 });

    const identity = await ctx.access.getIdentity();
    const games = await env.INDEX.get(env.INDEX.idFromName("all")).list();
    return new Response(renderGames(games, env.GAME_ORIGIN, identity?.email ?? "unknown"), {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  },
} satisfies ExportedHandler<Env>;
