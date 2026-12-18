import { useEffect, useState } from "react";
import { AdminIndex } from "./AdminIndex";
import { DebugDraw } from "./DebugDraw";
import { DebugDrawing } from "./DebugDrawing";
import { DebugIndex } from "./DebugIndex";
import { GameScreen } from "./GameScreen";
import { Home } from "./Home";
import { Logo } from "./Logo";

export function navigate(path: string): void {
  history.pushState(null, "", path);
  dispatchEvent(new PopStateEvent("popstate"));
}

export function App() {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => {
    const onPop = () => setPath(location.pathname);
    addEventListener("popstate", onPop);
    return () => removeEventListener("popstate", onPop);
  }, []);

  const game = path.match(/^\/g\/([A-Za-z0-9_-]+)$/);
  if (path === "/debug/draw") return <DebugDraw />;
  return (
    <main>
      <h1>
        <a href="/">
          <Logo />
        </a>
      </h1>
      {game ? (
        <GameScreen key={game[1]} gameId={game[1]} />
      ) : path === "/admin" ? (
        <AdminIndex />
      ) : path === "/debug" ? (
        <DebugIndex />
      ) : path === "/debug/drawing" ? (
        <DebugDrawing />
      ) : (
        <Home />
      )}
    </main>
  );
}
