/**
 * Four lush, low-saturation 16-bit martial-arts arena stages with multi-layer depth,
 * perspective floor lines, weather particles, and atmospheric lantern lighting.
 */

import { FLOOR_Y, LOGIC_H, LOGIC_W } from './constants.js';

export const STAGES = [
  {
    id: 'crimson-moon',
    name: 'CRIMSON MOON ROOF',
    subtitle: 'PAGODA EAVES',
    sky: ['#0f1328', '#171d38', '#222645', '#342947'],
  },
  {
    id: 'bamboo-bridge',
    name: 'BAMBOO RAIN BRIDGE',
    subtitle: 'MISTY RAVINE',
    sky: ['#0b171b', '#12262b', '#1b363b', '#26474a'],
  },
  {
    id: 'ember-courtyard',
    name: 'EMBER FORGE HALL',
    subtitle: 'MOLTEN SHRINE',
    sky: ['#160d14', '#26141d', '#3a1d24', '#4d2727'],
  },
  {
    id: 'lantern-wharf',
    name: 'IRON LANTERN WHARF',
    subtitle: 'HARBOR PIER',
    sky: ['#0c1722', '#132636', '#1c3547', '#2b404f'],
  },
];

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawWarmGlow(ctx, x, y, r, colorInner, colorOuter) {
  const g = ctx.createRadialGradient(Math.round(x), Math.round(y), 1, Math.round(x), Math.round(y), r);
  g.addColorStop(0, colorInner);
  g.addColorStop(1, colorOuter);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(Math.round(x), Math.round(y), r, 0, Math.PI * 2);
  ctx.fill();
}

function drawBandedSky(ctx, colors) {
  const bands = [0, 38, 76, 114, FLOOR_Y];
  for (let i = 0; i < colors.length; i++) {
    px(ctx, 0, bands[i], LOGIC_W, bands[i + 1] - bands[i], colors[i]);
    if (i > 0) {
      for (let x = 0; x < LOGIC_W; x += 4) {
        px(ctx, x, bands[i] - 2, 2, 1, colors[i]);
        px(ctx, x + 2, bands[i] - 1, 2, 1, colors[i]);
        px(ctx, x + 2, bands[i], 2, 1, colors[i - 1]);
      }
    }
  }
}

function drawPerspectiveFloor(ctx, topEdge, bodyColor, lightTile, darkTile, lineColor) {
  px(ctx, 0, FLOOR_Y, LOGIC_W, 2, topEdge);
  px(ctx, 0, FLOOR_Y + 2, LOGIC_W, LOGIC_H - FLOOR_Y - 2, bodyColor);
  px(ctx, 0, FLOOR_Y + 2, LOGIC_W, 5, lightTile);
  px(ctx, 0, FLOOR_Y + 7, LOGIC_W, 1, darkTile);
  px(ctx, 0, FLOOR_Y + 14, LOGIC_W, 1, darkTile);
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 1;
  for (let i = -7; i <= 7; i++) {
    const topX = 160 + i * 24;
    const botX = 160 + i * 38;
    ctx.beginPath();
    ctx.moveTo(Math.round(topX) + 0.5, FLOOR_Y + 2);
    ctx.lineTo(Math.round(botX) + 0.5, LOGIC_H);
    ctx.stroke();
  }
}

function drawCrimsonMoon(ctx, tick) {
  const stars = [[28, 22], [62, 30], [95, 16], [142, 26], [268, 18], [294, 34], [186, 15], [122, 34]];
  for (let i = 0; i < stars.length; i++) {
    const [sx, sy] = stars[i];
    px(ctx, sx, sy, 1, 1, (Math.floor(tick / 20 + i) % 3) === 0 ? '#c8d4f5' : '#58628a');
  }

  const mx = 224;
  const my = 56;
  for (let dy = -30; dy <= 30; dy++) {
    for (let dx = -30; dx <= 30; dx++) {
      const d = dx * dx + dy * dy;
      if (d <= 900 && d > 676) {
        if ((dx + dy) % 2 === 0) px(ctx, mx + dx, my + dy, 1, 1, '#4a233b');
      } else if (d <= 676) {
        let col = '#8f3045';
        if (d < 460 && dx < 9 && dy < 7) col = '#b34256';
        if ((dx + 7) * (dx + 7) + (dy - 4) * (dy - 4) < 36) col = '#752538';
        if ((dx - 8) * (dx - 8) + (dy + 6) * (dy + 6) < 20) col = '#752538';
        px(ctx, mx + dx, my + dy, 1, 1, col);
      }
    }
  }

  const cloudDrift = Math.round((tick * 0.12) % 360) - 40;
  for (const [cx, cy, cw] of [[cloudDrift, 62, 54], [(cloudDrift + 165) % 360 - 40, 44, 44], [190, 72, 62]]) {
    px(ctx, cx, cy, cw, 5, '#1e223d');
    px(ctx, cx + 6, cy - 2, cw - 12, 3, '#262b4a');
  }

  ctx.fillStyle = '#14182e';
  ctx.beginPath();
  ctx.moveTo(0, FLOOR_Y);
  ctx.lineTo(0, 122);
  ctx.lineTo(36, 98);
  ctx.lineTo(74, 118);
  ctx.lineTo(126, 90);
  ctx.lineTo(172, 114);
  ctx.lineTo(222, 96);
  ctx.lineTo(276, 112);
  ctx.lineTo(320, 100);
  ctx.lineTo(320, FLOOR_Y);
  ctx.closePath();
  ctx.fill();

  for (const [px0, baseH] of [[32, 76], [268, 92]]) {
    px(ctx, px0 + 12, baseH - 12, 2, 12, '#101324');
    for (let t = 0; t < 3; t++) {
      const ty = baseH + t * 18;
      const tw = 22 + t * 6;
      const tx = px0 + 13 - Math.floor(tw / 2);
      px(ctx, tx - 5, ty, tw + 10, 4, '#111426');
      px(ctx, tx - 7, ty - 1, 4, 2, '#1d223d');
      px(ctx, tx + tw + 3, ty - 1, 4, 2, '#1d223d');
      px(ctx, tx, ty + 4, tw, 14, '#15182d');
      px(ctx, tx + 4, ty + 7, 3, 5, '#c9823c');
      px(ctx, tx + tw - 7, ty + 7, 3, 5, '#c9823c');
    }
  }

  px(ctx, 0, FLOOR_Y - 14, LOGIC_W, 2, '#2e2b42');
  px(ctx, 0, FLOOR_Y - 6, LOGIC_W, 2, '#222033');
  for (let x = 18; x < LOGIC_W; x += 36) px(ctx, x, FLOOR_Y - 16, 3, 16, '#28263b');

  for (const lx of [54, 160, 266]) {
    drawWarmGlow(ctx, lx, FLOOR_Y - 28, 20, 'rgba(255, 190, 88, 0.24)', 'rgba(255, 140, 48, 0)');
    px(ctx, lx - 1, FLOOR_Y - 34, 3, 34, '#242236');
    px(ctx, lx - 6, FLOOR_Y - 36, 13, 3, '#393652');
    px(ctx, lx - 4, FLOOR_Y - 33, 9, 10, '#171524');
    const glow = (Math.floor(tick / 14 + lx) % 2) === 0 ? '#f0a946' : '#d98e34';
    px(ctx, lx - 2, FLOOR_Y - 31, 5, 6, glow);
    px(ctx, lx - 1, FLOOR_Y - 30, 3, 4, '#fff0b3');
    ctx.fillStyle = 'rgba(240, 169, 70, 0.13)';
    ctx.fillRect(lx - 14, FLOOR_Y + 2, 28, 8);
  }

  for (let i = 0; i < 14; i++) {
    const bx = (i * 29 + tick * 0.55) % LOGIC_W;
    const by = 46 + ((i * 19 + tick * 0.28 + Math.sin(tick * 0.05 + i) * 4) % 102);
    px(ctx, bx, by, 2, 1, i % 2 === 0 ? '#b85478' : '#7a3450');
  }

  drawPerspectiveFloor(ctx, '#565978', '#202234', '#292c42', '#171826', '#2f334d');
}

function drawBambooBridge(ctx, tick) {
  // Soft pale crescent moon behind mist
  for (let dy = -16; dy <= 16; dy++) {
    for (let dx = -16; dx <= 16; dx++) {
      if (dx * dx + dy * dy <= 256 && (dx - 6) * (dx - 6) + (dy + 2) * (dy + 2) > 196) {
        px(ctx, 94 + dx, 50 + dy, 1, 1, '#a9cfd1');
      }
    }
  }

  // Tall layered bamboo grove stalks with segment joints and leaves
  const farStalks = [16, 38, 66, 108, 152, 202, 248, 280, 304];
  for (let i = 0; i < farStalks.length; i++) {
    const sx = farStalks[i];
    const col = i % 2 === 0 ? '#11292c' : '#173638';
    px(ctx, sx, 30, 4, FLOOR_Y - 30, col);
    for (let y = 40; y < FLOOR_Y; y += 16) {
      px(ctx, sx - 1, y, 6, 1, '#0b1c1f');
      if ((y + i * 7) % 32 === 0) {
        px(ctx, sx + 4, y - 2, 7, 2, '#1d4542');
        px(ctx, sx - 6, y - 4, 6, 2, '#173836');
      }
    }
  }

  // Shimmering mist band above stream
  ctx.fillStyle = 'rgba(130, 195, 196, 0.09)';
  ctx.fillRect(0, FLOOR_Y - 32, LOGIC_W, 18);

  // Lacquered vermilion wooden bridge balustrade (muted dark crimson so sprites pop)
  px(ctx, 0, FLOOR_Y - 19, LOGIC_W, 3, '#4f2228');
  px(ctx, 0, FLOOR_Y - 19, LOGIC_W, 1, '#75343c');
  px(ctx, 0, FLOOR_Y - 9, LOGIC_W, 2, '#3b191e');
  for (let x = 22; x < LOGIC_W; x += 46) {
    px(ctx, x, FLOOR_Y - 22, 4, 22, '#471e24');
    px(ctx, x - 1, FLOOR_Y - 24, 6, 3, '#8f6c38');
  }

  // Warm hanging paper lanterns on bridge posts
  for (const lx of [68, 252]) {
    drawWarmGlow(ctx, lx + 2, FLOOR_Y - 34, 24, 'rgba(255, 202, 102, 0.26)', 'rgba(255, 150, 52, 0)');
    px(ctx, lx + 1, FLOOR_Y - 44, 2, 24, '#2c181c');
    px(ctx, lx - 3, FLOOR_Y - 40, 10, 12, '#171014');
    const col = (Math.floor(tick / 12 + lx) % 2) === 0 ? '#f7b852' : '#de9738';
    px(ctx, lx - 2, FLOOR_Y - 38, 8, 8, col);
    px(ctx, lx, FLOOR_Y - 37, 4, 6, '#fff2bd');
    ctx.fillStyle = 'rgba(247, 184, 82, 0.14)';
    ctx.fillRect(lx - 14, FLOOR_Y + 2, 32, 8);
  }

  // Crisp diagonal rain streaks falling smoothly across bamboo ravine
  ctx.fillStyle = 'rgba(165, 225, 232, 0.28)';
  for (let i = 0; i < 26; i++) {
    const rx = (i * 19 + tick * 2.2) % LOGIC_W;
    const ry = (i * 23 + tick * 4.2) % FLOOR_Y;
    ctx.fillRect(Math.round(rx), Math.round(ry), 1, 5);
  }

  drawPerspectiveFloor(ctx, '#6e5246', '#241c1a', '#302522', '#171210', '#3d2e2a');
}

function drawLanternWharf(ctx, tick) {
  px(ctx, 0, 118, LOGIC_W, 20, '#253d4d');
  px(ctx, 184, 106, 86, 16, '#12202b');
  px(ctx, 198, 72, 2, 36, '#12202b');
  px(ctx, 240, 78, 2, 30, '#12202b');
  px(ctx, 200, 76, 20, 24, '#182b38');
  px(ctx, 242, 82, 16, 20, '#182b38');
  for (let y = 80; y < 98; y += 5) {
    px(ctx, 200, y, 20, 1, '#101d26');
    px(ctx, 242, y + 2, 16, 1, '#101d26');
  }

  px(ctx, 14, 88, 68, 42, '#101c26');
  px(ctx, 10, 84, 76, 5, '#192a38');
  px(ctx, 98, 62, 4, 68, '#13222e');
  px(ctx, 84, 62, 52, 3, '#13222e');
  px(ctx, 126, 65, 1, 24, '#243c4f');

  px(ctx, 0, FLOOR_Y - 18, LOGIC_W, 18, '#132836');
  for (let y = FLOOR_Y - 16; y < FLOOR_Y; y += 4) {
    for (let x = 8; x < LOGIC_W; x += 28) {
      const shift = Math.round(Math.sin(tick * 0.05 + x + y) * 3);
      px(ctx, x + shift, y, 11, 1, '#26465c');
    }
  }

  for (const lx of [46, 134, 224, 290]) {
    px(ctx, lx, FLOOR_Y - 46, 2, 46, '#1c2b36');
    px(ctx, lx - 3, FLOOR_Y - 48, 8, 3, '#2d404f');
    px(ctx, lx - 3, FLOOR_Y - 45, 8, 9, '#0f1820');
    const c = (Math.floor(tick / 11 + lx) % 2) === 0 ? '#f5b349' : '#d99332';
    px(ctx, lx - 1, FLOOR_Y - 43, 4, 5, c);
    px(ctx, lx, FLOOR_Y - 42, 2, 3, '#fff1b8');
    for (let ry = 0; ry < 14; ry += 3) {
      const rw = 8 - Math.floor(ry / 3);
      const rx = lx - Math.floor(rw / 2) + Math.round(Math.sin(tick * 0.08 + ry) * 1.5);
      ctx.fillStyle = 'rgba(245, 179, 73, 0.35)';
      ctx.fillRect(rx, FLOOR_Y - 16 + ry, rw, 1);
    }
  }

  for (const bx of [26, 296]) {
    px(ctx, bx, FLOOR_Y - 9, 7, 9, '#2c2930');
    px(ctx, bx - 1, FLOOR_Y - 10, 9, 2, '#4a4552');
  }

  drawPerspectiveFloor(ctx, '#735a48', '#29201b', '#362a23', '#1a1411', '#42332a');
}

function drawEmberCourtyard(ctx, tick) {
  px(ctx, 0, 74, LOGIC_W, FLOOR_Y - 74, '#211319');
  px(ctx, 112, 66, 96, FLOOR_Y - 66, '#140b0f');
  for (const fx of [138, 176]) {
    px(ctx, fx, 70, 6, FLOOR_Y - 70, '#7a251c');
    px(ctx, fx + 1, 70, 4, FLOOR_Y - 70, '#bf4624');
    const pulseY = 70 + ((tick * 2 + fx) % 68);
    px(ctx, fx + 2, pulseY, 2, 10, '#f7b148');
  }

  for (const cx of [38, 102, 206, 270]) {
    px(ctx, cx, 56, 14, FLOOR_Y - 56, '#2e1d24');
    px(ctx, cx + 2, 56, 3, FLOOR_Y - 56, '#402932');
    px(ctx, cx - 2, 54, 18, 5, '#4a313a');
    px(ctx, cx - 2, FLOOR_Y - 8, 18, 8, '#3b262e');
  }

  for (const bx of [76, 244]) {
    drawWarmGlow(ctx, bx, FLOOR_Y - 26, 28, 'rgba(255, 164, 68, 0.28)', 'rgba(220, 68, 24, 0)');
    px(ctx, bx - 9, FLOOR_Y - 18, 18, 18, '#302429');
    px(ctx, bx - 11, FLOOR_Y - 22, 22, 5, '#47363d');
    const fh = 7 + (Math.floor(tick / 5 + bx) % 4);
    px(ctx, bx - 6, FLOOR_Y - 22 - fh, 12, fh, '#c94c22');
    px(ctx, bx - 4, FLOOR_Y - 20 - fh, 8, fh - 1, '#f29b38');
    px(ctx, bx - 2, FLOOR_Y - 18 - fh, 4, Math.max(2, fh - 3), '#fff0a6');
    ctx.fillStyle = 'rgba(242, 155, 56, 0.14)';
    ctx.fillRect(bx - 18, FLOOR_Y + 2, 36, 9);
  }

  for (let i = 0; i < 14; i++) {
    const ex = 40 + ((i * 21 + Math.round(Math.sin(tick * 0.05 + i) * 7)) % 240);
    const ey = FLOOR_Y - 18 - ((tick * 0.55 + i * 19) % 104);
    px(ctx, ex, ey, i % 3 === 0 ? 2 : 1, 1, i % 2 === 0 ? '#f08a35' : '#ffe17a');
  }

  drawPerspectiveFloor(ctx, '#665056', '#261e22', '#33282e', '#171115', '#3e3138');
}

export function drawStage(ctx, stageIndex, tick) {
  const stage = STAGES[stageIndex % STAGES.length] ?? STAGES[0];
  drawBandedSky(ctx, stage.sky);
  if (stage.id === 'crimson-moon') drawCrimsonMoon(ctx, tick);
  else if (stage.id === 'bamboo-bridge') drawBambooBridge(ctx, tick);
  else if (stage.id === 'lantern-wharf') drawLanternWharf(ctx, tick);
  else drawEmberCourtyard(ctx, tick);

  px(ctx, 16, FLOOR_Y - 2, 4, 2, '#9988a8');
  px(ctx, LOGIC_W - 20, FLOOR_Y - 2, 4, 2, '#9988a8');
}
