# Lagoon Loop Karting

[![Contest](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![Rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/aww17/lagoon-loop-karting-20261222/rank.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![Reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/aww17/lagoon-loop-karting-20261222/reward.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)

A top-down kart racer on a sandy island ring around a turquoise lagoon.
Eight racers, three laps, and gift pods scattered across the asphalt that
hide boosts, shields and oil slicks. Drift through the corners to charge a
mini-turbo, watch the minimap, and bring it home on the final lap.

Built for the make.fun **Best Kart Racer Game** contest. Pure static files —
canvas 2D, vanilla ES modules, WebAudio synth sound, zero network requests
and zero assets: the whole island is drawn in code.

## How to play

| Key | Action |
| --- | --- |
| `WASD` / Arrow keys | Drive, brake and reverse |
| `Shift` (hold while steering) | Drift — release to spend the charged mini-turbo |
| `Space` | Use the item from a gift pod |
| `R` | Restart the race |
| `M` | Mute |

- **Boost** — a burst of speed with flames out the back.
- **Shield** — a bubble that eats one oil slick for you.
- **Slick** — drop oil behind you and watch rivals spin out.

Cutting across the sand (or splashing through the shallows) slows you down,
so the racing line matters. Position, lap counter, race clock, best lap and
a live minimap keep you oriented.

## Run it locally

```sh
node serve.ts
# open http://localhost:8123/game/index.html
```

Or serve the `game/` folder with any static file server. Screenshot staging
modes are built in: `?shot=grid`, `?shot=race`, `?shot=final`,
`?shot=finish`.

## Layout

- `game/index.html` — page shell and canvas
- `game/src/track.js` — lagoon spline, island pre-render, geometry queries
- `game/src/karts.js` — kart physics, drift, AI drivers, kart rendering
- `game/src/items.js` — gift pods, boost/shield/slick logic
- `game/src/fx.js` — particles (sparks, flames, spray, confetti)
- `game/src/hud.js` — HUD, minimap, banners, title and results screens
- `game/src/audio.js` — generated sound effects and engine hum
- `game/src/main.js` — race flow, input, camera, screenshot modes
- `main.ts` — make.fun entry point: copies `game/` + `screenshots/` to the
  output directory and writes `dossier.json`
