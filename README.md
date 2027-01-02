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
- **Audience voting** runs on [Hackbox](https://hackbox.ca). **Open room**, on the
  Ask the Audience card or in Fastest Finger, hosts one room for both; the Ask
  the Audience graphic shows `hackbox.ca`, the room code and a QR code that
  opens the room with the code filled in. The control page sends each phone its
  screen and counts the votes. Every screen says where the game is and what
  comes next, so a phone showing one is plainly still connected: a welcome by
  name, a warning when the Ask the Audience question or a Fastest Finger
  question is about to appear, a confirmation of every vote and answer, and
  whether a Fastest Finger player won. The winner's phone then says they're in
  the hot seat; everyone else is told to stand by for Ask the Audience. Playing
  Ask the Audience or Fastest Finger gives every phone a clean start, the last
  winner's included, so a winner who chose not to play votes with everyone else.
  A room stays
  open on Hackbox for 24 hours, and the control page returns to it after a
  reload.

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

- Only the host screen's remote link is locked with a key; every other graphic's
  link is public. The key starts out random, and you can change it in the
  **Displays** panel to something easy to share. Changing it disconnects host
  screens that use the old one.
- Only the host screen is sent the correct answer, the notes and the questions
  still to come. Every other graphic gets the game as the audience sees it, and
  the correct answer only at the reveal.
- Phones only ever receive the question and answers while a vote is open, or
  while their Fastest Finger round is on. No display gets the audience's
  Hackbox ids, and before the results the graphics get no more of Fastest
  Finger's order than is on screen.

## Running a game

The control page is built around one big button at the bottom of the stage: it
always shows the next step in the show (lights down, fire the question, show
each answer, reveal, clear the money strap) and **Space** presses it. After a
correct answer, clearing the money strap and the next question's lights-down are
independent: the big button offers lights down, and a button beside it clears
the strap, so either can go first.
Before question 1's lights-down, a button beside it offers **Explain the
rules**: it starts the rules music, puts the money tree up, and the stage then
shows the rules' controls, to play in any order or skip. **Climb to the top**
boxes each rung in turn up to the top prize, which flashes four times and
stays lit; each safe haven shows that level as though it were
won; and each lifeline can be pinged on the tree. **Finish the rules** clears
the tree and fades the music out, and lights down ends the rules at any point.
The rest is a click away:

- **Answers**: click a hidden answer to show it, and a shown one to lock it in.
  The correct answer has a check mark that only the control page shows.
- **Show correct answer to game operator while question is in play** (in **Game
  setup → Settings**, or **H**) can be turned off for a host running the game
  alone: the control page then behaves like the host screen, marking no
  answer as correct until one is locked in. Once it is, the check mark and the
  answer note show, so the host can lead up to the reveal. It also leaves the
  correct answers out of Game setup and turns off the host-screen
  preview. The answers and question notes always show, to help the host read.
  It's a setting of that browser; the graphics don't change.
- **Lifelines**: play one with **Use** on its card under the answers, there only while a
  question is being played. Phone-a-Friend and
  Ask the Audience then open their own controls in place: the clock, and live
  votes with a manual fallback for when no room is open. Before a question is
  up, the Ask the Audience card opens the room and says how many have joined. The
  clock's controls close once the call is over, ended early or out of time.
- **Switch the Question** swaps the question for the one at the same place in
  its own set of questions, chosen in **Game setup**, for the same money. Load
  a whole set, or write just the ones you need: it can be played wherever there
  is one. Playing it puts the Q logo up
  between the answers; the big button then reveals the old answer, which no
  longer counts, and brings in the new question. The logo stays until that
  question is over. Anything 50:50 removed or the audience voted goes with the
  old question. **Give it back** in its menu cancels it until the new question
  is in.
- **Ask the Host** starts a bed for the host to help the contestant over, with
  the ring of lights at the top of the studio on them in bright white. It holds
  the game until they give their answer: **Host's final answer**, on the big
  button, plays the dismissal, fades the ring out and brings the think music
  back. The bed loops for as long as they talk. From then until the reveal, the
  host screen shows neither the correct answer nor the answer note, even with an
  answer locked in, so the host finds out when the contestant does. Nor does the
  control page, if it's set to hide the correct answer. It can't be played while the
  audience is voting.
- **Double Dip** gives the contestant two answers at the question. Playing it puts
  the x2 logo up between the answers and starts music of its own in place of the
  think music. Lock in the first answer and reveal it: if it's wrong, it goes dark
  and the contestant answers again; if it's right, or once the second is revealed,
  the question ends like any other. Playing it is as good as a final answer: no
  giving it back, no walking away and no more lifelines on that question, so play
  50:50 before it. While a second answer is still to come, the host screen shows
  only whether the first is right, not which answer is. It can't be played while
  the audience is voting.
- **Lifelines in the show**: **Game setup → Settings** lists the lifelines the
  show uses, in the order they appear everywhere: up to five, and the same one as
  often as you like, e.g. three Phone-a-Friends. Each is used on its own. Keys
  **1**–**5** play them by their place in the list. The list is kept from game to
  game.
- **50:50** needs all four answers showing, and can be played once on a question.
  A question Switch the Question brings in can have another.
- **Lifelines in the game**: each lifeline's card also pings it on the money tree
  (the bell), each at a higher pitch than the one before it there, and, in its menu, marks it used, gives it back or takes it out of
  the game. One the show uses that isn't in the game shows a plus: click it to add it, at any
  point, and it joins the others on the money tree with a flash. Every game
  starts with all of the show's, but for any with **From the start** unticked in
  **Game setup** and any put there while the game is on; add those when the
  contestant earns it, as the syndicated show did at the second safe haven. The
  **Game setup** button warns while Switch the Question is in the game short of questions: any
  missing from a loaded set, or none left to use in one you wrote yourself.
- **Show lifelines** (above the question) slides a lozenge in over the answers
  on the game graphic, with the lifelines still available and the used ones
  crossed out. **Hide lifelines** slides it out, as does locking in an answer,
  playing a lifeline or walking away.
- **Walk away** fades the music out. The big button then reveals the correct
  answer, with no sound. After that reveal, or a wrong answer's, the next step
  replaces the question with the **TOTAL PRIZE MONEY** strap: everything banked
  after a walk-away, the last safe haven after a wrong answer. Either ends the
  game. **Pull** takes an unanswered question off screen, to fire it again.
- **Winning the top prize** flashes the answer green like any other, then puts
  the **MILLIONAIRE** strap up with the contestant's name, in place of the
  money strap.
  The name is above the stage; the Fastest Finger winner fills it in.
- The **preview** shows the program, host screen or player screen as they are on
  air. The **money tree** card shows what's at stake and jumps to any question.
- **Game setup** has the main questions and Switch the Question's side by side,
  each saying whether it's ready, over a list to edit and reorder them. Its
  **Settings** tab has the format, lifelines, currency, winning strap title, Fastest
  Finger's seconds and whether the correct answer shows here. Anything that would start a game over, or
  lose questions written there, asks first. **Displays** has
  every graphic's link. **New game** is in the menu.

**Formats.** A game is 15 or 12 questions, picked under **Format** in
**Game setup**; each set of questions always has exactly that many, and questions can be
edited and moved but not added or deleted. The safety nets are fixed by the
format, whatever the stack or its CSV says:

| Format | Round 1 | Round 2 | Round 3 | Safety nets |
|---|---|---|---|---|
| 15 questions | 1–5 | 6–10 | 11–15 | 5, 10 |
| 12 questions | 1–2 | 3–7 | 8–12 | 2, 7 |

Switching starts a new game. Going to 12 removes questions 2–4, keeping round
1's first question and its safety net; going to 15 adds three blank questions
after question 1 to fill in. A CSV must have 15 or 12 questions.

The music follows a question's place in its round, as cut for the 15-question
show: round 1 plays under one think-music bed up to its safety net, and every
question after it has its own lights-down, think music and final-answer cue,
rising in key towards the round's safety net. In the 12-question format,
question 2 plays question 5's sounds and questions 3–12 play like 6–15. See
`client/src/lib/rounds.ts`.

### Fastest Finger First

Switch the control page to **Fastest Finger** (above the stage) to run the
qualifying round. The big button and **Space** step through it as on the show:

1. **Explain the rules**: music under the host, with the room's QR code and
   join code up, as for Ask the Audience.
2. **Show the question**: the music changes and the lights go down a little;
   a second later the question goes up in the question strap.
3. **Show the answers**: three stabs as the stage lights swing forward towards
   the viewer, flaring and rotating while the timer runs, then all four answers
   appear, the think music starts and the contestants' phones get a keypad. They
   tap the answers in order and press **Submit**.
4. **Time's up** comes by itself when the clock runs out (set the seconds in
   **Game setup**), or early from the button: the lights come back up and the question goes.
5. **Bring in the order**: a drawer slides in from the right with the
   question and music that plays on until the times are revealed. Each press
   brings in the next answer, in order, with its own sting over the music.
6. **Show the contestants** cuts to every player's name; **Who got it right?**
   lights the correct ones green with their times, bottom to top, then the
   fastest name flashes.

**Finish** ends the round: the winner leaves the Fastest Finger contestants for
the hot seat, and the next round plays the next question. A tie (to the
hundredth of a second) or nobody right means another question. **Pull** ends a
round at any point with no winner.

Times are Hackbox's own: from the keypad appearing on each phone to Submit, so
a slow connection costs no one. An answer that was made in time but is still
in flight when time runs out counts.

**Contestants.** Everyone in the audience room votes in Ask the Audience, past
winners included; only contestants play Fastest Finger. To let a past winner play
it again, admit them from the **Audience only** list. With **Auto-admit** on, everyone who joins the
room becomes a contestant. Turn it off to admit people by hand from the card's
**Audience only** list, and remove anyone from **Playing**. The contestants
online when the question goes up are that round's players.

**Questions** for the round load from a CSV in the card's **Questions** panel,
where they can also be added, edited and downloaded:

```
Question,Answer A,Answer B,Answer C,Answer D,Correct Order,Notes
```

`Correct Order` is the letters, first to last: `DBAC` or `D, B, A, C`. Notes
show on the control page and the host screen. Six sample questions are built in.

**Sound.** The round's cues are mapped in `client/src/lib/soundCues.ts`:
`fastest-finger:rules` (the ambience, looped), `fastest-finger:question`,
`fastest-finger:three-beats`, `fastest-finger:think`, `fastest-finger:order`
(looped), `fastest-finger:order-1` to `-4` (a sting per answer, over the order
music), `fastest-finger:results` (which ends the order music) and
`fastest-finger:winner` (a second after the winner's name starts flashing). The
think music's closing hit lands 20 seconds in, on the default time limit;
another limit ends the answers off the music. The stab, answer and board timings that line up
with the music are in `FASTEST_FINGER_TIMING` (`client/src/lib/fastestFinger.ts`).

| Key | Does |
| --- | --- |
| Space | The next step (of the game, or of Fastest Finger) |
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
| `/view/lower-third` | The main game graphic: question and answer lozenges, the money strap, the Ask the Audience and Phone-a-Friend graphics, and Fastest Finger's question, order drawer and results board |
| `/view/money-tree` | Money tree and lifeline icons |
| `/view/lights` | Lighting dim per round, and the million-dollar confetti (three.js); sits above the cameras |
| `/view/sound` | All sound cues; add `?sound` to any other view to include them |
| `/view/program` | Lights, money tree and game graphic layered in one source, with the sound |
| `/view/ask-the-audience`, `/view/phone-a-friend` | Those lifeline graphics on their own, if you'd rather layer them separately (don't also use them with the game graphic) |

Every view draws a 16:9 frame laid out for 1920×1080 and scales it to fit its
window, so the graphics stay in line at any size. A window of another shape gets
bars.

Behind the graphics, a view is black when you open it on its own, so it can be
read in a browser tab, and transparent in an OBS browser source or framed in
another page (the control page's preview), so it composites over the cameras.
The host and player screens are always black. Add `bg` to a link to choose:

- `?bg=transparent` keeps it clear, for other software that composites with
  alpha but isn't detected as OBS.
- `?bg=00b140` (any hex colour, with or without `#`, or a CSS colour name such
  as `magenta`) fills the window, bars included, for software that can only
  chroma key the graphics out.

The **Background** setting at the top of the control page's **Displays** panel
adds it to every link the panel copies or opens.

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

### Adding sounds

Sounds live in `client/public/sounds/` and are mapped to cues in
`client/src/lib/soundCues.ts`. Every file has its dead air trimmed from both
ends and its loudness matched (-18 LUFS, peaks under -1 dBTP). Do the same to a
new file before adding it, with ffmpeg and numpy installed:

```bash
python3 -I client/scripts/normalize-sounds.py NEW_SOUNDS_DIR OUT_DIR report.tsv
```

Trimming moves a file's start, so recheck anything timed against it (the
Fastest Finger stabs and think music, the Phone-a-Friend countdown, the points Ask the Host's and
Double Dip's beds loop from).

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

### Strings

Every user-facing string is in a key-referenced dictionary. See
[docs/i18n.md](docs/i18n.md) before adding or changing one.

## Question stacks

**Game setup** loads a CSV with a header row:

```
Level,Value,Safety,Question,Answer A,Answer B,Answer C,Answer D,Correct Answer,Fifty-Fifty Answer,Question Notes,Answer Notes
```

`Safety` is `TRUE` for a guaranteed level. `Fifty-Fifty Answer` is the wrong
answer that survives 50:50; leave it empty to have one picked at random. Notes appear on the host screen. Two sample stacks are built in.

Each CSV loaded is saved in the browser under its file name, and listed in the
**Replace** menu with the samples, for either set of questions. Edits made in
the app to a saved stack are saved with it. Loading a different file with the
same name adds a second, numbered stack. A CSV can be added during a game: it's
saved even if you cancel starting over with it. **Replace → Delete saved
questions** removes one. Saved stacks stay in that browser; download any you
need elsewhere. Changing the format leaves them as they were, so the game's
questions are then a separate, unsaved copy.

Questions can also be written in the app. Switch the Question's set starts as a
list of blanks to fill in, all or only some; for the main questions, pick
**Replace → Start from blank**. **Save and next** goes on to the next question.
A blank main question can't go on air: the big button opens it to be written
instead. An unfinished set can be downloaded and loaded again.

Questions can also be edited and reordered in the panel, mid-game if need be; a fix to the question on screen shows on the graphics straight away.
Reordering moves the questions and leaves the ladder's values where they are.
**Download CSV** saves the stack in the same format, ready to edit in a
spreadsheet and load again.

**Currency**, in the **Settings** tab, is the text written before every value,
exactly as typed: `$`, `£`, `€`, `CA$`, or anything else (the show fonts may
not have every symbol). It relabels every value on every page at once and is
kept through new games; the values themselves don't change. On the money
trees, a final question worth exactly a million reads as `£1 MILLION`; every
other amount, `£2,000,000` included, is a plain number. Whatever the top prize, winning it puts up the
MILLIONAIRE strap.
