import { describe, expect, it } from "vitest";
import { CODE_ALPHABET, isCode, normalizeCode, randomCode } from "./code";
import { type Game, apply, newGame } from "./game";
import { viewFor } from "./view";

describe("codes", () => {
  it("are four letters from the alphabet", () => {
    let seed = 0;
    const random = () => (seed = (seed + 0.137) % 1);
    for (let i = 0; i < 50; i++) {
      const code = randomCode(random);
      expect(isCode(code)).toBe(true);
    }
    expect(randomCode(() => 0)).toBe(CODE_ALPHABET[0].repeat(4));
    expect(randomCode(() => 0.9999)).toBe(CODE_ALPHABET.at(-1)!.repeat(4));
  });

  it("ignore case, spaces and dashes when typed", () => {
    expect(normalizeCode(" bc-df ")).toBe("BCDF");
    expect(normalizeCode("b c d f")).toBe("BCDF");
  });

  it("reject anything else", () => {
    for (const bad of ["", "BCD", "BCDFG", "ABCD", "BCD1", "QBCD", "bcdf"]) {
      expect(isCode(bad)).toBe(false);
    }
  });

  it("show in the lobby and are freed when the game starts", () => {
    const random = () => 0.5;
    let game: Game = newGame("a", "BCDF");
    game = apply(game, "a", { type: "join", name: "A" }, random).game;
    game = apply(game, "b", { type: "join", name: "B" }, random).game;
    expect(viewFor(game, "c")).toMatchObject({ phase: "lobby", code: "BCDF" });
    game = apply(game, "a", { type: "start" }, random).game;
    expect(game.code).toBeNull();
  });
});
