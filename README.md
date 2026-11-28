# EDGEHOLD

[![make.fun](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/c/make-minecraft-01?ref=ch0mnr4w)
[![rank](https://make.fun/badge/make-minecraft-01/noorrahmadi92-coder/edgehold/rank.svg)](https://make.fun/c/make-minecraft-01?ref=ch0mnr4w)
[![reward](https://make.fun/badge/make-minecraft-01/noorrahmadi92-coder/edgehold/reward.svg)](https://make.fun/c/make-minecraft-01?ref=ch0mnr4w)

**The island is falling. Build outward.**

EDGEHOLD is a 2D canvas voxel sandbox on a floating sky-island that crumbles at its edges
while you build outward: mine grass, soil, stone, wood, ore and glowstone from the island, bridge
the void with what you dig, and light the three beacon islets before the rim falls away under you.
Every eight seconds a crumble wave cracks the outermost blocks (they split and shake for one wave,
then drop as debris), and the island shrinks from the outside in — bridges you build crumble too,
unless they are stone or glowstone, which you reinforce with. Standing on a beacon and pressing E
lights it; lighting all three wins, and the score counts gems, blocks built and how fast you got
there. Fall into the void and you lose one of three lives; lose all three and the island has taken
you. R restarts from any screen.

Controls: **A/D** or **←/→** walk, **W/Space** jump, **left click** mine, **right click** build,
**1–5** pick a block, **E** light a beacon, **R** restart, **P/Esc** pause, **M** mute.

Play it by serving `game/` with any static server (`node serve.ts` opens
http://localhost:8080), or hand it in with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`,
which writes `out/dossier.json`. Everything the game draws is canvas code and every sound is a
WebAudio oscillator: no images, audio files, libraries, network calls or storage.
