# RUNOBICIE

*[Polska wersja](README.pl.md)*

1v1 wizard duels against a bot, in a comic-book, ink-outlined style. You cast spells by drawing runes with your mouse. Built with Three.js and no external assets: every texture, model and sound is generated in code.

**Play it in your browser: https://xmichsenx.github.io/runobicie/** (desktop with a mouse, WebGL 2)

## Controls

| Input | Action |
|---|---|
| Mouse | Aim |
| Hold RMB | Draw a rune (the crosshair stays put), release to cast |
| WASD / Space / Shift | Move / jump / dash (2 charges) |
| M / N | Toggle music / mute everything |
| Esc | Pause and sound options |

## Spells

The more accurate the rune, the more damage it deals. At 93% and above it is a critical hit.

| Rune | Spell | Effect |
|---|---|---|
| Line | Spark | Fast, cheap projectile |
| V | Disarm | Interrupts and blocks spells for 1.8 s |
| Λ | Ice Lance | Slows for 3 s |
| Triangle | Fireball | Explodes and burns |
| Z | Lightning | Hits instantly |
| Circle | Shield | Blocks, reflects projectiles right after casting |
| S | Heal | Restores 30 HP over 2.5 s |
| Spiral | Singularity | Black hole that pulls in and crushes |

The bot draws its runes in the air too, so you can read what is coming and react.

## Language and sound

The game starts in English. Switch to Polish with the EN / PL buttons in the menu. Master, music and effects volume are set separately, in the menu or on the pause screen.

## Running locally

```sh
npm install
npm run dev     # http://localhost:5188
npm run build   # a single dist/index.html that also works by double-clicking it
npm test        # rune recognition accuracy
```

Every push to `main` publishes the game to GitHub Pages.

## Where to change things

- `src/spells.js`: damage, mana costs, cooldowns
- `src/bot.js`: opponents and difficulty
- `src/i18n.js`: all text, in English and Polish
- `src/shapes.js`: rune shapes and recognition
- `src/arena.js`: arena layout
- `src/ink.js`, `src/pipeline.js`: visual style
- `test/harness.js`: drives the game step by step from the browser console (dev mode)
