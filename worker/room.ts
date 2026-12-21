import { DurableObject } from "cloudflare:workers";
import { type Entry, type Game, GameError, type Player, apply, followUp, newGame, parseAction } from "../shared/game";
import { type Archive, type ServerMessage, archiveFor, viewFor } from "../shared/view";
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
  /** This game's ID, which names the object. Kept for freeing the short code. */
  private gameId: string | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.game = await this.load();
      this.gameId = (await ctx.storage.get<string>("id")) ?? null;
    });
  }

  /**
   * Called once by the Worker right after it picks a fresh game ID, with the
   * short code it claimed for the game and when that claim runs out. Another
   * round starts with its host already seated.
   */
  async create(
    gameId: string,
    adminId: string,
    code: string | null,
    codeExpiresAt: number,
    players: Player[] = [],
  ): Promise<void> {
    if (this.game) throw new Error("Game already exists");
    this.game = newGame(adminId, code, players);
    this.gameId = gameId;
    await this.ctx.storage.put({ meta: toMeta(this.game), id: gameId });
    if (code) await this.ctx.storage.setAlarm(codeExpiresAt);
    // The game that this one follows may already have pointed players here.
    this.broadcast();
  }

  /**
   * Make `nextGameId` this game's follow-up, if `playerId` may. Returns the
   * host to seat in it, or the reason it isn't allowed. Checked and recorded
   * in one step, so two requests can't both make one.
   */
  async claimFollowUp(
    nextGameId: string,
    playerId: string,
  ): Promise<{ host: Player } | { error: string }> {
    if (!this.game) return { error: "There's no game at this link." };
    let result;
    try {
      result = followUp(this.game, playerId, nextGameId, Math.random);
    } catch (e) {
      if (e instanceof GameError) return { error: e.message };
      throw e;
    }
    this.game = result.game;
    await this.ctx.storage.put("meta", toMeta(this.game));
    this.broadcast();
    return { host: result.host };
  }

  /** Making the follow-up failed: let the host try again. */
  async releaseFollowUp(nextGameId: string): Promise<void> {
    if (this.game?.nextGameId !== nextGameId) return;
    this.game = { ...this.game, nextGameId: null };
    await this.ctx.storage.put("meta", toMeta(this.game));
    this.broadcast();
  }

  /** Every stack, for anyone, once the game is over. */
  async archive(): Promise<Archive> {
    return archiveFor(this.game);
  }

  /** The short code's claim has run out: stop showing it. */
  async alarm(): Promise<void> {
    if (!this.game?.code) return;
    this.game = { ...this.game, code: null };
    await this.ctx.storage.put("meta", toMeta(this.game));
    this.broadcast();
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
      const freedCode = this.game.code && !game.code ? this.game.code : null;
      this.game = game;
      this.broadcast();
      if (freedCode) await this.releaseCode(freedCode);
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

  /** Hand the short code back so another game can use it. */
  private async releaseCode(code: string): Promise<void> {
    await this.ctx.storage.deleteAlarm();
    if (!this.gameId) return;
    try {
      await this.env.CODES.get(this.env.CODES.idFromName(code)).release(this.gameId);
    } catch {
      // The claim runs out on its own, so the code is freed eventually anyway.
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
    // Games from before short codes have no code, and older ones no next round.
    return { ...rest, code: rest.code ?? null, nextGameId: rest.nextGameId ?? null, stacks };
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
