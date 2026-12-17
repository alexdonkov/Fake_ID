# Fake ID

A colorful pixel stealth game where getting caught isn't the end: you have to **type an excuse**, and the guard decides whether to believe you.

Sneak past the night guards, crack the safe, plant the bugs or snap the photos, then get out. If a guard spots you, you get a few seconds to explain yourself. The guard reads what you wrote and answers it, differently each time.

It's an original game. The look is a nod to handheld games of the '90s and to desk-based "check the papers" games, but the characters, art, music and levels are all made for this project.

## How to play

| | Keyboard | Touch |
|---|---|---|
| Move | Arrows or WASD | D-pad |
| Act (open safe, plant, photo) | Space, Enter, Z | A |
| Run (fast but noisy) / back | Shift, X | B |
| Pause | Esc, P | START |
| Music on/off | M | Pause menu |

When you're caught, type your excuse and press Enter before the timer runs out. Your fake staff badge shows your department, which is a big hint: a story that fits your badge, your outfit and the room you're in works best. Confessing, repeating yourself, being rude or typing nonsense never works.

### Modes

| | Easy | Medium | Hard |
|---|---|---|---|
| Guards | 2 | 3 | 4 |
| Guard speed (tiles/s) | 1.5 | 2 | 2.6 |
| Seconds to type an excuse | 20 | 15 | 10 |
| Chances | 3 | 2 | 1 |
| Time limit | 5:00 | 4:00 | 3:00 |

Each mode has 6 levels across three buildings (night office, robot lab, city museum) and three mission types. There are also the three hand-made classic maps (9 missions) and a **random building** option.

### Mini-games

- **Crack the safe:** turn the dial, listen for the click, set each number. Harder safes have more numbers and a narrower sweet spot, and a wrong guess resets them.
- **Hack the lock:** memorize the arrow code, then type it back.
- **Get the shot:** keep the crosshair on the target until it's sharp, then snap.

Mistakes make noise. At full noise the nearest guard comes to look.

## How levels are made

Levels are generated from rules (`src/levelgen.js`): four rooms inside one wall, no guard in your start room, every floor tile connected, every objective reachable, guards patrolling straight lines over open floor. The mode sets the number of guards, objectives and door widths.

A generated building is only released if a **bot** (`src/solver.js`) can beat it. The bot plays against the real guard timetable and searches for a route that never enters a sight cone. Its eyesight rules are stricter than the game's, so a route the bot finds leaves the player some slack. From level 2 on, a building is also rejected if walking straight to the goals goes unseen, so the guards always matter.

`npm run levels` forges the 18 released levels into `src/levels.js`. The tests check that every released level and every classic map is still beatable. The in-game random building runs the same generate → bot test → reject loop live, and shows you each try.

## The excuse judge

1. A **rules engine** (`src/judge.js`) always runs first. It scores the excuse from 0 to 100 against a pass mark that depends on the guard and the mode. It understands English and Bulgarian. Silence, confessions and repeats fail on the spot.
2. If the site has an Anthropic API key, **Claude** (via `api/judge.js`) makes the final call. It gets the guard's personality, the room, your badge and outfit, and the rules-engine score as a hint. It writes the guard's reply in the language you typed in.
3. If Claude is unavailable, slow or declines, the rules engine's verdict stands. The verdict screen says which one judged you.

The judge uses `claude-opus-5-5` by default, with low effort, structured JSON output and server-side refusal fallbacks (`fallbacks: "default"`). Set `CLAUDE_MODEL` to use another model.

## Run it locally

Requirements: Node 20 or newer.

```sh
npm install
npm run dev          # http://localhost:5288
npm test             # 40 tests: judge, data, generator + bot, mini-games
```

To try the Claude judge locally, copy `.env.example` to `.env` and add your key, or sign in with `ant auth login` and set `CLAUDE_JUDGE=on`. Without either, the game uses the rules engine.

## Deploy on Vercel

1. Import the GitHub repo in Vercel. No build settings are needed: it is a static site plus one function, `api/judge.js`.
2. Optional: in Project → Settings → Environment Variables, add `ANTHROPIC_API_KEY` to turn on the Claude judge. Redeploy after adding it.

The function limits each visitor to 20 judgments a minute and caps excuses at 80 characters.

## Project layout

```
index.html, styles.css   page and the handheld intro
src/main.js              the game: scenes, world, menus, interrogation
src/sprites.js           all pixel art, drawn in code
src/sfx.js               chiptune sounds and music (Web Audio)
src/minigames.js         safe, hack and camera logic
src/patrol.js            guard patrols and eyesight (shared by game and bot)
src/levelgen.js          rule-based building generator
src/solver.js            the level-testing bot
src/forge.js             generate → test → keep or reject
src/levels.js            released levels (generated)
src/judge.js             excuse rules engine + Claude prompt
src/ai.js                browser side of the judge
src/data.js              maps, missions, outfits, guards, modes
api/judge.js             Vercel function that asks Claude
scripts/                 dev server, level builder
tests/                   node:test suites
```
