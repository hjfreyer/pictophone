import { DurableObject } from "cloudflare:workers";
// Bundled into the Worker as a string by Wrangler's default text-module rule.
import page from "./index.html";

interface Env {
  COUNTER: DurableObjectNamespace<Counter>;
}

/**
 * One instance of this class exists per counter name. It owns the count and
 * every WebSocket watching it, so all updates are applied in order and pushed
 * to everyone connected.
 */
export class Counter extends DurableObject<Env> {
  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected a WebSocket upgrade", { status: 426 });
    }
    const { 0: client, 1: server } = new WebSocketPair();
    // Hibernatable accept: the object can be evicted from memory between
    // messages without dropping the connections.
    this.ctx.acceptWebSocket(server);
    await this.broadcast();
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(_ws: WebSocket, message: string | ArrayBuffer) {
    if (message !== "increment") return;
    const count = ((await this.ctx.storage.get<number>("count")) ?? 0) + 1;
    await this.ctx.storage.put("count", count);
    await this.broadcast();
  }

  async webSocketClose(ws: WebSocket) {
    await this.broadcast(ws);
  }

  async webSocketError(ws: WebSocket) {
    await this.broadcast(ws);
  }

  /** Send the current state to every open socket, optionally skipping one that is going away. */
  private async broadcast(leaving?: WebSocket) {
    const sockets = this.ctx.getWebSockets().filter((ws) => ws !== leaving);
    const count = (await this.ctx.storage.get<number>("count")) ?? 0;
    const update = JSON.stringify({ count, viewers: sockets.length });
    for (const ws of sockets) {
      try {
        ws.send(update);
      } catch {
        // Socket already closed; its close handler will rebroadcast.
      }
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/ws") {
      const name = url.searchParams.get("room") ?? "global";
      return env.COUNTER.get(env.COUNTER.idFromName(name)).fetch(request);
    }
    if (url.pathname === "/") {
      return new Response(page, { headers: { "Content-Type": "text/html; charset=utf-8" } });
    }
    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
