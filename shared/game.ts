// The rules of the game, as pure functions over plain data. The server runs
// these authoritatively; nothing here touches the network or storage.

/** Two is enough to try the game out; three or more is more fun. */
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 16;
export const MAX_NAME_LENGTH = 24;
export const MAX_CAPTION_LENGTH = 140;
/**
 * Drawings use integer coordinates on a portrait canvas this many units wide
 * and tall: 3:4, which fits a phone held upright.
 */
export const CANVAS_WIDTH = 750;
export const CANVAS_HEIGHT = 1000;
export const MAX_DRAWING_POINTS = 8000;

export type Phase = "lobby" | "play" | "review" | "show" | "done";

export type Stroke = {
  color: string;
  /** Flat list of x, y pairs, x in 0..CANVAS_WIDTH and y in 0..CANVAS_HEIGHT. */
  points: number[];
};

export type Entry =
  | { kind: "caption"; author: number; text: string }
  | { kind: "drawing"; author: number; strokes: Stroke[] };

export type Player = {
  /** Secret: whoever presents this ID acts as this player. Never sent to other players. */
  id: string;
  name: string;
  /** The two pen colours this player draws with. */
  colors: [string, string];
};

export type Game = {
  /** Player ID of the game's creator, who alone can start it. */
  adminId: string;
  /** The short code that finds this game while it gathers players, or null once it's freed. */
  code: string | null;
  phase: Phase;
  /** In joining order; from the start, in seating order: the host first, then the rest shuffled. */
  players: Player[];
  /** stacks[i] was started by players[i]. Entries alternate caption, drawing, caption... */
  stacks: Entry[][];
  /** During play: the round being played, from 0. */
  round: number;
  /** During show and tell: the stack being shown, and its last revealed entry. */
  reveal: { stack: number; entry: number };
  /** Once over: the game the host set up for another round, if any. */
  nextGameId: string | null;
};

export type Action =
  | { type: "join"; name: string }
  | { type: "start" }
  | { type: "caption"; text: string }
  | { type: "drawing"; strokes: Stroke[] }
  /** The admin ends the review and starts show and tell. */
  | { type: "present" }
  | { type: "next" };

/** A rejected action. The message is shown to the player who sent it. */
export class GameError extends Error {}

export function newGame(
  adminId: string,
  code: string | null = null,
  players: Player[] = [],
): Game {
  return {
    adminId,
    code,
    phase: "lobby",
    players,
    stacks: [],
    round: 0,
    reveal: { stack: 0, entry: 0 },
    nextGameId: null,
  };
}

export function seatOf(game: Game, playerId: string): number {
  return game.players.findIndex((p) => p.id === playerId);
}

/** The stack in front of a seat in a round: stacks move one seat along per round. */
export function stackFor(players: number, seat: number, round: number): number {
  return (((seat - round) % players) + players) % players;
}

export function kindForRound(round: number): Entry["kind"] {
  return round % 2 === 0 ? "caption" : "drawing";
}

/** A pair of complementary colours, both dark enough to read on white. */
export function randomPalette(random: () => number): [string, string] {
  const hue = Math.floor(random() * 360);
  return [hslToHex(hue, 0.75, 0.42), hslToHex(hue + 180, 0.75, 0.42)];
}

export type ApplyResult = {
  game: Game;
  /** Set when the action added an entry, so the caller can store just that. */
  added?: { stack: number; index: number };
};

/**
 * Apply one player's action. Returns the new game without modifying the old
 * one, or throws GameError if the action isn't allowed.
 */
export function apply(
  game: Game,
  playerId: string,
  action: Action,
  random: () => number,
): ApplyResult {
  const seat = seatOf(game, playerId);
  switch (action.type) {
    case "join":
      return { game: join(game, playerId, seat, action.name, random) };
    case "start":
      return { game: start(game, playerId, seat, random) };
    case "caption":
      return submit(game, seat, {
        kind: "caption",
        author: seat,
        text: checkCaption(action.text),
      });
    case "drawing":
      return submit(game, seat, {
        kind: "drawing",
        author: seat,
        strokes: checkStrokes(action.strokes, seat >= 0 ? game.players[seat].colors : null),
      });
    case "present":
      return { game: present(game, playerId) };
    case "next":
      return { game: next(game, seat) };
  }
}

function join(
  game: Game,
  playerId: string,
  seat: number,
  rawName: string,
  random: () => number,
): Game {
  if (game.phase !== "lobby") throw new GameError("The game has already started.");
  if (seat >= 0) throw new GameError("You've already joined.");
  if (game.players.length >= MAX_PLAYERS) throw new GameError("The game is full.");
  const name = rawName.trim().replace(/\s+/g, " ");
  if (name.length === 0) throw new GameError("Pick a name.");
  if (name.length > MAX_NAME_LENGTH) {
    throw new GameError(`Names can be at most ${MAX_NAME_LENGTH} characters.`);
  }
  if (game.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
    throw new GameError("Someone already has that name.");
  }
  const player = { id: playerId, name, colors: randomPalette(random) };
  return { ...game, players: [...game.players, player] };
}

function start(game: Game, playerId: string, seat: number, random: () => number): Game {
  if (game.phase !== "lobby") throw new GameError("The game has already started.");
  if (playerId !== game.adminId) throw new GameError("Only the game's creator can start it.");
  if (seat < 0) throw new GameError("Join the game before starting it.");
  if (game.players.length < MIN_PLAYERS) {
    throw new GameError(`You need at least ${MIN_PLAYERS} players.`);
  }
  // The host sits first and everyone else in a random order, so who passes
  // to whom changes from one round to the next.
  const others = shuffle(
    game.players.filter((_, i) => i !== seat),
    random,
  );
  const players = [game.players[seat], ...others];
  // Nobody else can join now, so the short code is freed for another game.
  return { ...game, players, phase: "play", code: null, round: 0, stacks: players.map(() => []) };
}

/** A copy of items in a uniformly random order (Fisher–Yates). */
function shuffle<T>(items: T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function submit(game: Game, seat: number, entry: Entry): ApplyResult {
  if (game.phase !== "play") throw new GameError("The game isn't in progress.");
  if (seat < 0) throw new GameError("You aren't in this game.");
  if (entry.kind !== kindForRound(game.round)) {
    throw new GameError(`This round needs a ${kindForRound(game.round)}.`);
  }
  const n = game.players.length;
  const stack = stackFor(n, seat, game.round);
  if (game.stacks[stack].length > game.round) {
    throw new GameError("You've already submitted this round.");
  }
  const stacks = game.stacks.map((s, i) => (i === stack ? [...s, entry] : s));
  const added = { stack, index: game.round };
  const roundDone = stacks.every((s) => s.length > game.round);
  if (!roundDone) return { game: { ...game, stacks }, added };
  if (game.round + 1 < n) return { game: { ...game, stacks, round: game.round + 1 }, added };
  return {
    game: { ...game, stacks, phase: "review" },
    added,
  };
}

function present(game: Game, playerId: string): Game {
  if (game.phase !== "review") throw new GameError("It isn't time for show and tell.");
  if (playerId !== game.adminId) throw new GameError("Only the host can start show and tell.");
  return { ...game, phase: "show", reveal: { stack: 0, entry: 0 } };
}

function next(game: Game, seat: number): Game {
  if (game.phase !== "show") throw new GameError("It isn't time for show and tell.");
  const { stack, entry } = game.reveal;
  if (seat !== stack) {
    throw new GameError(`${game.players[stack].name} controls this stack.`);
  }
  if (entry + 1 < game.stacks[stack].length) {
    return { ...game, reveal: { stack, entry: entry + 1 } };
  }
  if (stack + 1 < game.stacks.length) {
    return { ...game, reveal: { stack: stack + 1, entry: 0 } };
  }
  return { ...game, phase: "done" };
}

/**
 * Record that the game `nextGameId` follows this one, for another round.
 * Only the host can make one, once the game is over, and only one. Returns
 * the updated game and the host to seat in the new one, under the same name
 * with new pens.
 */
export function followUp(
  game: Game,
  playerId: string,
  nextGameId: string,
  random: () => number,
): { game: Game; host: Player } {
  if (game.phase !== "done") throw new GameError("The game isn't over yet.");
  if (playerId !== game.adminId) throw new GameError("Only the host can start another round.");
  if (game.nextGameId) throw new GameError("Another round has already been set up.");
  const host = game.players[seatOf(game, playerId)];
  return { game: { ...game, nextGameId }, host: { ...host, colors: randomPalette(random) } };
}

function checkCaption(raw: string): string {
  const text = raw.trim().replace(/\s+/g, " ");
  if (text.length === 0) throw new GameError("Write something first.");
  if (text.length > MAX_CAPTION_LENGTH) {
    throw new GameError(`Captions can be at most ${MAX_CAPTION_LENGTH} characters.`);
  }
  return text;
}

function checkStrokes(strokes: Stroke[], colors: [string, string] | null): Stroke[] {
  if (strokes.length === 0) throw new GameError("Draw something first.");
  let points = 0;
  for (const stroke of strokes) {
    if (colors && !colors.includes(stroke.color)) throw new GameError("That isn't one of your pens.");
    if (stroke.points.length < 2 || stroke.points.length % 2 !== 0) {
      throw new GameError("Malformed stroke.");
    }
    stroke.points.forEach((v, i) => {
      const max = i % 2 === 0 ? CANVAS_WIDTH : CANVAS_HEIGHT;
      if (!Number.isInteger(v) || v < 0 || v > max) throw new GameError("Malformed stroke.");
    });
    points += stroke.points.length / 2;
  }
  if (points > MAX_DRAWING_POINTS) throw new GameError("That drawing is too detailed.");
  return strokes;
}

/** Check the shape of an action that arrived over the network. */
export function parseAction(data: unknown): Action {
  const bad = () => new GameError("Malformed message.");
  if (typeof data !== "object" || data === null) throw bad();
  const a = data as Record<string, unknown>;
  switch (a.type) {
    case "join":
      if (typeof a.name !== "string") throw bad();
      return { type: "join", name: a.name };
    case "caption":
      if (typeof a.text !== "string") throw bad();
      return { type: "caption", text: a.text };
    case "drawing": {
      if (!Array.isArray(a.strokes)) throw bad();
      const strokes = a.strokes.map((s: unknown): Stroke => {
        if (typeof s !== "object" || s === null) throw bad();
        const { color, points } = s as Record<string, unknown>;
        if (typeof color !== "string" || !Array.isArray(points)) throw bad();
        if (!points.every((p) => typeof p === "number")) throw bad();
        return { color, points: points as number[] };
      });
      return { type: "drawing", strokes };
    }
    case "start":
    case "present":
    case "next":
      return { type: a.type };
    default:
      throw bad();
  }
}

function hslToHex(hue: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    const v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(v * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}
