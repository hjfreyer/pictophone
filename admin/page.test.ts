import { describe, expect, it } from "vitest";
import { renderGames } from "./page";

describe("renderGames", () => {
  it("links to each game's view on the game site, in the order given", () => {
    const html = renderGames(
      [
        { id: "newer_game_id_aaaaaaaaa", createdAt: Date.UTC(2026, 11, 20, 9, 30) },
        { id: "older_game_id_bbbbbbbbb", createdAt: Date.UTC(2026, 11, 19, 18, 5) },
      ],
      "https://pictophone.app",
      "admin@example.com",
    );
    expect(html).toContain('href="https://pictophone.app/g/newer_game_id_aaaaaaaaa/view"');
    expect(html).toContain("2026-12-20 09:30 UTC");
    expect(html.indexOf("newer_game_id")).toBeLessThan(html.indexOf("older_game_id"));
    expect(html).toContain("2 games");
  });

  it("escapes what it shows", () => {
    const html = renderGames([], "https://pictophone.app", "<b>@example.com");
    expect(html).toContain("&#60;b&#62;@example.com");
    expect(html).toContain("No games yet.");
  });
});
