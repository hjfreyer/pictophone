# Pictophone

A party game for a group of friends, each on their own phone or laptop.
Everyone writes a phrase, the next person draws it, the next person captions
that drawing without seeing the original phrase, and so on. At the end the
group looks through how each phrase mutated along the way.

This document is the overall design of the first version (the MVP), which is
built. Things deliberately left for afterwards are listed under
[Later](#later). To run it, see [Development](#development).

## Phases

A game moves through four phases, always forwards.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> OuterLobby
    OuterLobby --> InnerLobby: create game
    InnerLobby --> Gameplay: start
    Gameplay --> ShowAndTell: last round submitted
    ShowAndTell --> [*]
```

### 1. Outer lobby

The landing page at `/`. It is the only screen that isn't tied to a game, and
it has one button: **Create a game**. That makes a new game and takes the
player to its inner lobby.

Each game has a long, random ID that can't practically be guessed, and lives
at `/g/GAME_ID`. Players invite each other by sharing that link; knowing the
link is what lets someone in.

### 2. Inner lobby

The waiting room for one game, at `/g/GAME_ID`.

- A new arrival picks a name. Names are unique within a game.
- Everyone sees the list of players who have joined, updating live.
- The player who created the game is its **admin**. Only the admin can press
  **Start**, and only once there are at least three players. Starting fixes
  the player list and the seating order for the rest of the game.

Someone who opens the link after the game has started can't join. They are
told the game is in progress.

### 3. Gameplay

Each player starts a **stack**: an ordered pile of entries that alternate
between captions and drawings. With N players there are N stacks and N rounds.

- **Round 1:** every player writes a caption, which becomes the first entry of
  their own stack.
- **Each later round:** every stack moves one seat along. Each player sees only
  the newest entry of the stack in front of them, and adds the opposite kind:
  a drawing for a caption, a caption for a drawing.
- A round ends when every player has submitted. Until then, players who are
  done see a waiting screen showing who is still working.

By the end every player has contributed once to every stack, and no one has
seen more than one entry of any stack but their own. With an even number of
players each stack ends on a drawing, which is fine.

A round waits for everyone. If a player leaves mid-game, the game is stuck
until they come back.

#### Drawing

- Each player is given two pen colours for the whole game, taken from a
  randomly chosen complementary palette.
- There is no eraser and no undo.
- A drawing is stored as its list of strokes, not as an image, so it stays
  small and sharp at any size.

### 4. Show and tell

The group reviews the stacks together. Every screen shows the same thing.

- Stacks are presented one at a time, and each stack is revealed one entry at
  a time, with the name of whoever made each entry.
- The player who started a stack controls the reveal for it: next entry, then
  on to the next stack.
- After the last stack the game is over and stays on a final screen.

## Architecture

The game is a single-page app talking to Cloudflare Workers.

| Part | Role |
|---|---|
| SPA (TypeScript) | Renders whatever view the server last sent; sends player actions |
| Worker | Serves the SPA, creates games, routes `/g/GAME_ID` connections to the right game |
| Durable Object, one per game | Holds the game's state and every player's WebSocket; the only thing that changes the state |

Because one Durable Object owns each game and handles one message at a time,
actions are applied in a definite order with no locking.

### Updates

Each client keeps one WebSocket open to its game.

- **Client → server:** small actions, such as `join(name)`, `start`,
  `submit(entry)` and `reveal_next`.
- **Server → client:** after every change, the game sends each connected
  player a complete **view**: everything that player's screen needs, and
  nothing they aren't allowed to see. During gameplay that means only the
  entry they are responding to.

Sending whole views rather than diffs keeps the client a pure function of the
last message, and makes reconnecting the same as connecting.

### Identity

There are no accounts. On first joining a game the browser generates a random
player ID and keeps it in local storage. Reconnecting with the same ID resumes
the same seat, so a refresh or a dropped connection loses nothing. The admin
is simply the player ID that created the game.

### Storage

Game state lives in the Durable Object's built-in storage: players, seating
order, admin, phase, round, stacks and the show-and-tell position. Each entry
is stored under its own key, since drawings can be large, and everything else
under one `meta` key. Games are kept forever for now.

## Development

| Path | What's there |
|---|---|
| `shared/game.ts` | The rules, as pure functions: `apply(game, player, action)` returns the next state or throws |
| `shared/view.ts` | `viewFor(game, player)`: what each player's screen shows |
| `worker/` | The Worker (routing, game creation) and `GameRoom`, the Durable Object for one game |
| `client/` | The React SPA |

The client is bundled with esbuild into `build/public`, which Cloudflare
serves as static assets; any path that isn't a file gets `index.html`, and
the SPA routes from there. Requests under `/api/` always go to the Worker.
Wrangler runs that build before `dev` and `deploy`.

Pushes to `main` deploy automatically through Cloudflare Workers Builds.
Other branches deploy as Previews at
`https://<branch>-pictophone.<subdomain>.workers.dev`, each with its own
Durable Objects, so playing a preview never touches production games.
Deploying from a Claude Code cloud session doesn't work: its proxy replaces
the credentials Wrangler uses to upload static assets.

```sh
npm install
npm run dev        # http://localhost:8787, with local Durable Object storage
npm test           # unit tests for the game rules
npm run typecheck
npm run deploy     # needs Cloudflare credentials; main deploys automatically
```


## Later

Left out of the MVP on purpose:

- **Short game codes:** a code that is easy to read aloud, entered on the
  outer lobby. A code is a temporary alias for a game ID, not the ID itself:
  it works while the game is gathering players and is then reclaimed for
  reuse.
- **Archive:** a fifth phase after show and tell, where a finished game can
  be browsed freely by anyone with the link.
- **Absent players:** letting the group skip someone who has left, or a round
  timer.
- **Play again:** a rematch with the same group.
- **Retention:** deleting old games.
