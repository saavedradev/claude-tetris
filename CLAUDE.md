# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Vanilla JavaScript Tetris with no dependencies or build process. Single HTML file opens directly in a browser or via any static server.

## Running the game

**Fastest:** Open `index.html` directly in a browser (file:// protocol works).

**Local server (recommended for cross-origin / localStorage features):**
```bash
python3 -m http.server 8000
# or: npx serve .
# then open http://localhost:8000
```

## Code Architecture

### Game state model

State lives in module-level variables in `game.js`:
- `board`: 2D array (ROWS × COLS), each cell is `0` (empty) or a color index (1–7)
- `current`: active piece object `{ type, shape, x, y }`
- `next`: upcoming piece
- `score, lines, level, paused, gameOver`: game metadata
- `dropAccum, dropInterval`: delta-time accumulation for gravity

### Piece representation

Pieces are 4×4 matrices where non-zero values mark filled cells and encode color (1–7):

```javascript
// I-piece (cyan)
[[0,0,0,0], [1,1,1,1], [0,0,0,0], [0,0,0,0]]
// O-piece (yellow)
[[2,2], [2,2]]
// etc.
```

Position is top-left anchor: `shape[r][c]` maps to board cell `[current.y + r][current.x + c]`.

### Game loop

```javascript
loop(timestamp)
  ├─ delta = timestamp - lastTime
  ├─ dropAccum += delta
  ├─ if dropAccum ≥ dropInterval
  │    ├─ try move piece down (or lock if collision)
  │    └─ dropAccum = 0
  ├─ draw() [renders grid, board, ghost, current piece]
  └─ requestAnimationFrame(loop)  [60 FPS]
```

Piece drops via gravity every N ms (controlled by level). Soft/hard drops and rotations happen immediately on keydown and trigger collision checks.

### Collision detection (`collide`)

For a given shape at position (ox, oy), check every non-zero cell:
- Out of bounds (x < 0, x ≥ COLS, y ≥ ROWS) → collision
- Board cell occupied (board[ny][nx] != 0) → collision
- Otherwise no collision

Used by movement, rotation, and gravity to determine legality.

### Rotation & wall kicks (`tryRotate`)

1. Rotate shape 90° clockwise (matrix transpose + row reverse)
2. Try offsets `[0, -1, +1, -2, +2]` to find a legal position
3. If any offset clears collisions, apply it; otherwise rotation fails

Allows rotating tight against walls.

### Line clearing (`clearLines`)

Scan board bottom→top. For each complete row:
- Remove row from board array
- Insert empty row at top
- Update score (multiplied by level) and increment line counter
- Level up every 10 lines, speed up drop interval

### Ghost piece

Shows predicted final Y position (`ghostY`) by stepping down until collision. Rendered at 20% opacity.

### Hard/soft drops

- **Soft drop** (↓): move down 1 cell, +1 point
- **Hard drop** (Space): jump to ghostY, +2 points per cell fallen

### Theme (light/dark)

- Colors live in CSS custom properties: `:root` = dark (default), `[data-theme="light"]` = light override.
- `applyTheme(theme)` sets `data-theme` on `<html>`, caches canvas colors (`--grid`, `--block-highlight`, `--block-outline`) in `themeColors`, persists to `localStorage` (`tetris-theme`) and redraws both canvases (needed when the loop is stopped by pause/game over).
- Toggled by the `#theme-toggle` switch in the side panel or the `T` key.

## File responsibilities

| File | Role |
| --- | --- |
| **index.html** | DOM structure: canvas for board, preview canvas, score/lines/level display, pause/game-over overlay |
| **style.css** | Dark arcade theme, flexbox layout, overlay backdrop-filter blur |
| **game.js** | All game logic: piece spawning, collisions, line clearing, scoring, input handling, canvas rendering |

## Customization points

Edit constants in `game.js`:

| Name | Default | Purpose |
| --- | --- | --- |
| `COLS`, `ROWS` | 10, 20 | Board dimensions (adjust canvas width/height in HTML too) |
| `BLOCK` | 30 | Cell size in pixels |
| `SKINS` | retro / neon / pastel / pixel | Per-skin `colors` (1–7) and `draw(ctx, x, y, size, color)` for each block |
| `LINE_SCORES` | [0, 100, 300, 500, 800] | Points for 1/2/3/4 lines |
| `dropInterval` (initial) | 1000 | Starting fall speed (ms); scales as `max(100, 1000 − (level − 1) × 90)` |

**Important:** If changing `COLS`, `ROWS`, or `BLOCK`, update canvas width/height in `index.html`:
```html
<canvas id="board" width="300" height="600"></canvas>
```
should be `COLS*BLOCK` by `ROWS*BLOCK`.

## Design notes

- **No external state.** Everything in module scope, no classes or frameworks.
- **Collision is pure.** `collide()` takes shape + position, queries board without side effects.
- **Render is last.** Logic updates board/piece state first, then `draw()` visualizes once per frame.
- **Input is synchronous.** Keydown immediately applies moves (if legal), then next frame renders.
- **Scoring.** Hard drop and soft drop add points; line clears multiply by level.

## Testing the game

1. Open in browser
2. Play a few rounds: spawn, rotate (test wall kicks), move, drop, clear lines
3. Verify pause (P key) and restart work
4. Check that level increases every 10 lines and speed increases
5. Test hard/soft drop scoring by watching score change
