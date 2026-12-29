import { describe, expect, it } from "vitest";
import {
  type Action,
  type Game,
  GameError,
  type Stroke,
  apply,
  followUp,
  kindForRound,
  newGame,
  parseAction,
  stackFor,
} from "./game";
import { hueOf } from "./palette";
import { archiveFor, viewFor } from "./view";

/** Deterministic, but different on every call, so players get different palettes. */
let seed = 0;
const random = () => (seed = (seed + 0.37) % 1);

function act(game: Game, playerId: string, action: Action): Game {
  return apply(game, playerId, action, random).game;
}

/** A started game with the given player IDs; the first is the admin. Names are upper-cased IDs. */
function started(...ids: string[]): Game {
  let game = newGame(ids[0]);
  for (const id of ids) game = act(game, id, { type: "join", name: id.toUpperCase() });
  return act(game, ids[0], { type: "start" });
}

function strokesFor(game: Game, playerId: string): Stroke[] {
  const color = game.players.find((p) => p.id === playerId)!.colors[0];
  return [{ color, points: [0, 0, 500, 500] }];
}

/** Everyone submits for the current round. */
function playRound(game: Game): Game {
  const kind = kindForRound(game.round);
  for (const p of game.players) {
    game =
      kind === "caption"
        ? act(game, p.id, { type: "caption", text: `${p.name} round ${game.round}` })
        : act(game, p.id, { type: "drawing", strokes: strokesFor(game, p.id) });
  }
  return game;
}

describe("lobby", () => {
  it("lets players join with unique names", () => {
    let game = newGame("alice");
    game = act(game, "alice", { type: "join", name: "  Alice  " });
    game = act(game, "bob", { type: "join", name: "Bob" });
    expect(game.players.map((p) => p.name)).toEqual(["Alice", "Bob"]);
    expect(() => act(game, "carol", { type: "join", name: "alice" })).toThrow(GameError);
    expect(() => act(game, "bob", { type: "join", name: "Robert" })).toThrow(GameError);
    expect(() => act(game, "carol", { type: "join", name: "   " })).toThrow(GameError);
  });

  it("gives each player two different pen colours", () => {
    const game = act(newGame("a"), "a", { type: "join", name: "A" });
    const colors = game.players[0].colors;
    expect(colors).toHaveLength(2);
    for (const color of colors) expect(color).toMatch(/^#[0-9a-f]{6}$/);
    expect(colors[0]).not.toEqual(colors[1]);
  });

  it("turns each new player's first pen by the golden angle from the last player's", () => {
    let game = newGame("a");
    for (const id of ["a", "b", "c", "d", "e", "f"]) game = act(game, id, { type: "join", name: id });
    const hues = game.players.map((p) => hueOf(p.colors[0]));
    for (let i = 1; i < hues.length; i++) {
      const turn = (hues[i] - hues[i - 1] + 360) % 360;
      expect(Math.abs(turn - 137.5)).toBeLessThan(3);
    }
  });

  it("only lets the admin start, with at least two players", () => {
    let game = newGame("a");
    game = act(game, "a", { type: "join", name: "A" });
    expect(() => act(game, "a", { type: "start" })).toThrow(/at least 2/);
    game = act(game, "b", { type: "join", name: "B" });
    expect(() => act(game, "b", { type: "start" })).toThrow(/creator/);
    game = act(game, "a", { type: "start" });
    expect(game.phase).toBe("play");
    expect(() => act(game, "d", { type: "join", name: "D" })).toThrow(/started/);
  });

  it("seats the host first and shuffles everyone else", () => {
    const orders = new Set<string>();
    for (let i = 0; i < 20; i++) {
      let game = newGame("c");
      for (const id of ["a", "b", "c", "d", "e"]) game = act(game, id, { type: "join", name: id });
      game = act(game, "c", { type: "start" });
      const order = game.players.map((p) => p.id).join("");
      expect(order[0]).toBe("c");
      expect([...order].sort().join("")).toBe("abcde");
      orders.add(order);
    }
    expect(orders.size).toBeGreaterThan(1);
  });

  it("plays a whole game with two players", () => {
    let game = started("a", "b");
    for (let i = 0; i < game.players.length; i++) game = playRound(game);
    expect(game.phase).toBe("review");
    expect(game.stacks.map((s) => s.map((e) => e.kind))).toEqual([
      ["caption", "drawing"],
      ["caption", "drawing"],
    ]);
  });

  it("requires the admin to have joined before starting", () => {
    let game = newGame("admin");
    for (const id of ["a", "b", "c"]) game = act(game, id, { type: "join", name: id });
    expect(() => act(game, "admin", { type: "start" })).toThrow(/Join/);
  });
});

describe("gameplay", () => {
  it("passes each stack one seat along per round", () => {
    expect([0, 1, 2].map((seat) => stackFor(3, seat, 0))).toEqual([0, 1, 2]);
    expect([0, 1, 2].map((seat) => stackFor(3, seat, 1))).toEqual([2, 0, 1]);
    expect([0, 1, 2].map((seat) => stackFor(3, seat, 2))).toEqual([1, 2, 0]);
  });

  it("plays one round per player, then moves to the review", () => {
    let game = started("a", "b", "c", "d");
    for (let round = 0; round < 4; round++) {
      expect(game.phase).toBe("play");
      expect(game.round).toBe(round);
      game = playRound(game);
    }
    expect(game.phase).toBe("review");
    // Every player contributed once to every stack.
    for (const stack of game.stacks) {
      expect(stack.map((e) => e.kind)).toEqual(["caption", "drawing", "caption", "drawing"]);
      expect(new Set(stack.map((e) => e.author)).size).toBe(4);
    }
  });

  it("starts each stack with its owner's caption", () => {
    const game = playRound(started("a", "b", "c"));
    game.stacks.forEach((stack, i) => expect(stack[0].author).toBe(i));
  });

  it("waits for everyone before moving on", () => {
    let game = started("a", "b", "c");
    game = act(game, "a", { type: "caption", text: "hi" });
    game = act(game, "b", { type: "caption", text: "hi" });
    expect(game.round).toBe(0);
    expect(() => act(game, "a", { type: "caption", text: "again" })).toThrow(/already/);
    game = act(game, "c", { type: "caption", text: "hi" });
    expect(game.round).toBe(1);
  });

  it("rejects the wrong kind of entry and pens that aren't yours", () => {
    let game = started("a", "b", "c");
    expect(() => act(game, "a", { type: "drawing", strokes: strokesFor(game, "a") })).toThrow(
      /caption/,
    );
    game = playRound(game);
    expect(() => act(game, "a", { type: "caption", text: "x" })).toThrow(/drawing/);
    expect(() => act(game, "a", { type: "drawing", strokes: strokesFor(game, "b") })).toThrow(
      /pens/,
    );
    expect(() =>
      act(game, "a", { type: "drawing", strokes: [{ color: game.players[0].colors[0], points: [0, 1001] }] }),
    ).toThrow(/Malformed/);
    expect(() =>
      act(game, "a", { type: "drawing", strokes: [{ color: game.players[0].colors[0], points: [751, 0] }] }),
    ).toThrow(/Malformed/);
    expect(() => act(game, "a", { type: "drawing", strokes: [] })).toThrow(/Draw/);
  });

  it("reports which entry was added", () => {
    let game = started("a", "b", "c");
    game = playRound(game);
    const result = apply(game, "a", { type: "drawing", strokes: strokesFor(game, "a") }, random);
    expect(result.added).toEqual({ stack: 2, index: 1 });
  });

  it("rejects entries from people outside the game", () => {
    const game = started("a", "b", "c");
    expect(() => act(game, "z", { type: "caption", text: "hi" })).toThrow(/aren't in/);
  });
});

/** A game with every round played, in the review phase. */
function finished(...ids: string[]): Game {
  let game = started(...ids);
  for (let i = 0; i < ids.length; i++) game = playRound(game);
  return game;
}

describe("review", () => {
  it("shows each player their own whole stack", () => {
    const game = finished("a", "b", "c");
    const view = viewFor(game, "b");
    expect(view).toMatchObject({ phase: "review", host: "A", isAdmin: false });
    if (view.phase !== "review") throw new Error();
    expect(view.entries.map((e) => [e.kind, e.author])).toEqual([
      ["caption", "B"],
      ["drawing", "C"],
      ["caption", "A"],
    ]);
    expect(viewFor(game, "a")).toMatchObject({ phase: "review", isAdmin: true });
  });

  it("only lets the host move everyone on to show and tell", () => {
    let game = finished("a", "b", "c");
    expect(() => act(game, "a", { type: "next" })).toThrow(/show and tell/);
    expect(() => act(game, "b", { type: "present" })).toThrow(/host/);
    game = act(game, "a", { type: "present" });
    expect(game.phase).toBe("show");
    expect(game.reveal).toEqual({ stack: 0, entry: 0 });
    expect(() => act(game, "a", { type: "present" })).toThrow(/isn't time/);
  });

  it("can't be skipped during play", () => {
    const game = started("a", "b");
    expect(() => act(game, "a", { type: "present" })).toThrow(/isn't time/);
  });
});

describe("show and tell", () => {
  it("reveals each stack one entry at a time, controlled by its owner", () => {
    let game = act(finished("a", "b", "c"), "a", { type: "present" });
    // Seats were shuffled at the start: the stacks go in seating order.
    const [first, second, third] = game.players.map((p) => p.id);
    expect(() => act(game, second, { type: "next" })).toThrow(/controls/);
    const seen: [number, number][] = [[game.reveal.stack, game.reveal.entry]];
    for (const owner of [first, first, first, second, second, second, third, third]) {
      game = act(game, owner, { type: "next" });
      seen.push([game.reveal.stack, game.reveal.entry]);
    }
    expect(seen).toEqual([
      [0, 0], [0, 1], [0, 2],
      [1, 0], [1, 1], [1, 2],
      [2, 0], [2, 1], [2, 2],
    ]);
    game = act(game, third, { type: "next" });
    expect(game.phase).toBe("done");
  });

  it("opens an archive of every stack in full once it's over", () => {
    let game = act(finished("a", "b", "c"), "a", { type: "present" });
    expect(archiveFor(game)).toEqual({ status: "unfinished" });
    // Seats were shuffled at the start: the stacks go in seating order.
    const [first, second, third] = game.players;
    for (const owner of [first, first, first, second, second, second, third, third, third]) {
      game = act(game, owner.id, { type: "next" });
    }
    const archive = archiveFor(game);
    if (archive.status !== "done") throw new Error();
    expect(archive.stacks.map((s) => s.owner)).toEqual([first.name, second.name, third.name]);
    expect(archive.stacks[1].entries.map((e) => [e.kind, e.author])).toEqual([
      ["caption", second.name],
      ["drawing", third.name],
      ["caption", first.name],
    ]);
    expect(JSON.stringify(archive)).not.toMatch(/"[abc]"/);
    expect(archiveFor(null)).toEqual({ status: "missing" });
    expect(archiveFor(started("a", "b"))).toEqual({ status: "unfinished" });
  });
});

describe("another round", () => {
  function over(...ids: string[]): Game {
    let game = act(finished(...ids), ids[0], { type: "present" });
    while (game.phase === "show") {
      game = act(game, game.players[game.reveal.stack].id, { type: "next" });
    }
    return game;
  }

  it("records the next game and seats the host under the same name, with new pens", () => {
    const game = over("a", "b");
    const { game: after, host } = followUp(game, "a", "x", random);
    expect(after.nextGameId).toBe("x");
    expect(host).toMatchObject({ id: "a", name: "A" });
    expect(host.colors).not.toEqual(game.players[0].colors);
    const next = newGame("a", null, [host]);
    expect(viewFor(next, "a")).toMatchObject({ phase: "lobby", you: 0, isAdmin: true });
  });

  it("is only for the host, once the game is over, and only once", () => {
    expect(() => followUp(finished("a", "b"), "a", "x", random)).toThrow(/isn't over/);
    const game = over("a", "b");
    expect(() => followUp(game, "b", "x", random)).toThrow(/Only the host/);
    expect(() => followUp({ ...game, nextGameId: "x" }, "a", "y", random)).toThrow(/already/);
  });

  it("tells everyone where it is, their name to join with, and what to remember", () => {
    const game = over("a", "b");
    expect(viewFor(game, "b")).toMatchObject({ phase: "done", nextGameId: null, isAdmin: false, name: "B" });
    expect(viewFor({ ...game, nextGameId: "x" }, "a")).toMatchObject({ phase: "done", nextGameId: "x", isAdmin: true, name: "A" });
    // And, for their history of games, who played and the phrase they started with.
    const view = viewFor(game, "b");
    expect(view).toMatchObject({ players: ["A", "B"] });
    const first = game.stacks[1][0];
    expect(first.kind).toBe("caption");
    expect(view).toMatchObject({ phrase: first.kind === "caption" ? first.text : null });
  });
});

describe("views", () => {
  it("shows a player only the entry they are responding to", () => {
    let game = started("a", "b", "c");
    game = playRound(game);
    game = act(game, "a", { type: "drawing", strokes: strokesFor(game, "a") });
    // Round 1: seat 1 has stack 0, whose only entry is a's caption. Who sits
    // there is up to the shuffle.
    expect(viewFor(game, game.players[1].id)).toMatchObject({
      phase: "play",
      round: 1,
      task: { kind: "drawing", prompt: "A round 0" },
      waitingOn: [game.players[1].name, game.players[2].name],
    });
    expect(viewFor(game, "a")).toMatchObject({ phase: "play", task: null });
  });

  it("never sends player IDs", () => {
    let game = started("secret-a", "secret-b", "secret-c");
    const views = [viewFor(game, "secret-a"), viewFor(newGame("secret-a"), "x")];
    for (let i = 0; i < 3; i++) game = playRound(game);
    views.push(viewFor(game, "secret-b"));
    game = act(game, "secret-a", { type: "present" });
    views.push(viewFor(game, "secret-b"));
    for (let i = 0; i < 9; i++) game = act(game, game.players[Math.floor(i / 3)].id, { type: "next" });
    views.push(viewFor(game, "secret-b"));
    for (const view of views) expect(JSON.stringify(view)).not.toMatch(/secret-/);
  });

  it("closes the game to people who didn't join before the start", () => {
    expect(viewFor(started("a", "b", "c"), "z")).toEqual({ phase: "closed" });
    expect(viewFor(null, "z")).toEqual({ phase: "missing" });
  });
});

describe("parseAction", () => {
  it("accepts well-formed actions and rejects others", () => {
    expect(parseAction({ type: "next", extra: 1 })).toEqual({ type: "next" });
    expect(parseAction({ type: "present" })).toEqual({ type: "present" });
    expect(() => parseAction({ type: "again" })).toThrow(GameError);
    expect(parseAction({ type: "caption", text: "x" })).toEqual({ type: "caption", text: "x" });
    expect(() => parseAction({ type: "caption" })).toThrow(GameError);
    expect(() => parseAction({ type: "drawing", strokes: [{ color: "#000", points: ["1"] }] })).toThrow(
      GameError,
    );
    expect(() => parseAction(null)).toThrow(GameError);
    expect(() => parseAction({ type: "nope" })).toThrow(GameError);
  });
});
