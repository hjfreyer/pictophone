# Pictophone

A party game for a group of friends, each on their own phone or laptop.
Everyone writes a phrase, the next person draws it, the next person captions
that drawing without seeing the original phrase, and so on. At the end the
group looks through how each phrase mutated along the way.

This document is the overall design of the first version (the MVP), which is
built. Things deliberately left for afterwards are listed under
[Later](#later). To run it, see [Development](#development).

## Phases

A game moves through five phases, always forwards.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> OuterLobby
    OuterLobby --> InnerLobby: create game
    InnerLobby --> Gameplay: start
    Gameplay --> Review: last round submitted
    Review --> ShowAndTell: host presents
    ShowAndTell --> [*]
```

### 1. Outer lobby

The landing page at `/`. It is the only screen that isn't tied to a game. It
has a box for entering a game's short code, and a **Create a game** button,
which makes a new game and takes the player to its inner lobby.

Each game has a long, random ID that can't practically be guessed, and lives
at `/g/GAME_ID`. Knowing that link is what lets someone in.

Each game also gets a **short code**, four letters that are easy to read
aloud across a room, such as `KDRW`. Entering it on the outer lobby goes to
the game's link. A code is a temporary alias for the game ID, not the ID
itself: it works only while the game is gathering players, and is freed for
another game when the game starts or after 12 hours, whichever is first.
Codes use only consonants (and no Q), so none spells a word, and ignore case
and spaces when typed. That gives about 130,000 codes, plenty for the games
gathering players at any one time.

### 2. Inner lobby

The waiting room for one game, at `/g/GAME_ID`.

- The screen shows the short code in large letters, and the link to copy.
- A new arrival picks a name. Names are unique within a game.
- Everyone sees the list of players who have joined, updating live.
- The player who created the game is its **admin**. Only the admin can press
  **Start**, and only once there are at least two players. Starting fixes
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

### 4. Review

Once the last round is in, each player sees their own stack, the one that
started with their phrase, all on one screen: every entry, with the name of
whoever made it. Players can take their time with it and react privately
before the group goes through everything together.

The host has a **Start show and tell** button, which moves everyone on at
once. Everyone else sees a note that the host will start it.

### 5. Show and tell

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
| Worker | Serves the SPA, creates games, looks up short codes, routes `/g/GAME_ID` connections to the right game |
| `GameRoom` Durable Object, one per game | Holds the game's state and every player's WebSocket; the only thing that changes the state |
| `CodeSlot` Durable Object, one per short code | Records which game, if any, holds the code |
| `GameIndex` Durable Object, just one | Records every game as it is made, for the admin page |

Because one Durable Object owns each game and handles one message at a time,
actions are applied in a definite order with no locking.

### Short codes

Creating a game picks a random code and asks that code's `CodeSlot` to claim
it, retrying with another code if it is taken. Each code has its own object,
which handles one call at a time, so two games can never hold the same code.
A claim carries an expiry, so a code is freed even if nothing releases it.
When the game starts, its `GameRoom` releases the code; when the expiry
passes first, the lobby stops showing it and the link still works.

If ten random codes in a row are taken, the game is made without a code and
shared by link only.

### Updates

Each client keeps one WebSocket open to its game.

- **Client → server:** small actions, such as `join(name)`, `start`,
  `submit(entry)`, `present` and `reveal_next`.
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
| `shared/code.ts` | Making and checking short codes |
| `worker/` | The Worker (routing, game creation, code lookup), `GameRoom`, the Durable Object for one game, and `CodeSlot`, the one for a short code |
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

### Admin

`/admin` lists every game, newest first, linking to each. Durable Objects
can't be enumerated, so `GameIndex` records each game when it is made; games
made before it existed aren't listed.

The page and its API, `/api/admin/*`, sit behind
[Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/applications/configure-apps/self-hosted-public-app/),
which makes visitors sign in before a request reaches the Worker. The Worker
also checks the token Access attaches (the `Cf-Access-Jwt-Assertion`
header), so the API stays closed if the Access policy is ever removed. With
the vars below unset, `/api/admin/*` always answers 403.

It is set up for the `restless-leaf-8691` team. To set it up again:

1. In the Cloudflare dashboard, open **Zero Trust** and enable it with a team
   name and the Free plan. The team domain is then
   `<team>.cloudflareaccess.com`.
2. Under **Access → Applications**, add a **Self-hosted** application with
   two destinations: `pictophone.app/admin` and `pictophone.app/api/admin`.
   To use the admin page on Previews too, add the same paths on
   `*-pictophone.yt-cf1.workers.dev`. On any hostname Access doesn't cover,
   `/api/admin` answers 403, because the Worker finds no Access token.
3. Give it an **Allow** policy for the emails of the admins.
4. Copy the application's **Audience (AUD) tag** from its settings, and put it
   and the team domain in `ACCESS_AUD` and `ACCESS_TEAM_DOMAIN` in
   `wrangler.jsonc`, in both `vars` blocks. Neither is secret.

```sh
npm install
npm run dev        # http://localhost:8787, with local Durable Object storage
npm test           # unit tests for the game rules
npm run typecheck
npm run deploy     # needs Cloudflare credentials; main deploys automatically
```


## Later

Left out of the MVP on purpose:

- **Archive:** a phase after show and tell, where a finished game can
  be browsed freely by anyone with the link.
- **Absent players:** letting the group skip someone who has left, or a round
  timer.
- **Play again:** a rematch with the same group.
- **Retention:** deleting old games.
