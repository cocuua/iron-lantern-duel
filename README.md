# IRON LANTERN DUEL

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/cocuua/iron-lantern-duel/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/cocuua/iron-lantern-duel/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

Original 16-bit pixel-art 2D two-player fighting game built offline with pure static ES modules, distinct reach/frame-data match-ups, high/low guard, Just Parry, Guard Crush, Super Arts, and synthesized Web Audio sound.

## Fighters & Mechanics

- **KAZE (Crimson Halberdier)** — Long-reach halberd pokes, upward anti-air sweep, disciplined footsies.
- **VESPA (Cobalt Twin-Blade)** — High-speed rushdown, air overhead dive slash, shock kunai projectile.
- **BRAM (Foundry Hammerer)** — Armored heavy slam, ground shockwave, devastating command throw.
- **LYRA (Jade Fan Tactician)** — Boomerang jade fan zoning, low slide sweep, `Jade Counter` stance.

### Combat Depth
- **High / Low Mixups**: Crouching attacks beat standing guard; jumping overheads beat crouching guard.
- **Just Parry**: Guarding within 6 frames before impact triggers `JUST PARRY!` (0 damage, +20 meter, +8f advantage, gold shockwave).
- **Guard Gauge & Guard Crush**: Blocking heavy specials drains the guard bar until `GUARD CRUSH!` opens a full punish window.
- **Counter & Whiff Punish**: Interrupting startup triggers `COUNTER!` (+20% damage + extra hitstop); punishing recovery triggers `PUNISH!`.
- **Throw & Tech**: Close-range throws break guards; simultaneous throw inputs trigger `TECH!`.

## Controls

| Action | Player 1 | Player 2 |
| --- | --- | --- |
| Move Left / Right | `A` / `D` | `ArrowLeft` / `ArrowRight` |
| Jump / Crouch | `W` / `S` | `ArrowUp` / `ArrowDown` |
| Light Attack | `F` | `J` (or `Numpad 1`) |
| Heavy Attack | `G` | `K` (or `Numpad 2`) |
| Special (Neutral / Forward) | `H` | `L` (or `Numpad 3`) |
| Throw | `R` | `U` (or `Numpad 4`) |
| Super Art / Active Parry | `T` | `I` (or `Numpad 5`) |

Mouse navigation works across Title, Character Select, Stage Select, HUD controls (Mute, Hitbox Debug, Pause/Rematch), and Match End screens.

## Run it

```sh
node serve.ts
```

Open `http://127.0.0.1:8080` in a desktop browser.

To generate `/output/dossier.json` locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
