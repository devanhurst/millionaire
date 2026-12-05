# Millionaire

Broadcast graphics and sound for a *Who Wants to Be a Millionaire*-style game,
built to look and sound like the show. An operator runs the game from a control
page; graphics pages render it for OBS (or any browser window), and the studio
audience votes on their phones during Ask the Audience, through
[Hackbox](https://hackbox.ca).

There is no server to run for a local show: everything is a static site.

## How it fits together

- **`/`**: the operator's page (the control page). It owns the game state, persists it to
  `localStorage`, and is the only page that changes it.
- **`/view/<graphic>`**: graphics. They render whatever state they're sent.
- **Audience voting** runs on [Hackbox](https://hackbox.ca). Open the audience
  in the control page's **Displays** panel and it hosts a Hackbox room; the Ask
  the Audience graphic shows `hackbox.ca`, the room code and a QR code that
  opens the room with the code filled in. The control page sends each phone its
  screen (a welcome, the question and choices while a vote is open, then
  thanks) and counts the votes. A room stays open on Hackbox for 24 hours, and
  the control page returns to it after a reload.

**On one computer**, the control page and the graphics talk over a
`BroadcastChannel`. Open graphics in the same browser as the control page (tabs,
windows, or OBS browser sources) and they follow it immediately. A graphic
opened late asks for the current state and catches up. Several control tabs
can be open at once; they keep each other in sync.

**Across machines**, a small Cloudflare Worker in [`relay/`](relay/) with one
Durable Object per room forwards traffic between the control page and remote
displays. It holds no game state. Switch **On other machines** to **Online** in
the control page's **Displays** panel to open a room. Exactly one control tab
(chosen with a Web Lock) holds the relay connection, and one holds the Hackbox
connection; another takes over if that tab closes.

- Each graphic's remote link has a key of its own and opens only that graphic,
  so the player's link can't be turned into the host's. **Reset display links**
  invalidates every link already handed out.
- Only the host screen is sent the correct answer, the notes and the questions
  still to come. Every other graphic gets the game as the audience sees it, and
  the correct answer only at the reveal.
- Phones only ever receive the question and answers while a vote is open.

## Running a game

The control page is built around one big button at the bottom of the stage: it
always shows the next step in the show (lights down, fire the question, show
each answer, reveal, clear the money strap) and **Space** presses it. After a
correct answer, clearing the money strap and the next question's lights-down are
independent: the big button offers lights down, and a button beside it clears
the strap, so either can go first.
The rest is a click away:

- **Answers**: click a hidden answer to show it, and a shown one to lock it in.
  The correct answer has a check mark that only the control page shows.
- **Correct answer hidden** (in the header, or **H**) is for a host running the
  game alone: the control page then marks no answer as correct until the
  reveal, leaves the correct answers out of the Questions panel, and turns off
  the host-screen preview. The answers and question notes still show, to help
  the host read. It's a setting of that browser; the graphics don't change.
- **Lifelines**: play one from its card under the answers. Phone-a-Friend and
  Ask the Audience then open their own controls in place: the clock, and live
  votes with a manual fallback for when the audience room isn't open. The
  clock's controls close once the call is over, ended early or out of time.
- **Walk away** reveals the answer with nothing locked in; it and a wrong answer
  end the game. **Pull** takes a question off screen.
- The **preview** shows the program, host screen or player screen as they are on
  air. The **money tree** card banks progress, jumps to any question, toggles
  lifelines and pings them on screen.
- **Questions** loads, edits and downloads the question stack. The
  **Audience** button in the header opens the Hackbox room; **Displays** has
  every graphic's link. **New game** is in the menu.

| Key | Does |
| --- | --- |
| Space | The next step |
| A–D | Show an answer, then lock it in |
| 1, 2, 3 | Play 50:50, Phone-a-Friend, Ask the Audience |
| H | Hide or show the correct answer on the control page |
| M | Show or hide the money tree |
| X | Stop all sound |
| ? | List these shortcuts |

The control page uses [Nuxt UI](https://ui.nuxt.com) with Tailwind; its styles
load only there, so the graphics pages stay exactly as they were.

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

Every view draws a 16:9 frame laid out for 1920×1080 and scales it to fit its
window, so the graphics stay in line at any size. A window of another shape gets
bars: black on the host and player screens, transparent on the broadcast
graphics.

In a normal browser tab, autoplay rules may block sound until you click the page.
The sound view shows a button when that happens. OBS browser sources play
without it. The control page's soundboard can also play sounds in its own tab.

## Running it

```bash
npm install
npm run dev          # the app, at http://localhost:5173
npm run dev:relay    # the relay, at localhost:8787 (only needed for remote displays)
```

Then open http://localhost:5173. The control page's **Displays** panel
links every graphic.

Other scripts: `npm run typecheck`, `npm test`, `npm run build`.

The repo is two npm workspaces: `client/` (the Vue app and the site Worker)
and `relay/` (the Durable Object relay). Run scripts from the root.

### Configuration

Production needs none: the site's Worker serves the relay at `/parties/*` on
its own domain. Optional build-time variables:

| Variable | Purpose |
| --- | --- |
| `VITE_RELAY_HOST` | Where the relay is, if not on the page's own host. Development sets it to `wrangler dev`'s address in `.env.development`. |
| `VITE_PUBLIC_URL` | The URL remote machines use to reach this site, if it differs from where the control page is open (for example when running the control page locally). Used for copied display links. |
| `VITE_HACKBOX_URL` | The Hackbox to host audience rooms on. Defaults to `https://hackbox.ca`. |

### Deploying

Both Workers deploy from GitHub with Cloudflare Workers Builds. See
[docs/deployment.md](docs/deployment.md) for the dashboard setup and custom domains.

## Question stacks

The **Questions** panel loads a CSV with a header row:

```
Level,Value,Safety,Question,Answer A,Answer B,Answer C,Answer D,Correct Answer,Fifty-Fifty Answer,Question Notes,Answer Notes
```

`Safety` is `TRUE` for a guaranteed level. `Fifty-Fifty Answer` is the wrong
answer that survives 50:50. Notes appear on the host screen. Two sample stacks are built in.

Questions can also be edited, added, reordered and deleted in the panel, mid-game
if need be; a fix to the question on screen shows on the graphics straight away.
Reordering moves the questions and leaves the ladder's values where they are.
**Download CSV** saves the stack in the same format, ready to edit in a
spreadsheet and load again.
