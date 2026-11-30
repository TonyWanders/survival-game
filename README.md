# Emberwild — Survive Five Days

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/TonyWanders/survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/TonyWanders/survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A complete, original survival game for the [Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200) bounty on make.fun. It plays offline in a desktop browser from its own files — no network, no build step.

You are Ash, a traveller stranded in the Emberwild forest. Survive five days: gather wood, stone, berries and fibre, build a campfire and spike traps before dark, keep your health and hunger up, and fight off the wolves that hunt at night. Firelight keeps the pack back; your axe does the rest.

## Play

Serve `game/` and open it, or just open `game/index.html` from a local static server:

```sh
node serve.ts
# open http://localhost:8080
```

- **WASD / arrows** — move (Shift to sprint, it costs hunger)
- **Mouse** — aim; **click** — swing the axe
- **E** (hold) — gather the nearest tree, rock or berry bush
- **1** — campfire (5 wood, 3 stone) · **2** — spike trap (3 wood) · **3** — torch (2 wood, 1 fibre)
- **Q** — eat berries · **R** — eat wolf meat · **P** — pause · **M** — mute

Survive all five days to win. Health falls when hunger hits zero or a wolf bites; eating and resting by a campfire restores it.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `game/index.html` — the page; `game/src/` — the game, one job per file (`config`, `world`, `render`, `input`, `audio`, `shots`, `main`)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — four real renders of the game's own code: title, gathering, building at dusk, wolves at night
- `shots.json` — the `?shot=` scenes behind the screenshots

## Screenshots

1. Title over the forest at dawn · 2. Gathering wood in daylight · 3. Campfire and spikes at dusk · 4. Wolves closing in at night, by firelight.

## License

MIT — see [LICENSE](LICENSE).
