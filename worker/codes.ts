import { DurableObject } from "cloudflare:workers";
import type { Env } from "./index";

type Claim = { gameId: string; expiresAt: number };

/**
 * One instance per short code, named by the code. It records which game, if
 * any, holds the code. Because each code has its own object, which handles
 * one call at a time, two games can never claim the same code.
 */
export class CodeSlot extends DurableObject<Env> {
  /** Take the code for a game until expiresAt. False if another game holds it. */
  async claim(gameId: string, expiresAt: number): Promise<boolean> {
    if (await this.current()) return false;
    await this.ctx.storage.put<Claim>("claim", { gameId, expiresAt });
    await this.ctx.storage.setAlarm(expiresAt);
    return true;
  }

  /** The game holding the code, or null. */
  async lookup(): Promise<string | null> {
    return (await this.current())?.gameId ?? null;
  }

  /** Free the code, if this game still holds it. */
  async release(gameId: string): Promise<void> {
    const claim = await this.current();
    if (claim?.gameId === gameId) await this.clear();
  }

  async alarm(): Promise<void> {
    if (!(await this.current())) await this.clear();
  }

  private async current(): Promise<Claim | null> {
    const claim = await this.ctx.storage.get<Claim>("claim");
    return claim && claim.expiresAt > Date.now() ? claim : null;
  }

  private async clear(): Promise<void> {
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }
}
