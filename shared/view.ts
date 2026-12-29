// What each player's screen shows. The server sends a player a complete View
// after every change, containing only what that player is allowed to see.

import { type Entry, type Game, type Stroke, MIN_PLAYERS, kindForRound, seatOf, stackFor } from "./game";
import type { Palette } from "./palette";

export type Task =
  /** Write a caption: the first phrase of a stack when prompt is null, else a description of the drawing. */
  | { kind: "caption"; prompt: Stroke[] | null }
  | { kind: "drawing"; prompt: string };

export type ShownEntry =
  | { kind: "caption"; author: string; text: string }
  | { kind: "drawing"; author: string; strokes: Stroke[] };

export type View =
  /** No game has this ID. */
  | { phase: "missing" }
  /** The game started without this player. */
  | { phase: "closed" }
  | {
      phase: "lobby";
      /** The short code for joining, or null if it has expired. */
      code: string | null;
      players: string[];
      /** This player's seat, or null until they join. */
      you: number | null;
      /** Seat of the game's creator, or null until they join. */
      adminSeat: number | null;
      isAdmin: boolean;
      minPlayers: number;
    }
  | {
      phase: "play";
      round: number;
      rounds: number;
      /** What to do this round, or null once submitted. */
      task: Task | null;
      /** Names of players who haven't submitted this round. */
      waitingOn: string[];
      colors: Palette;
    }
  /** Gameplay is over: each player looks over their own whole stack. */
  | {
      phase: "review";
      /** Every entry of this player's own stack. */
      entries: ShownEntry[];
      /** Name of the host, who moves everyone on to show and tell. */
      host: string;
      isAdmin: boolean;
    }
  | {
      phase: "show";
      stack: number;
      stacks: number;
      owner: string;
      /** The current stack's entries revealed so far. */
      entries: ShownEntry[];
      canAdvance: boolean;
    }
  | {
      phase: "done";
      /**
       * The game the host set up for another round, or null. It may have
       * started since: the client watches it to know whether it can be joined.
       */
      nextGameId: string | null;
      /** Whether this player is the host, who can start another round. */
      isAdmin: boolean;
      /** This player's name, to join the next game with. */
      name: string;
      /** Everyone who played, in seating order: for this player's history of games. */
      players: string[];
      /** The phrase that started this player's own stack, if it is a caption. */
      phrase: string | null;
    };

export type ServerMessage = { type: "view"; view: View } | { type: "error"; message: string };

export function viewFor(game: Game | null, playerId: string): View {
  if (!game) return { phase: "missing" };
  const seat = seatOf(game, playerId);
  const name = (i: number) => game.players[i].name;

  if (game.phase === "lobby") {
    const adminSeat = seatOf(game, game.adminId);
    return {
      phase: "lobby",
      code: game.code,
      players: game.players.map((p) => p.name),
      you: seat >= 0 ? seat : null,
      adminSeat: adminSeat >= 0 ? adminSeat : null,
      isAdmin: playerId === game.adminId,
      minPlayers: MIN_PLAYERS,
    };
  }
  if (seat < 0) return { phase: "closed" };

  if (game.phase === "play") {
    const n = game.players.length;
    const { round } = game;
    const stack = game.stacks[stackFor(n, seat, round)];
    let task: Task | null = null;
    if (stack.length <= round) {
      const prev = stack[round - 1];
      if (kindForRound(round) === "caption") {
        task = { kind: "caption", prompt: prev?.kind === "drawing" ? prev.strokes : null };
      } else if (prev?.kind === "caption") {
        task = { kind: "drawing", prompt: prev.text };
      }
    }
    const waitingOn = game.players
      .filter((_, s) => game.stacks[stackFor(n, s, round)].length <= round)
      .map((p) => p.name);
    return {
      phase: "play",
      round,
      rounds: n,
      task,
      waitingOn,
      colors: game.players[seat].colors,
    };
  }

  const shown = shownEntry(name);

  if (game.phase === "review") {
    // The admin always plays, since they must join before starting.
    return {
      phase: "review",
      entries: game.stacks[seat].map(shown),
      host: name(seatOf(game, game.adminId)),
      isAdmin: playerId === game.adminId,
    };
  }

  if (game.phase === "show") {
    const { stack, entry } = game.reveal;
    return {
      phase: "show",
      stack,
      stacks: game.stacks.length,
      owner: name(stack),
      entries: game.stacks[stack].slice(0, entry + 1).map(shown),
      canAdvance: seat === stack,
    };
  }

  const first = game.stacks[seat][0];
  return {
    phase: "done",
    nextGameId: game.nextGameId,
    isAdmin: playerId === game.adminId,
    name: name(seat),
    players: game.players.map((p) => p.name),
    phrase: first?.kind === "caption" ? first.text : null,
  };
}

export type ArchivedStack = { owner: string; entries: ShownEntry[] };

/**
 * A game's archive, open to anyone with the game's link: every stack in full,
 * but only once show and tell is over, so nobody can peek early.
 */
export type Archive =
  | { status: "missing" }
  | { status: "unfinished" }
  | { status: "done"; stacks: ArchivedStack[] };

export function archiveFor(game: Game | null): Archive {
  if (!game) return { status: "missing" };
  if (game.phase !== "done") return { status: "unfinished" };
  const name = (i: number) => game.players[i].name;
  return {
    status: "done",
    stacks: game.stacks.map((stack, i) => ({ owner: name(i), entries: stack.map(shownEntry(name)) })),
  };
}

function shownEntry(name: (seat: number) => string) {
  return (e: Entry): ShownEntry =>
    e.kind === "caption"
      ? { kind: "caption", author: name(e.author), text: e.text }
      : { kind: "drawing", author: name(e.author), strokes: e.strokes };
}
