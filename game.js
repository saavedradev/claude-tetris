'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

// ---- Skins: cada una define paleta y función de dibujo de un bloque ----
// draw(ctx, x, y, size, color): x/y en píxeles (esquina superior izquierda de la celda)

function roundedRectPath(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

// Pixel art: cada color genera una vez un "tile" con textura de cuadrícula 4×4
const pixelTiles = new Map();
function pixelTile(color, size) {
  const key = color + size;
  if (pixelTiles.has(key)) return pixelTiles.get(key);
  const tile = document.createElement('canvas');
  tile.width = tile.height = size;
  const t = tile.getContext('2d');
  const cell = Math.floor((size - 2) / 4);
  t.fillStyle = color;
  t.fillRect(1, 1, size - 2, size - 2);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      t.fillStyle = (i + j) % 2 === 0 ? 'rgba(0,0,0,0.15)' : 'rgba(255,255,255,0.12)';
      t.fillRect(1 + i * cell, 1 + j * cell, cell, cell);
    }
  }
  t.strokeStyle = 'rgba(0,0,0,0.35)';
  t.lineWidth = 1;
  t.strokeRect(1.5, 1.5, size - 3, size - 3);
  pixelTiles.set(key, tile);
  return tile;
}

const SKINS = {
  retro: {
    label: 'Retro',
    colors: [null, '#4dd0e1', '#ffd54f', '#f06292', '#81c784', '#e57373', '#9c27b0', '#ffb74d'],
    boardBg: null,
    draw(c, x, y, s, color) {
      c.fillStyle = color;
      c.fillRect(x + 1, y + 1, s - 2, s - 2);
      // highlight
      c.fillStyle = themeColors.highlight;
      c.fillRect(x + 1, y + 1, s - 2, 4);
      // contorno (solo visible en modo claro para dar contraste sobre fondo blanco)
      c.strokeStyle = themeColors.outline;
      c.lineWidth = 1;
      c.strokeRect(x + 1.5, y + 1.5, s - 3, s - 3);
    },
  },
  neon: {
    label: 'Neon',
    colors: [null, '#00e5ff', '#ffea00', '#ff2bd6', '#39ff14', '#ff1744', '#b388ff', '#ff9100'],
    boardBg: '#000000',
    draw(c, x, y, s, color) {
      c.shadowColor = color;
      c.shadowBlur = 12;
      c.fillStyle = color;
      c.fillRect(x + 2, y + 2, s - 4, s - 4);
      c.shadowBlur = 0;
      c.strokeStyle = 'rgba(255,255,255,0.5)';
      c.lineWidth = 1;
      c.strokeRect(x + 2.5, y + 2.5, s - 5, s - 5);
    },
  },
  pastel: {
    label: 'Pastel',
    colors: [null, '#a8e6ef', '#fff3a3', '#f8bbd9', '#c5eec7', '#ffc4c4', '#d6bfff', '#ffd9a8'],
    boardBg: null,
    draw(c, x, y, s, color) {
      roundedRectPath(c, x + 2, y + 2, s - 4, s - 4, s * 0.3);
      c.fillStyle = color;
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.7)';
      c.lineWidth = 2;
      c.stroke();
    },
  },
  pixel: {
    label: 'Pixel art',
    colors: [null, '#4dd0e1', '#ffd54f', '#f06292', '#81c784', '#e57373', '#9c27b0', '#ffb74d'],
    boardBg: null,
    draw(c, x, y, s, color) {
      c.drawImage(pixelTile(color, s), x, y, s, s);
    },
  },
};

const SKIN_KEY = 'tetris-skin';
let skin = SKINS.retro;

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
];

const LINE_SCORES = [0, 100, 300, 500, 800];

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');
const themeToggle = document.getElementById('theme-toggle');
const themeLabel = document.getElementById('theme-label');
const skinSelect = document.getElementById('skin-select');

const THEME_KEY = 'tetris-theme';
// Colores del canvas leídos de las variables CSS; se actualizan al cambiar de tema
const themeColors = { grid: '#22222e', highlight: 'rgba(255,255,255,0.12)', outline: 'rgba(0,0,0,0)', ghostAlpha: 0.2 };

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function randomPiece() {
  const type = Math.floor(Math.random() * 7) + 1;
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      return;
    }
  }
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (cleared) {
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 90);
    updateHUD();
  }
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  merge();
  clearLines();
  spawn();
}

function spawn() {
  current = next;
  next = randomPiece();
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  context.globalAlpha = alpha ?? 1;
  skin.draw(context, x * size, y * size, size, skin.colors[colorIndex]);
  context.globalAlpha = 1;
}

function drawGrid() {
  ctx.strokeStyle = themeColors.grid;
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, themeColors.ghostAlpha);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
}

function loadTheme() {
  try {
    return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function applyTheme(theme) {
  const light = theme === 'light';
  if (light) document.documentElement.dataset.theme = 'light';
  else delete document.documentElement.dataset.theme;

  const css = getComputedStyle(document.documentElement);
  themeColors.grid = css.getPropertyValue('--grid').trim();
  themeColors.highlight = css.getPropertyValue('--block-highlight').trim();
  themeColors.outline = css.getPropertyValue('--block-outline').trim();
  themeColors.ghostAlpha = light ? 0.3 : 0.2;

  themeToggle.setAttribute('aria-checked', String(light));
  themeLabel.textContent = light ? 'Claro' : 'Oscuro';
  try { localStorage.setItem(THEME_KEY, theme); } catch { /* sin persistencia */ }

  // Redibujar aunque el bucle esté detenido (pausa / game over)
  if (current) draw();
  if (next) drawNext();
}

function toggleTheme() {
  applyTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
}

function loadSkin() {
  try {
    const saved = localStorage.getItem(SKIN_KEY);
    return saved in SKINS ? saved : 'retro';
  } catch {
    return 'retro';
  }
}

function applySkin(name) {
  const key = name in SKINS ? name : 'retro';
  skin = SKINS[key];
  canvas.style.background = skin.boardBg || '';
  nextCanvas.style.background = skin.boardBg || '';
  skinSelect.value = key;
  try { localStorage.setItem(SKIN_KEY, key); } catch { /* sin persistencia */ }

  // Redibujar aunque el bucle esté detenido (pausa / game over)
  if (current) draw();
  if (next) drawNext();
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  overlay.classList.remove('hidden');
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  if (!paused) {
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    overlayTitle.textContent = 'PAUSA';
    overlayScore.textContent = '';
    overlay.classList.remove('hidden');
  }
}

function loop(ts) {
  const dt = ts - lastTime;
  lastTime = ts;
  dropAccum += dt;
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
    } else {
      lockPiece();
    }
  }
  draw();
  animId = requestAnimationFrame(loop);
}

function init() {
  board = createBoard();
  score = 0;
  lines = 0;
  level = 1;
  paused = false;
  gameOver = false;
  dropInterval = 1000;
  dropAccum = 0;
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (e.code === 'KeyP') { togglePause(); return; }
  if (e.code === 'KeyT') { toggleTheme(); return; }
  if (paused || gameOver) return;
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) current.x--;
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) current.x++;
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      tryRotate();
      break;
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
  }
  updateHUD();
});

restartBtn.addEventListener('click', init);
themeToggle.addEventListener('click', () => {
  toggleTheme();
  themeToggle.blur(); // evita que Space/Enter vuelvan a activar el switch
});

skinSelect.addEventListener('change', () => {
  applySkin(skinSelect.value);
  skinSelect.blur(); // evita que las flechas cambien la opción y no muevan la pieza
});

applyTheme(loadTheme());
applySkin(loadSkin());
requestAnimationFrame(() => document.documentElement.classList.add('theme-ready'));
init();
