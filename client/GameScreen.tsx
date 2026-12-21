import { useEffect, useRef, useState } from "react";
import type { Action } from "../shared/game";
import type { View } from "../shared/view";
import { Drawing } from "./Drawing";
import { createGame } from "./api";
import { navigate } from "./App";
import { DrawingPad } from "./DrawingPad";
import { EntryCard, Link, Stack } from "./Stack";
import { useGame } from "./useGame";
import { useWakeLock } from "./useWakeLock";

type Send = (action: Action) => void;

export function GameScreen({ gameId }: { gameId: string }) {
  const { view, error, connected, send } = useGame(gameId);
  return (
    <>
      {!connected && view && <p className="banner">Reconnecting…</p>}
      {error && <div className="error">{error}</div>}
      {view ? <Phase view={view} send={send} gameId={gameId} /> : <p className="muted">Connecting…</p>}
    </>
  );
}

function Phase({ view, send, gameId }: { view: View; send: Send; gameId: string }) {
  switch (view.phase) {
    case "missing":
      return (
        <div className="card">
          <p>There's no game at this link.</p>
          <p>
            <a href="/">Start a new one</a>
          </p>
        </div>
      );
    case "closed":
      return (
        <div className="card">
          <p>This game has already started, so you can't join it.</p>
          <p>
            <a href="/">Start a new one</a>
          </p>
        </div>
      );
    case "lobby":
      return <Lobby view={view} send={send} />;
    case "play":
      return <Play view={view} send={send} />;
    case "review":
      return <Review view={view} send={send} />;
    case "show":
      return <Show view={view} send={send} />;
    case "done":
      return <Done view={view} gameId={gameId} />;
  }
}

/** History state on arriving at a game's lobby from the last one's "Another round?". */
type JoinState = { join: string };

function Done({ view, gameId }: { view: Extract<View, { phase: "done" }>; gameId: string }) {
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function anotherRound() {
    setCreating(true);
    setError(null);
    try {
      navigate(`/g/${await createGame(gameId)}`);
    } catch (e) {
      setError((e as Error).message);
      setCreating(false);
    }
  }

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>That's everything!</h2>
      <p className="muted">Thanks for playing.</p>
      <p>
        <Link to={`/g/${gameId}/view`}>Look back over every stack</Link>
      </p>
      <div className="actions">
        {view.nextGameId ? (
          <NextRound gameId={view.nextGameId} name={view.name} />
        ) : view.isAdmin ? (
          <button onClick={anotherRound} disabled={creating}>
            Start another round
          </button>
        ) : (
          <span className="muted">The host can start another round.</span>
        )}
      </div>
      {error && <div className="error">{error}</div>}
      <p>
        <a href="/">Or start a new game</a>
      </p>
    </div>
  );
}

/**
 * A link to join another round under the same name, while it's still in its
 * lobby. Keeps a connection to that game too, to know when it starts.
 */
function NextRound({ gameId, name }: { gameId: string; name: string }) {
  const { view } = useGame(gameId);
  if (!view || view.phase === "missing") return null;
  if (view.phase === "closed") return <span className="muted">The next round has already started.</span>;
  if (view.phase !== "lobby") return <a href={`/g/${gameId}`}>Back to the next round</a>;
  return (
    <a
      className="button"
      href={`/g/${gameId}`}
      onClick={(e) => {
        e.preventDefault();
        navigate(`/g/${gameId}`, { join: name } satisfies JoinState);
      }}
    >
      Another round?
    </a>
  );
}

function Lobby({ view, send }: { view: Extract<View, { phase: "lobby" }>; send: Send }) {
  const [name, setName] = useState("");
  const [copied, setCopied] = useState(false);
  const enough = view.players.length >= view.minPlayers;

  // Arriving from "Another round?": join with the name from the last game.
  // If someone has taken it meanwhile, the error shows and the form stays.
  useEffect(() => {
    const join = (history.state as JoinState | null)?.join;
    if (view.you !== null || typeof join !== "string") return;
    history.replaceState(null, "", location.href);
    send({ type: "join", name: join });
  }, []);

  return (
    <>
      <div className="card">
        {view.code ? (
          <>
            <p>Everyone playing can join at {location.host} with the code</p>
            <p className="code" aria-label={`Game code ${view.code.split("").join(" ")}`}>
              {view.code}
            </p>
            <p className="muted">Or send them this link:</p>
          </>
        ) : (
          <p>Send this link to everyone playing:</p>
        )}
        <div className="share">
          <input type="text" readOnly value={location.href} onFocus={(e) => e.target.select()} />
          <button
            className="secondary"
            onClick={() => {
              navigator.clipboard.writeText(location.href).then(() => setCopied(true));
            }}
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>

      {view.you === null && (
        <div className="card">
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              send({ type: "join", name });
            }}
          >
            <input
              type="text"
              placeholder="Your name"
              aria-label="Your name"
              value={name}
              maxLength={24}
              autoFocus
              onChange={(e) => setName(e.target.value)}
            />
            <button disabled={!name.trim()}>Join</button>
          </form>
        </div>
      )}

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Players</h2>
        {view.players.length === 0 ? (
          <p className="muted">Nobody yet.</p>
        ) : (
          <ul className="players">
            {view.players.map((player, i) => (
              <li key={player}>
                {player}
                {i === view.you && <span className="tag">you</span>}
                {i === view.adminSeat && <span className="tag">host</span>}
              </li>
            ))}
          </ul>
        )}
        {view.isAdmin ? (
          <div className="actions">
            <button disabled={!enough || view.you === null} onClick={() => send({ type: "start" })}>
              Start the game
            </button>
            {!enough && <span className="muted">Needs at least {view.minPlayers} players.</span>}
          </div>
        ) : (
          view.you !== null && <p className="muted">Waiting for the host to start the game.</p>
        )}
      </div>
    </>
  );
}

function Play({ view, send }: { view: Extract<View, { phase: "play" }>; send: Send }) {
  const { task } = view;
  const drawingRound = useRef<HTMLDivElement>(null);
  const drawing = task?.kind === "drawing";
  // The canvas is sized to fit the screen with the prompt above it and the
  // pens below, but not the page header too: scroll the header away.
  useEffect(() => {
    if (drawing) drawingRound.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [view.round, drawing]);
  return (
    <>
      <p className="muted">
        Round {view.round + 1} of {view.rounds}
      </p>
      {task === null ? (
        <div className="card">
          <p>Done! Waiting for {listNames(view.waitingOn)}.</p>
        </div>
      ) : task.kind === "drawing" ? (
        // No card around this one: its padding would come out of the canvas.
        <div className="drawing-round" key={view.round} ref={drawingRound}>
          <p className="muted">Draw this:</p>
          <p className="prompt">{task.prompt}</p>
          <DrawingPad colors={view.colors} onSubmit={(strokes) => send({ type: "drawing", strokes })} />
        </div>
      ) : (
        <div className="card" key={view.round}>
          {task.prompt === null ? (
            <p>Write a phrase for someone else to draw.</p>
          ) : (
            <>
              <p>What is this?</p>
              <Drawing strokes={task.prompt} />
            </>
          )}
          <CaptionForm onSubmit={(text) => send({ type: "caption", text })} />
        </div>
      )}
    </>
  );
}

function CaptionForm({ onSubmit }: { onSubmit: (text: string) => void }) {
  const [text, setText] = useState("");
  const [submitted, setSubmitted] = useState(false);
  return (
    <form
      className="row"
      style={{ marginTop: 12 }}
      onSubmit={(e) => {
        e.preventDefault();
        setSubmitted(true);
        onSubmit(text);
      }}
    >
      <input
        type="text"
        aria-label="Caption"
        value={text}
        maxLength={140}
        autoFocus
        onChange={(e) => {
          setText(e.target.value);
          setSubmitted(false);
        }}
      />
      <button disabled={!text.trim() || submitted}>Done</button>
    </form>
  );
}

function Review({ view, send }: { view: Extract<View, { phase: "review" }>; send: Send }) {
  // Arrive at the top: the previous screen may have been scrolled down.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);
  return (
    <>
      <Stack
        title="Your stack"
        intro="Here's what became of your phrase. Have a look before everyone sees them all together."
        entries={view.entries}
      />
      <div className="actions">
        {view.isAdmin ? (
          <button onClick={() => send({ type: "present" })}>Start show and tell</button>
        ) : (
          <span className="muted">{view.host} will start show and tell when everyone's ready.</span>
        )}
      </div>
    </>
  );
}

function Show({ view, send }: { view: Extract<View, { phase: "show" }>; send: Send }) {
  const last = view.stack + 1 === view.stacks;
  const newest = useRef<HTMLDivElement>(null);
  // Everyone watches along while each stack is shown, often without touching
  // their phone for a while: don't let the screen sleep.
  useWakeLock();
  // Every player's screen follows the reveal: bring each newly revealed entry
  // (and the button below it) into view, and start each new stack at the top.
  useEffect(() => {
    if (view.entries.length <= 1) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      newest.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [view.stack, view.entries.length]);
  return (
    <>
      <p className="muted">
        Stack {view.stack + 1} of {view.stacks}
      </p>
      <h2>{view.owner}'s stack</h2>
      {view.entries.map((entry, i) => (
        <EntryCard
          key={i}
          entry={entry}
          first={i === 0}
          cardRef={i === view.entries.length - 1 ? newest : undefined}
        />
      ))}
      <div className="actions">
        {view.canAdvance ? (
          <button onClick={() => send({ type: "next" })}>{nextLabel(view, last)}</button>
        ) : (
          <span className="muted">{view.owner} is showing their stack.</span>
        )}
      </div>
    </>
  );
}

function nextLabel(view: Extract<View, { phase: "show" }>, last: boolean): string {
  // There is one entry per player, so a stack is fully revealed at view.stacks entries.
  if (view.entries.length < view.stacks) return "Reveal next";
  return last ? "Finish" : "Next stack";
}

function listNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
