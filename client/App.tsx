import { useEffect, useState } from "react";
import { ArchiveScreen } from "./Archive";
import { DebugCaption } from "./DebugCaption";
import { DebugDraw } from "./DebugDraw";
import { DebugDrawing } from "./DebugDrawing";
import { DebugIndex } from "./DebugIndex";
import { Footer } from "./Footer";
import { GameScreen } from "./GameScreen";
import { Home } from "./Home";
import { Logo } from "./Logo";

/** Go to a path within the app. `state` is kept in the history entry, as history.state. */
export function navigate(path: string, state: unknown = null): void {
  history.pushState(state, "", path);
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
  // A finished game's archive, and /stack/N for one stack of it.
  const archive = path.match(/^\/g\/([A-Za-z0-9_-]+)\/view(?:\/stack\/([1-9][0-9]*))?$/);
  // These two are rounds of play, which take over the whole screen.
  if (path === "/debug/draw") return <DebugDraw />;
  if (path === "/debug/caption") return <DebugCaption />;
  return (
    <main>
      <h1>
        <a href="/">
          <Logo />
        </a>
      </h1>
      {game ? (
        <GameScreen key={game[1]} gameId={game[1]} />
      ) : archive ? (
        <ArchiveScreen
          key={archive[1]}
          gameId={archive[1]}
          stack={archive[2] === undefined ? null : Number(archive[2]) - 1}
        />
      ) : path === "/debug" ? (
        <DebugIndex />
      ) : path === "/debug/drawing" ? (
        <DebugDrawing />
      ) : (
        <Home />
      )}
      {/* A game adds its own, depending on its phase. */}
      {!game && <Footer />}
    </main>
  );
}
