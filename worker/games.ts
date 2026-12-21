import { DurableObject } from "cloudflare:workers";
import type { Env } from "./index";

/** The one GameIndex instance. */
export function gameIndex(env: Env): DurableObjectStub<GameIndex> {
  return env.INDEX.get(env.INDEX.idFromName("all"));
}

export type GameListing = { id: string; createdAt: number };

/**
 * A single instance, named "all", that records every game when it is made.
 * Durable Objects can't be enumerated, so this is how games can be listed,
 * such as for an admin page. Games made before it existed aren't in it.
 */
export class GameIndex extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec(
      "CREATE TABLE IF NOT EXISTS games (id TEXT PRIMARY KEY, created_at INTEGER NOT NULL)",
    );
  }

  async add(id: string, createdAt: number): Promise<void> {
    this.ctx.storage.sql.exec("INSERT OR IGNORE INTO games VALUES (?, ?)", id, createdAt);
  }

  /** Every game, newest first. */
  async list(): Promise<GameListing[]> {
    return this.ctx.storage.sql
      .exec<{ id: string; created_at: number }>(
        "SELECT id, created_at FROM games ORDER BY created_at DESC",
      )
      .toArray()
      .map((row) => ({ id: row.id, createdAt: row.created_at }));
  }
}
