# The Keeper's Last Watch

A one-room escape game. The storm door of the lighthouse keeper's cabin has
slammed shut behind you, sealed by three locks: an iron chain, a keypad, and
the keeper's deadbolt. Everything you need is hidden in plain sight.

- Search the room with the mouse (or Tab through the hotspots and press Enter).
- The keypad code is counted off the room itself: the books on the shelf,
  the bright stars in the window, the red stripes on the painting.
- The safe's symbol dial follows the tide chart on the wall.
- Keys are where a keeper would leave them. The inventory bar keeps track.
- Press H for a hint. Escape before dawn, ideally without one.

Static files, no network, no build step: serve `game/` with any static HTTP
server and open `game/index.html` in a desktop browser. Sound is procedural
WebAudio; all art is drawn in code on a canvas.

`main.ts` (Node 22) hands the entry in: it copies `game/` and `screenshots/`
to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with
`buildDossier` from `vendor/makefun-game.ts`.

MIT licensed. Original idea, art, sounds and names.
