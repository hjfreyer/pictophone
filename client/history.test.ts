import { describe, expect, it } from "vitest";
import { type PastGame, withGame } from "./history";

const game = (gameId: string): PastGame => ({ gameId, finishedAt: 0, name: "A", players: ["A", "B"], phrase: null });

describe("history", () => {
  it("puts the newest game first", () => {
    expect(withGame([game("a")], game("b")).map((g) => g.gameId)).toEqual(["b", "a"]);
  });

  it("records each game once", () => {
    const games = [game("a"), game("b")];
    expect(withGame(games, { ...game("b"), finishedAt: 5 })).toBe(games);
  });

  it("keeps only the most recent games", () => {
    let games: PastGame[] = [];
    for (let i = 0; i < 250; i++) games = withGame(games, game(String(i)));
    expect(games).toHaveLength(200);
    expect(games[0].gameId).toBe("249");
  });
});
