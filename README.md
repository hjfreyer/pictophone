# Pictophone

A party game for a group of friends, each on their own phone or laptop.
Everyone writes a phrase, the next person draws it, the next person captions
that drawing without seeing the original phrase, and so on. At the end the
group looks through how each phrase mutated along the way.

This document is the overall design. Nothing is built yet, and the sections
marked **Open** are undecided.

## Phases

A game moves through four phases, always forwards.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> OuterLobby
    OuterLobby --> InnerLobby: create game / enter code
    InnerLobby --> Gameplay: start
    Gameplay --> ShowAndTell: last round submitted
    ShowAndTell --> [*]
```

### 1. Outer lobby

The landing page at `/`. It is the only screen that isn't tied to a game.

- **Create a game** makes a new game with a fresh game code and takes the
  player to its inner lobby.
- **Enter a game code** takes the player to that game. An unknown code shows
  an error and stays on this screen.

Game codes are short and easy to read aloud: four letters, avoiding ones that
sound alike. A game's URL is `/g/CODE`, so sharing the link works as well as
reading out the code.

### 2. Inner lobby

The waiting room for one game, at `/g/CODE`.

- A new arrival picks a name. Names are unique within a game.
- Everyone sees the list of players who have joined, updating live.
- Any player can press **Start** once there are at least three players.
  Starting fixes the player list and the seating order for the rest of the
  game.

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
seen more than one entry of any stack but their own.

### 4. Show and tell

The group reviews the stacks together. Every screen shows the same thing.

- Stacks are presented one at a time, and each stack is revealed one entry at
  a time, with the name of whoever made each entry.
- The player who started a stack controls the reveal for it: next entry, then
  on to the next stack.
- After the last stack, everything stays browsable at the same URL.

## Architecture

The game is a single-page app talking to Cloudflare Workers.

| Part | Role |
|---|---|
| SPA (TypeScript) | Renders whatever view the server last sent; sends player actions |
| Worker | Serves the SPA, creates games, routes `/g/CODE` connections to the right game |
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
the same seat, so a refresh or a dropped connection loses nothing.

### Storage

Game state lives in the Durable Object's built-in storage: players, seating
order, phase, round, stacks and the show-and-tell position. Games are deleted
some time after they finish.

## Open

- **Drawing format:** store drawings as a list of strokes (small, sharp at any
  size, can be replayed) or as a flattened image (simpler to display).
- **Drawing tools:** one pen only, or colours, widths, eraser and undo.
- **Absent players:** a player who leaves mid-game blocks every round. Options
  are to wait, to let the group skip them, or to add a round timer.
- **Even player counts:** with an even N each stack ends on a drawing, so the
  final reveal has no closing caption. Either accept that or drop a round.
- **Host:** whether the game's creator gets special powers (start, kick,
  control the whole show and tell) or all players are equal.
- **Play again:** whether show and tell offers a rematch with the same group.
- **Retention:** how long finished games are kept.
