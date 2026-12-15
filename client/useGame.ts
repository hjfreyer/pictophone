import { useCallback, useEffect, useRef, useState } from "react";
import type { Action } from "../shared/game";
import type { ServerMessage, View } from "../shared/view";
import { playerId } from "./identity";

/**
 * Keeps a WebSocket open to a game, reconnecting whenever it drops. The
 * screen is a function of the latest view the server sent.
 */
export function useGame(gameId: string) {
  const [view, setView] = useState<View | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const socket = useRef<WebSocket | null>(null);

  useEffect(() => {
    let stopped = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let delay = 500;

    function connect() {
      const scheme = location.protocol === "https:" ? "wss:" : "ws:";
      const url = `${scheme}//${location.host}/api/games/${gameId}/ws?player=${playerId()}`;
      const ws = new WebSocket(url);
      socket.current = ws;
      ws.onopen = () => {
        delay = 500;
        setConnected(true);
      };
      ws.onmessage = (event) => {
        const message = JSON.parse(event.data) as ServerMessage;
        if (message.type === "view") {
          setView(message.view);
          setError(null);
        } else {
          setError(message.message);
        }
      };
      ws.onclose = () => {
        setConnected(false);
        if (stopped) return;
        retry = setTimeout(connect, delay);
        delay = Math.min(delay * 2, 8000);
      };
    }

    connect();
    return () => {
      stopped = true;
      clearTimeout(retry);
      socket.current?.close();
    };
  }, [gameId]);

  const send = useCallback((action: Action) => {
    if (socket.current?.readyState === WebSocket.OPEN) {
      setError(null);
      socket.current.send(JSON.stringify(action));
    } else {
      setError("Not connected. Reconnecting…");
    }
  }, []);

  return { view, error, connected, send };
}
