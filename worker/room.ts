import { DurableObject } from "cloudflare:workers";
import { type Entry, type Game, GameError, apply, newGame, parseAction } from "../shared/game";
import { type ServerMessage, viewFor } from "../shared/view";
import type { Env } from "./index";

type Meta = Omit<Game, "stacks"> & { stackCount: number };

/**
 * One instance per game. It holds the game state and every player's WebSocket,
 * applies actions one at a time, and pushes each player their view after every
 * change.
 *
 * Storage: "meta" holds everything except the entries, and each entry is kept
 * under its own "entry:<stack>:<index>" key, since drawings can be large.
 */
export class GameRoom extends DurableObject<Env> {
  private game: Game | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.game = await this.load();
    });
  }

  /** Called once by the Worker right after it picks a fresh game ID. */
  async create(adminId: string): Promise<void> {
    if (this.game) throw new Error("Game already exists");
    this.game = newGame(adminId);
    await this.ctx.storage.put("meta", toMeta(this.game));
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected a WebSocket upgrade", { status: 426 });
    }
    const playerId = new URL(request.url).searchParams.get("player") ?? "";
    if (!isPlayerId(playerId)) return new Response("Bad player ID", { status: 400 });

    const { 0: client, 1: server } = new WebSocketPair();
    // Hibernatable: the object can leave memory between messages without
    // dropping connections. The tag records which player is on the socket.
    this.ctx.acceptWebSocket(server, [playerId]);
    send(server, { type: "view", view: viewFor(this.game, playerId) });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const playerId = this.ctx.getTags(ws)[0];
    try {
      if (!this.game) throw new GameError("This game doesn't exist.");
      if (typeof message !== "string") throw new GameError("Malformed message.");
      let data: unknown;
      try {
        data = JSON.parse(message);
      } catch {
        throw new GameError("Malformed message.");
      }
      const { game, added } = apply(this.game, playerId, parseAction(data), Math.random);
      const writes: Record<string, unknown> = { meta: toMeta(game) };
      if (added) {
        writes[entryKey(added.stack, added.index)] = game.stacks[added.stack][added.index];
      }
      await this.ctx.storage.put(writes);
      this.game = game;
      this.broadcast();
    } catch (e) {
      if (!(e instanceof GameError)) throw e;
      send(ws, { type: "error", message: e.message });
    }
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string): Promise<void> {
    try {
      ws.close(code, reason);
    } catch {
      // Already closed.
    }
  }

  private broadcast(): void {
    for (const ws of this.ctx.getWebSockets()) {
      send(ws, { type: "view", view: viewFor(this.game, this.ctx.getTags(ws)[0]) });
    }
  }

  private async load(): Promise<Game | null> {
    const meta = await this.ctx.storage.get<Meta>("meta");
    if (!meta) return null;
    const { stackCount, ...rest } = meta;
    const stacks: Entry[][] = Array.from({ length: stackCount }, () => []);
    const entries = await this.ctx.storage.list<Entry>({ prefix: "entry:" });
    for (const [key, entry] of entries) {
      const [, stack, index] = key.split(":").map(Number);
      stacks[stack][index] = entry;
    }
    return { ...rest, stacks };
  }
}

function toMeta({ stacks, ...rest }: Game): Meta {
  return { ...rest, stackCount: stacks.length };
}

function entryKey(stack: number, index: number): string {
  return `entry:${stack}:${index}`;
}

export function isPlayerId(id: unknown): id is string {
  return typeof id === "string" && /^[A-Za-z0-9-]{16,64}$/.test(id);
}

function send(ws: WebSocket, message: ServerMessage): void {
  try {
    ws.send(JSON.stringify(message));
  } catch {
    // The socket is closing; the player will get a fresh view when they reconnect.
  }
}
