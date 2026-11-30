# IRON LANTERN DUEL

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/cocuua/iron-lantern-duel/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/cocuua/iron-lantern-duel/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

Original 16-bit pixel-art 2D two-player fighting game built offline with pure static ES modules: **6 asymmetric fighters**, **4 atmospheric martial-arts stages**, distinct reach/recovery frame data, Weapon Clash, 6-frame Just Parry, Guard Crush, 50% EX Wall-Bounce & Iron Burst, 100% Super Arts, live Frame Telemetry Meter, and synthesized Web Audio sound.

## 6 Original Fighters & Signature Traits

- **KAZE (Crimson Halberdier)** — Long-reach halberd pokes with **Tip Sweetspot** (+25% crit & extra hitstun at max range).
- **VESPA (Cobalt Twin-Blade)** — Double jump rushdown & **Volt Mark** shock kunai detonations.
- **BRAM (Foundry Hammerer)** — Armored heavy slams, **Forge Heat** empowered guard-crush hammer, quake wave & command throw.
- **LYRA (Jade Fan Tactician)** — Two-hit returning **Jade Boomerang** zoning & instant **Jade Counter** stance.
- **SORA (Lunar Bow-Blade)** — High-velocity **Starlight Arrows**, evasive backstep volley & EX Lunar Pierce wall-bounce.
- **TETSUN (Crimson Chain-Sickle)** — Long-range **Chain Snare** hook pull that yanks foes into devastating close-range cleaves.

### Combat Depth
- **Weapon Clash**: Direct active-hitbox collisions spark a dramatic 12-frame `WEAPON CLASH!` reset with meter gain.
- **High / Low Mixups**: Crouching attacks beat standing guard; jumping overheads beat crouching guard.
- **Just Parry (6f)**: Guarding within 6 frames before impact triggers `JUST PARRY! +8F` (0 damage, +22 meter, gold shockwave).
- **Resource Depth**: Spend 50% meter on **EX Wall-Bounce** specials or defensive **Iron Burst** escape, or save 100% for a **Super Art**.
- **Frame Telemetry & Range Ruler**: Live colored 32-frame Startup/Active/Recovery/Parry meter and real-time ground distance ruler in Training / `BOX` mode.

## Controls

| Action | Player 1 | Player 2 |
| --- | --- | --- |
| Move Left / Right | `A` / `D` | `ArrowLeft` / `ArrowRight` |
| Jump / Crouch | `W` / `S` | `ArrowUp` / `ArrowDown` |
| Dash / Invulnerable Backdash | `E` / `ShiftLeft` (or double-tap) | `O` / `ShiftRight` / `Numpad 0` (or double-tap) |
| Light / Heavy / Special | `F` / `G` / `H` (`G+H` EX) | `J` / `K` / `L` (`K+L` EX, or Numpad `1/2/3`) |
| Throw | `R` | `U` (or `Numpad 4`) |
| Super Art / Active Parry / Burst | `T` (`T+H` Burst) | `I` (`I+L` Burst, or `Numpad 5`) |

## Run it

```sh
node serve.ts
```

Open `http://127.0.0.1:8080` in a desktop browser.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
