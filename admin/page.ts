import type { GameListing } from "../worker/games";

function escape(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** The admin page: every game, newest first, linking to each one's view on the game site. */
export function renderGames(games: GameListing[], gameOrigin: string, email: string): string {
  const rows = games
    .map((game) => {
      const created = new Date(game.createdAt).toISOString().replace("T", " ").slice(0, 16);
      const url = `${gameOrigin}/g/${encodeURIComponent(game.id)}/view`;
      return `<li><a href="${escape(url)}">${created} UTC</a> <code>${escape(game.id)}</code></li>`;
    })
    .join("\n");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Pictophone admin</title>
<style>
  body { font: 16px/1.5 system-ui, sans-serif; max-width: 640px; margin: 0 auto; padding: 24px 16px; color: #1d1d1f; }
  code { color: #6b6b70; font-size: 0.85em; }
  .muted { color: #6b6b70; }
</style>
</head>
<body>
<h1>Games</h1>
<p class="muted">Signed in as ${escape(email)}. ${games.length} game${games.length === 1 ? "" : "s"}.</p>
${games.length ? `<ul>\n${rows}\n</ul>` : `<p class="muted">No games yet.</p>`}
</body>
</html>
`;
}
