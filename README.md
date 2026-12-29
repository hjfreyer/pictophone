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
  the player list and the seating order for the rest of the game: the admin
  sits first and everyone else in a random order, so a group playing again
  passes to different people.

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

- Each player is given two pen colours for the whole game. Each player's first
  pen is the previous player's turned round the colour wheel by the golden
  angle, which keeps the players in a game apart; the second pen is a third or
  half a turn from the first. Lightness and saturation are random, within
  what reads on white.
- There is no eraser and no undo.
- A drawing is stored as its list of strokes, not as an image, so it stays
  small and sharp at any size.

#### The screen

A round is played mostly on phones, so its screen is built differently from
the rest of the app: it fills the visible part of the window exactly and
never scrolls. A stray swipe can't move the page in the middle of a stroke.

- The screen is a column: a status line, the phrase if there is one, the
  canvas, and a bar holding the pens or the caption field. The canvas takes
  whatever height the others leave, so it is as big as each phone and each
  phrase allow.
- When the keyboard opens, the screen shrinks to the space above it. The
  caption field stays just above the keyboard and the drawing being captioned
  gets smaller, rather than sliding out of view.
- The caption field doesn't open the keyboard by itself when there is a
  drawing to look at: the player sees it at full size first.
- The page logo is left off, to give the canvas the room.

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
- On that screen the host has a **Start another round** button. It makes a
  new game, in its inner lobby, with the host already joined under the same
  name, and takes the host there. The finished game records the new game's
  ID.
- While that new game is still in its lobby, everyone else's final screen
  shows an **Another round?** link, which takes them there and joins them
  with the same name. The final screen keeps a connection to the new game as
  well as the old one, so the link goes away when the new game starts.

## Architecture

The game is a single-page app talking to Cloudflare Workers.

| Part | Role |
|---|---|
| SPA (TypeScript) | Renders whatever view the server last sent; sends player actions |
| Worker | Serves the SPA, creates games, looks up short codes, routes `/g/GAME_ID` connections to the right game |
| `GameRoom` Durable Object, one per game | Holds the game's state and every player's WebSocket; the only thing that changes the state |
| `CodeSlot` Durable Object, one per short code | Records which game, if any, holds the code |
| `GameIndex` Durable Object, just one | Records every game as it is made, since Durable Objects can't be listed |
| Admin Worker | A separate Worker at `admin.pictophone.app`: lists every game, behind Cloudflare Access |

Because one Durable Object owns each game and handles one message at a time,
actions are applied in a definite order with no locking.

### Another round

Both new games and another round are made by `POST /api/games`. For another
round the request also names the `previousGameId`. The Worker picks the new
game's ID, then asks the previous game's `GameRoom` to record it as the
follow-up. That object checks that the game is over, that the request comes
from its host and that it has no follow-up yet, and records the ID in the
same step, so two requests can't both make one. It returns the host, whom the
new game seats under the same name. If making the new game then fails, the
previous game forgets the ID, so the host can try again.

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

### History

Each browser also keeps, in local storage, a list of the games it played to
the end: the game ID, when it finished, the player's name, everyone who
played, and the phrase that started the player's own stack. The client adds a
game the first time it shows that game's final screen; the `done` view
carries the players and the phrase for this. The outer lobby lists these
games under **Your games**, newest first, each linking to its archive. The
list keeps the 200 most recent games. Since there are no accounts, it is the
only record of a player's past games, and it stays with that browser.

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
| `admin/` | The admin Worker, with its own `wrangler.jsonc` |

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

Under `/debug` are pages for trying parts of the UI by hand, with nothing
saved. `/debug/draw` and `/debug/caption` are a drawing round and a caption
round on their own, for checking how the play screen behaves on a real phone,
above all when the keyboard opens. Their status line shows the window's size
and the visible part of it as the browser reports them.

```sh
npm install
npm run dev        # http://localhost:8787, with local Durable Object storage
npm test           # unit tests for the game rules
npm run typecheck
npm run deploy     # needs Cloudflare credentials; main deploys automatically
npm run dev:admin  # http://localhost:8788, alongside `npm run dev`
```

### Admin

The admin site is a second Worker, `pictophone-admin`, at
`admin.pictophone.app`. It lists every game in `GameIndex`, newest first,
each linking to its page on `pictophone.app`. It reaches the game Worker's
`GameIndex` through a Durable Object binding with `script_name: "pictophone"`,
so it reads the same object the game writes to. Games made before
`GameIndex` existed aren't listed.

The whole Worker is behind Cloudflare Access, turned on for the Worker
itself rather than for a hostname, so every way of reaching it needs sign-in.
That suits a Worker without WebSockets; Worker-level Access refuses WebSocket
upgrades, which is why the game Worker can't be protected this way. The Worker
also refuses any request Access didn't authenticate (`ctx.access` is unset),
so it stays closed even if the Access rule is removed. It serves no static
assets, because `ctx.access` isn't passed to Workers that do.

It has no `workers.dev` URL or Previews: they would read production's games.
`npm run dev:admin` simulates a signed-in user (the `access.dev` block in
`admin/wrangler.jsonc`) and reads the games of a local `npm run dev`.

To set it up:

1. Deploy it once: in Workers & Pages, create a Worker from this repository
   named `pictophone-admin`, with the deploy command
   `npx wrangler deploy -c admin/wrangler.jsonc`. Pushes to `main` then
   deploy it too. This also adds the `admin.pictophone.app` Custom Domain.
2. On the Worker's **Access** tab, select **Protect this Worker behind
   Access**, choose **All traffic**, and allow the admins' emails.


## Later

Left out of the MVP on purpose:

- **Archive:** a phase after show and tell, where a finished game can
  be browsed freely by anyone with the link.
- **Absent players:** letting the group skip someone who has left, or a round
  timer.
- **Retention:** deleting old games.
