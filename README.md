# Millionaire

Broadcast graphics and sound for a *Who Wants to Be a Millionaire*-style game,
built to look and sound like the show. An operator runs the game from a control
page; graphics pages render it for OBS (or any browser window), and the studio
audience votes on their phones during Ask the Audience.

There is no server to run for a local show: everything is a static site.

## How it fits together

- **`/control`**: the operator's page. It owns the game state, persists it to
  `localStorage`, and is the only page that changes it.
- **`/view/<graphic>`**: graphics. They render whatever state they're sent.
- **`/`**: the audience's phone page. The site root belongs to the audience, so
  the address on screen is just the domain, and each room is the domain plus
  its code (e.g. `example.com/BKTW`). The Ask the Audience graphic shows a QR
  code for that address.

**On one computer**, the control page and the graphics talk over a
`BroadcastChannel`. Open graphics in the same browser as the control page (tabs,
windows, or OBS browser sources) and they follow it immediately. A graphic
opened late asks for the current state and catches up. Several control tabs
can be open at once; they keep each other in sync.

**Across machines**, a small Cloudflare Worker in [`relay/`](relay/) with one
Durable Object per room forwards traffic between the control page and remote
displays and phones. It holds no game state. Press **Go online** in the control
page's Displays & Room panel to open a room. Exactly one control tab (chosen
with a Web Lock) holds the room connection, and another takes over if that tab
closes.

- Remote display links carry a secret key, because the host screen shows the
  correct answer. Anyone with the 4-letter room code can vote, but only a key
  holder can watch. **Reset display links** invalidates every link already
  handed out.
- Room codes are four consonants, so they never spell a word on air and never
  collide with an app path like `/view`.
- Phones only ever receive the question and answers while a vote is open.

## Screens and graphics

Two studio screens, each a display with no controls:

| Path | What it is |
| --- | --- |
| `/view/host-screen` | The host's monitor: question with unrevealed answers dimmed, the host's money panel and notes, lifeline results, money tree |
| `/view/player-screen` | The contestant's monitor: the same layout without anything the player shouldn't see |

Broadcast graphics, each a 1920×1080 browser source to compose in OBS with the
camera feeds:

| Path | What it is |
| --- | --- |
| `/view/lower-third` | The main game graphic: question and answer lozenges, the money strap, and the Ask the Audience and Phone-a-Friend graphics |
| `/view/money-tree` | Money tree and lifeline icons |
| `/view/lights` | Lighting dim per round, and the million-dollar confetti; sits above the cameras |
| `/view/sound` | All sound cues; add `?sound` to any other view to include them |
| `/view/program` | Lights, money tree and game graphic layered in one source |
| `/view/ask-the-audience`, `/view/phone-a-friend` | Those lifeline graphics on their own, if you'd rather layer them separately (don't also use them with the game graphic) |

In a normal browser tab, autoplay rules may block sound until you click the page.
The sound view shows a button when that happens. OBS browser sources play
without it. The soundboard panel can also play sounds in the control tab itself.

## Running it

```bash
npm install
npm run dev          # the app, at http://localhost:5173
npm run dev:relay    # the relay, at localhost:8787 (only needed for remote displays/voting)
```

Then open http://localhost:5173/control. The control page's Displays & Room
panel links every graphic.

Other scripts: `npm run typecheck`, `npm test`, `npm run build`.

### Configuration

Set these at build time (e.g. in `.env.production.local`):

| Variable | Purpose |
| --- | --- |
| `VITE_RELAY_HOST` | Host of the deployed relay, e.g. `millionaire-relay.<account>.workers.dev`. Without it, remote displays and voting are disabled and Ask the Audience takes manually entered results. |
| `VITE_PUBLIC_URL` | The URL phones and remote machines use to reach this site, if it differs from where the control page is open (for example when running locally). Used for the voting address and QR code on screen and for copied display links. Short is best: viewers type it. |

### Deploying to Cloudflare

```bash
npm run deploy:relay                                       # the relay Worker
VITE_RELAY_HOST=millionaire-relay.<account>.workers.dev npm run deploy   # the static site
```

The site can also be served by any static host. `npm run build` writes it to
`dist/`, and the host must serve `index.html` for unknown paths.

## Question stacks

The Game Loader panel loads a CSV with a header row:

```
Level,Value,Safety,Question,Answer A,Answer B,Answer C,Answer D,Correct Answer,Fifty-Fifty Answer,Question Notes,Answer Notes
```

`Safety` is `TRUE` for a guaranteed level. `Fifty-Fifty Answer` is the wrong
answer that survives 50:50. Notes appear on the host screen. Two sample stacks are built in.
