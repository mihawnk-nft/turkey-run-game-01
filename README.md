# Gobble Dash — A Turkey's Great Escape

[![make.fun](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/c/turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/mihawnk-nft/turkey-run-game-01/rank.svg)](https://make.fun/c/turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/mihawnk-nft/turkey-run-game-01/reward.svg)](https://make.fun/c/turkey-run-game-01)

Thanksgiving is coming — and you are the dinner. **Gobble Dash** is a side-scrolling
turkey escape game that plays offline in a desktop browser from its own static files.
Outrun the farmer from the farmyard through the barn to the kitchen, and reach the
forest at 1500 metres to escape.

## How to play

| Control | What it does |
| --- | --- |
| Space / ↑ / click | Jump — clear fences, hay bales, pumpkins and stuck knives |
| ↓ (hold) | Slide low — slip over mud puddles, or hide in a haystack |
| → (hold) | Sprint — gain ground on the farmer, faster hazards |
| ← (hold) | Ease off — time the oven's flame jets and the falling knives |
| E / X (or PAKAI button) | Use the held mystery-box item |
| 1 / 2 / 3 or the buttons | Pick Easy / Medium / Hard on the title screen |
| P | Pause · M: sound on/off |

- **Difficulty:** Easy (farmer slower, fewer hazards, fewer knives), Medium (the
  game as designed), Hard (farmer faster, denser hazards, more knives). The last
  choice is remembered. Lives stay 3 in every mode.
- **Mystery box:** every 150 score a gift box rolls onto the road. Pick it up to
  hold one item (a new box replaces the held one): Oli Licin, Kulit Pisang and
  Jebakan Lumpur drop traps behind the turkey that slow the farmer down; Sprint
  Turbo runs 2x fast for 3 seconds; Perisai Jagung shields the turkey from
  hazards for 3 seconds; Jet Ayam (rare) flies the turkey up, invincible, for
  3 seconds. The turkey never fights back — every item is escape or shield.
- **The farmer** chases from behind. Every stumble lets him close in; clean running,
  sprinting and hiding in haystacks open the gap again. If he catches you, dinner is
  served.
- **Hazards:** fences and hay bales to jump, mud puddles to slide over, pumpkins
  rolling at you, carving knives the farmer throws (watch the red landing marker),
  and the kitchen oven's flame jets — never jump through a live flame.
- **Pickups:** corn (+10), pumpkin pie (+25), golden feathers (+50).
- **Three stages:** The Farmyard (0 m) → The Barn (500 m) → The Kitchen (1000 m) →
  freedom in the forest (1500 m). Three lives. Best score is kept in your browser.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network request: `game/index.html` plus its ES modules under
`game/src/`, with sounds synthesized live by WebAudio.

## Entry

An entry for [make.fun's turkey-run-game-01](https://make.fun/c/turkey-run-game-01)
bounty. `main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` and writes `/output/dossier.json` with the vendored `makefun-game.ts`
library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots in `screenshots/` are real renders of this game's own code, staged with
`?shot=play|start|caught|escaped` (see `shots.json`).
