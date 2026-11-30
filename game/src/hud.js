/**
 * Crisp 5x7 arcade bitmap font and fighting HUD:
 * - 16x16 fighter portraits framing top health bars, Guard gauge, Lantern round pips, 50%/100% EX-Super meters
 * - Live move name & frame-advantage indicator, 32-frame colored Frame Telemetry Meter, ground distance ruler
 * - Classic Arcade 6-Fighter Select screen (2x3 portrait grid flanked by dual full-body stance previews)
 */

import { EX_COST, FLOOR_Y, GAME_STATE, LOGIC_H, LOGIC_W, MAX_GUARD, MAX_METER, MODE } from './constants.js';
import { drawFighter } from './fighterRenderer.js';
import { getPortraitSprite } from './pixelSprites.js';
import { ROSTER } from './roster.js';
import { STAGES } from './stages.js';

const FONT_4X6 = {
  A: [6, 9, 9, 15, 9, 9], B: [14, 9, 14, 9, 9, 14], C: [7, 8, 8, 8, 8, 7], D: [14, 9, 9, 9, 9, 14],
  E: [15, 8, 14, 8, 8, 15], F: [15, 8, 14, 8, 8, 8], G: [7, 8, 8, 11, 9, 7], H: [9, 9, 15, 9, 9, 9],
  I: [14, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 10, 4], K: [9, 10, 12, 10, 9, 9], L: [8, 8, 8, 8, 8, 15],
  M: [9, 15, 15, 9, 9, 9], N: [9, 13, 15, 11, 9, 9], O: [6, 9, 9, 9, 9, 6], P: [14, 9, 14, 8, 8, 8],
  Q: [6, 9, 9, 11, 10, 5], R: [14, 9, 14, 10, 9, 9], S: [7, 8, 6, 1, 1, 14], T: [15, 4, 4, 4, 4, 4],
  U: [9, 9, 9, 9, 9, 6], V: [9, 9, 9, 9, 6, 6], W: [9, 9, 9, 15, 15, 9], X: [9, 9, 6, 6, 9, 9],
  Y: [9, 9, 6, 4, 4, 4], Z: [15, 1, 2, 4, 8, 15],
  '0': [6, 9, 11, 13, 9, 6], '1': [4, 12, 4, 4, 4, 14], '2': [14, 1, 6, 8, 8, 15], '3': [14, 1, 6, 1, 1, 14],
  '4': [9, 9, 15, 1, 1, 1], '5': [15, 8, 14, 1, 1, 14], '6': [7, 8, 14, 9, 9, 6], '7': [15, 1, 2, 4, 4, 4],
  '8': [6, 9, 6, 9, 9, 6], '9': [6, 9, 7, 1, 1, 14],
  '!': [4, 4, 4, 4, 0, 4], '.': [0, 0, 0, 0, 0, 4], ':': [0, 4, 0, 0, 4, 0], '-': [0, 0, 15, 0, 0, 0],
  '+': [0, 4, 14, 4, 0, 0], '/': [1, 1, 2, 4, 8, 8], '&': [6, 9, 6, 10, 9, 7], '%': [9, 1, 2, 4, 8, 9],
  '<': [2, 4, 8, 4, 2, 0], '>': [8, 4, 2, 4, 8, 0], '[': [12, 8, 8, 8, 8, 12], ']': [6, 2, 2, 2, 2, 6],
  '|': [4, 4, 4, 4, 4, 4], ',': [0, 0, 0, 0, 4, 8], '·': [0, 0, 4, 0, 0, 0], '(': [2, 4, 4, 4, 4, 2],
  ')': [8, 4, 4, 4, 4, 8], '=': [0, 15, 0, 15, 0, 0], ' ': [0, 0, 0, 0, 0, 0],
};

const TAPE_COLORS = {
  idle: '#24273a',
  startup: '#5ce8ff',
  active: '#ff5247',
  recovery: '#4f6ef7',
  hitstun: '#ffa63b',
  block: '#78d8ff',
  parry: '#ffe159',
};

export function measurePixelText(text, scale = 1) {
  const s = String(text).toUpperCase();
  if (s.length === 0) return 0;
  return s.length * 5 * scale - scale;
}

export function drawPixelText(ctx, text, x, y, color = '#ffffff', scale = 1, align = 'left', shadow = '#0b0a12') {
  const s = String(text).toUpperCase();
  const totalW = measurePixelText(s, scale);
  let startX = Math.round(x);
  if (align === 'center') startX = Math.round(x - totalW / 2);
  else if (align === 'right') startX = Math.round(x - totalW);
  const startY = Math.round(y);

  const renderPass = (ox, oy, col) => {
    ctx.fillStyle = col;
    for (let i = 0; i < s.length; i++) {
      const glyph = FONT_4X6[s[i]] || FONT_4X6[' '];
      const gx = startX + i * 5 * scale + ox;
      for (let r = 0; r < 6; r++) {
        const row = glyph[r];
        if (!row) continue;
        for (let c = 0; c < 4; c++) {
          if ((row >> (3 - c)) & 1) {
            ctx.fillRect(gx + c * scale, startY + r * scale + oy, scale, scale);
          }
        }
      }
    }
  };

  if (shadow) renderPass(scale, scale, shadow);
  renderPass(0, 0, color);
}

export function drawButton(ctx, rect, label, active, hovered, accent = '#f0b849') {
  const { x, y, w, h } = rect;
  ctx.fillStyle = '#090a12';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = active ? '#38243d' : hovered ? '#272a42' : '#161826';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = active || hovered ? accent : '#4d5270';
  ctx.fillRect(x, y, w, 1);
  ctx.fillRect(x, y + h - 1, w, 1);
  ctx.fillRect(x, y, 1, h);
  ctx.fillRect(x + w - 1, y, 1, h);
  drawPixelText(ctx, label, x + w / 2, y + Math.floor((h - 6) / 2), active || hovered ? '#fff5dc' : '#d2cce0', 1, 'center');
}

export function pointInRect(px, py, rect) {
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

function drawLanternPip(ctx, x, y, lit) {
  ctx.fillStyle = '#0c0d14';
  ctx.fillRect(x - 1, y - 1, 7, 8);
  ctx.fillStyle = lit ? '#ffaa3b' : '#262938';
  ctx.fillRect(x, y + 1, 5, 4);
  ctx.fillStyle = lit ? '#fff2b2' : '#3a3e54';
  ctx.fillRect(x + 1, y + 2, 3, 2);
  ctx.fillStyle = '#857f96';
  ctx.fillRect(x + 1, y, 3, 1);
  ctx.fillRect(x + 1, y + 5, 3, 1);
}

export function getCombatHudButtons() {
  return {
    boxes: { x: 229, y: 168, w: 26, h: 10 },
    mute: { x: 258, y: 168, w: 28, h: 10 },
    menu: { x: 289, y: 168, w: 26, h: 10 },
  };
}

function drawFrameTelemetryBar(ctx, match) {
  // Ground spacing ruler line (text sits cleanly inside the telemetry panel so it never collides with bottom meters)
  const x1 = Math.round(Math.min(match.p1.x, match.p2.x));
  const x2 = Math.round(Math.max(match.p1.x, match.p2.x));
  const dist = Math.max(0, x2 - x1);
  if (dist > 28) {
    const ry = FLOOR_Y + 2;
    ctx.fillStyle = 'rgba(130, 232, 255, 0.78)';
    ctx.fillRect(x1, ry, dist, 1);
    ctx.fillRect(x1, ry - 2, 1, 5);
    ctx.fillRect(x2, ry - 2, 1, 5);
  }

  // Dual 32-frame rolling colored Frame Meter positioned cleanly below move-name pills (zero overlap!)
  const fx = 102;
  const fy = 49;
  ctx.fillStyle = 'rgba(10, 11, 20, 0.88)';
  ctx.fillRect(fx - 4, fy - 10, 120, 22);
  ctx.fillStyle = '#485075';
  ctx.fillRect(fx - 4, fy - 10, 120, 1);
  ctx.fillRect(fx - 4, fy + 11, 120, 1);
  drawPixelText(ctx, `FRAME METER · ${dist}PX`, fx + 56, fy - 8, '#9ce8ff', 1, 'center');

  const rows = [
    { tape: match.p1.frameTape, y: fy + 1, tag: 'P1' },
    { tape: match.p2.frameTape, y: fy + 6, tag: 'P2' },
  ];
  for (const r of rows) {
    drawPixelText(ctx, r.tag, fx - 1, r.y - 1, '#cfc9db', 1, 'left', null);
    for (let i = 0; i < 32; i++) {
      const state = r.tape[i] || 'idle';
      ctx.fillStyle = TAPE_COLORS[state] || TAPE_COLORS.idle;
      ctx.fillRect(fx + 14 + i * 3, r.y, 2, 3);
    }
  }
}

export function drawCombatHud(ctx, match, ui, pointer) {
  const barW = 112;
  const barH = 10;
  const barY = 12;
  const p1X = 28;
  const p2X = LOGIC_W - 28 - barW;

  ctx.fillStyle = '#090a12';
  ctx.fillRect(142, 4, 36, 22);
  ctx.fillStyle = '#1b1d30';
  ctx.fillRect(143, 5, 34, 20);
  ctx.fillStyle = '#f5be4f';
  ctx.fillRect(143, 5, 34, 1);
  ctx.fillRect(143, 24, 34, 1);
  const secs = ui.mode === MODE.TRAINING ? 'TR' : String(Math.ceil(match.timerFrames / 60)).padStart(2, '0');
  const timerColor = match.timerFrames <= 15 * 60 && ui.mode !== MODE.TRAINING ? '#ff5e47' : '#fff3d1';
  drawPixelText(ctx, secs, 160, 9, timerColor, 2, 'center');

  const sides = [
    { f: match.p1, barX: p1X, portX: 8, flip: true },
    { f: match.p2, barX: p2X, portX: LOGIC_W - 26, flip: false },
  ];

  for (const { f, barX, portX, flip } of sides) {
    ctx.fillStyle = '#090a12';
    ctx.fillRect(portX - 1, 7, 20, 20);
    ctx.fillStyle = f.flashFrames > 0 ? '#ffffff' : f.meter >= MAX_METER ? '#ffd954' : f.spec.palette.primaryDark;
    ctx.fillRect(portX, 8, 18, 18);
    ctx.drawImage(getPortraitSprite(f.spec), portX + 1, 9, 16, 16);
    ctx.strokeStyle = f.spec.palette.trim;
    ctx.lineWidth = 1;
    ctx.strokeRect(portX + 0.5, 8.5, 17, 17);

    ctx.fillStyle = '#090a12';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
    ctx.fillStyle = '#1f2030';
    ctx.fillRect(barX, barY, barW, barH);

    const hpFrac = Math.max(0, Math.min(1, f.hp / f.maxHp));
    const trailFrac = Math.max(hpFrac, Math.min(1, f.trailHp / f.maxHp));
    const hpW = Math.round(barW * hpFrac);
    const trailW = Math.round(barW * trailFrac);

    if (trailW > hpW) {
      ctx.fillStyle = '#d9384a';
      ctx.fillRect(flip ? barX + barW - trailW : barX, barY + 1, trailW, barH - 2);
    }

    const lowHp = hpFrac < 0.28;
    const hpColor = lowHp ? '#ff5947' : f.spec.palette.primary;
    const hpHi = lowHp ? '#ffd5b3' : f.spec.palette.primaryLight;
    const fillX = flip ? barX + barW - hpW : barX;
    if (hpW > 0) {
      ctx.fillStyle = hpColor;
      ctx.fillRect(fillX, barY + 1, hpW, barH - 2);
      ctx.fillStyle = hpHi;
      ctx.fillRect(fillX, barY + 1, hpW, 2);
    }

    const gMaxW = 62;
    const gW = Math.round(gMaxW * (f.guard / MAX_GUARD));
    const gx = flip ? barX + barW - gMaxW : barX;
    ctx.fillStyle = '#090a12';
    ctx.fillRect(gx - 1, barY + barH + 2, gMaxW + 2, 4);
    ctx.fillStyle = '#1b1d2c';
    ctx.fillRect(gx, barY + barH + 3, gMaxW, 2);
    ctx.fillStyle = f.guard < 28 ? '#ff7c4d' : '#6be3ff';
    ctx.fillRect(flip ? gx + gMaxW - gW : gx, barY + barH + 3, gW, 2);

    const nameX = flip ? barX : barX + barW;
    drawPixelText(ctx, f.spec.name, nameX, 3, f.spec.palette.trim, 1, flip ? 'left' : 'right');
    if (f.id === 'bram' && f.forgeHeat) {
      drawPixelText(ctx, 'HEAT', flip ? barX + 30 : barX + barW - 30, 3, '#ffae33', 1, flip ? 'left' : 'right');
    } else if (f.voltMarkTimer > 0) {
      drawPixelText(ctx, 'VOLT', flip ? barX + 30 : barX + barW - 30, 3, '#63f2ff', 1, flip ? 'left' : 'right');
    }

    for (let r = 0; r < 2; r++) {
      const pipX = flip ? barX + barW - 7 - r * 9 : barX + 2 + r * 9;
      drawLanternPip(ctx, pipX, 2, f.roundsWon > r);
    }

    if (f.lastMoveName && ui.screen !== GAME_STATE.MATCH_END) {
      const advStr = f.lastFrameAdv === null ? '' : ` ${f.lastFrameAdv >= 0 ? '+' : ''}${f.lastFrameAdv}F`;
      const advCol = f.lastFrameAdv !== null && f.lastFrameAdv >= 0 ? '#75ffaf' : '#ff9980';
      drawPixelText(ctx, `${f.lastMoveName}${advStr}`, nameX, barY + barH + 8, advCol, 1, flip ? 'left' : 'right');
    }

    if (f.comboTaken >= 2) {
      const cx = flip ? 10 : LOGIC_W - 10;
      const align = flip ? 'left' : 'right';
      drawPixelText(ctx, `${f.comboTaken} HITS`, cx, 40, '#ffe16b', 2, align);
      if (f.comboDamageTaken > 0) {
        drawPixelText(ctx, `${f.comboDamageTaken} DMG`, cx, 55, '#ff8d63', 1, align);
      }
    }
  }

  // Optional live Frame Telemetry & Range Ruler (active in Training, when BOX toggled, or telemetry showcase)
  if ((ui.showBoxes || ui.showTelemetry) && ui.screen === GAME_STATE.FIGHT) {
    drawFrameTelemetryBar(ctx, match);
  }

  for (const [slot, f] of [[0, match.p1], [1, match.p2]]) {
    const mw = 96;
    const mx = slot === 0 ? 10 : 118;
    const my = 169;
    ctx.fillStyle = '#090a12';
    ctx.fillRect(mx - 1, my - 1, mw + 2, 8);
    ctx.fillStyle = '#191b2b';
    ctx.fillRect(mx, my, mw, 6);
    const fill = Math.round(mw * (f.meter / MAX_METER));
    const superReady = f.meter >= MAX_METER;
    const exReady = f.meter >= EX_COST;
    ctx.fillStyle = superReady ? '#ffd954' : exReady ? '#63f2ff' : f.spec.palette.accent;
    ctx.fillRect(mx, my, fill, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(mx, my, fill, 1);
    ctx.fillStyle = '#090a12';
    ctx.fillRect(mx + Math.floor(mw / 2), my, 1, 6);

    const meterTag = superReady
      ? `P${slot + 1} SUPER READY!`
      : exReady
        ? `P${slot + 1} EX / BURST ${Math.floor(f.meter)}%`
        : `P${slot + 1} METER ${Math.floor(f.meter)}%`;
    drawPixelText(ctx, meterTag, mx, my - 8, superReady ? '#ffe678' : exReady ? '#8df7ff' : '#aba5bd', 1, 'left');
  }

  const btns = getCombatHudButtons();
  drawButton(ctx, btns.boxes, 'BOX', ui.showBoxes, pointInRect(pointer.x, pointer.y, btns.boxes), '#6be3ff');
  drawButton(ctx, btns.mute, ui.muted ? 'MUTE' : 'SFX', !ui.muted, pointInRect(pointer.x, pointer.y, btns.mute), '#ffd059');
  drawButton(ctx, btns.menu, 'MENU', false, pointInRect(pointer.x, pointer.y, btns.menu), '#ff7d52');

  for (const c of match.callouts) {
    drawPixelText(ctx, c.text, c.x, c.y, c.color, 1, 'center');
  }

  if (ui.bannerText && ui.screen !== GAME_STATE.MATCH_END) {
    const scale = ui.bannerText === 'K.O.!' || ui.bannerText === 'FIGHT!' ? 3 : 2;
    const bw = Math.max(104, measurePixelText(ui.bannerText, scale) + 30);
    const bh = scale === 3 ? 28 : 22;
    const bx = Math.round(LOGIC_W / 2 - bw / 2);
    const by = 42;
    ctx.fillStyle = 'rgba(10, 11, 20, 0.86)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = ui.bannerColor || '#ffd954';
    ctx.fillRect(bx, by, bw, 2);
    ctx.fillRect(bx, by + bh - 2, bw, 2);
    drawPixelText(ctx, ui.bannerText, LOGIC_W / 2, by + (scale === 3 ? 6 : 5), ui.bannerColor || '#fff2cf', scale, 'center');
    if (ui.subBannerText) {
      drawPixelText(ctx, ui.subBannerText, LOGIC_W / 2, by + bh + 4, '#fff2cf', 1, 'center');
    }
  }
}

export function getTitleButtons() {
  return {
    versus2p: { x: 34, y: 112, w: 76, h: 16 },
    vsCpu: { x: 122, y: 112, w: 76, h: 16 },
    training: { x: 210, y: 112, w: 76, h: 16 },
  };
}

export function drawTitleScreen(ctx, ui, tick, pointer) {
  ctx.fillStyle = 'rgba(8, 9, 18, 0.42)';
  ctx.fillRect(0, 0, LOGIC_W, LOGIC_H);

  ctx.fillStyle = 'rgba(14, 15, 28, 0.92)';
  ctx.fillRect(22, 16, 276, 46);
  ctx.fillStyle = '#f5be4f';
  ctx.fillRect(22, 16, 276, 2);
  ctx.fillRect(22, 60, 276, 2);
  ctx.fillStyle = '#d43545';
  ctx.fillRect(28, 20, 264, 1);
  ctx.fillRect(28, 57, 264, 1);

  drawPixelText(ctx, 'IRON LANTERN DUEL', LOGIC_W / 2, 25, '#ffe8a3', 3, 'center', '#240b14');
  drawPixelText(ctx, '6-FIGHTER 16-BIT PIXEL ARENA DUEL', LOGIC_W / 2, 48, '#7ae8ff', 1, 'center');

  const btns = getTitleButtons();
  const entries = [
    ['versus2p', '2P VERSUS', 0],
    ['vsCpu', '1P VS CPU', 1],
    ['training', 'TRAINING', 2],
  ];
  for (const [key, label, idx] of entries) {
    const r = btns[key];
    drawButton(ctx, r, label, ui.titleCursor === idx, pointInRect(pointer.x, pointer.y, r), '#ffd059');
  }

  ctx.fillStyle = 'rgba(14, 16, 28, 0.88)';
  ctx.fillRect(10, 134, 300, 38);
  ctx.fillStyle = '#3d415e';
  ctx.fillRect(10, 134, 300, 1);
  drawPixelText(ctx, '6 FIGHTERS · 4 STAGES · WEAPON CLASH · 6F JUST PARRY', LOGIC_W / 2, 140, '#f5be4f', 1, 'center');
  drawPixelText(ctx, 'P1: WASD+F/G/H/R/T/E  |  P2: ARROWS+J/K/L/U/I/O', LOGIC_W / 2, 150, '#d6d0e3', 1, 'center');
  const blink = Math.floor(tick / 24) % 2 === 0;
  drawPixelText(ctx, 'CLICK A MODE OR PRESS ENTER', LOGIC_W / 2, 161, blink ? '#8af0ff' : '#5395a8', 1, 'center');
}

export function getSelectLayout() {
  // Classic Arcade VS Select: central 2x3 portrait grid flanked by dual full-body P1 & P2 panels
  const cards = ROSTER.map((f, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    return {
      id: f.id,
      x: 106 + col * 37,
      y: 34 + row * 48,
      w: 34,
      h: 44,
    };
  });
  return {
    cards,
    stagePrev: { x: 10, y: 147, w: 16, h: 14 },
    stageNext: { x: 194, y: 147, w: 16, h: 14 },
    startBtn: { x: 218, y: 145, w: 92, h: 18 },
    backBtn: { x: 10, y: 5, w: 36, h: 13 },
  };
}

function drawStatBars(ctx, label, val, x, y, color) {
  drawPixelText(ctx, label, x, y, '#a8a2ba', 1, 'left');
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i < val ? color : '#282a3b';
    ctx.fillRect(x + 22 + i * 8, y + 1, 6, 4);
  }
}

function drawSelectedFighterPanel(ctx, x, y, w, h, spec, previewFighter, sideTag, tagColor, facing, tick) {
  ctx.fillStyle = '#090a12';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = '#151828';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = tagColor;
  ctx.fillRect(x, y, w, 2);
  ctx.fillRect(x, y + h - 1, w, 1);

  // Corner player badge
  ctx.fillStyle = tagColor;
  ctx.fillRect(x + 2, y + 3, 16, 8);
  drawPixelText(ctx, sideTag, x + 4, y + 4, '#ffffff', 1, 'left', null);
  drawPixelText(ctx, spec.name, x + w - 4, y + 4, spec.palette.trim, 1, 'right');

  // Clipped full-body live animated warrior preview
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 1, y + 12, w - 2, 66);
  ctx.clip();
  // Subtle stage spotlight arch behind warrior
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.fillRect(x + 10, y + 15, w - 20, 58);
  previewFighter.x = x + Math.floor(w / 2);
  previewFighter.y = y + 72;
  previewFighter.facing = facing;
  previewFighter.animTick = tick;
  drawFighter(ctx, previewFighter, { compactWeapon: true });
  ctx.restore();

  // Archetype, trait & 4 stat bars
  drawPixelText(ctx, spec.traitName, x + w / 2, y + 79, spec.palette.accent, 1, 'center');
  drawStatBars(ctx, 'RCH', spec.stats.reach, x + 6, y + 88, spec.palette.accent);
  drawStatBars(ctx, 'SPD', spec.stats.speed, x + 6, y + 95, '#63f2ff');
  drawStatBars(ctx, 'PWR', spec.stats.power, x + 6, y + 102, '#ffd059');
  drawStatBars(ctx, 'GRD', spec.stats.guard, x + 6, y + 109, '#6ff7ab');
}

export function drawSelectScreen(ctx, ui, previewFighters, tick, pointer) {
  ctx.fillStyle = 'rgba(10, 11, 20, 0.86)';
  ctx.fillRect(0, 0, LOGIC_W, LOGIC_H);

  const layout = getSelectLayout();
  drawButton(ctx, layout.backBtn, 'BACK', false, pointInRect(pointer.x, pointer.y, layout.backBtn), '#ff7d52');
  drawPixelText(ctx, `SELECT FIGHTERS [${ui.mode}]`, LOGIC_W / 2 + 10, 7, '#ffe79e', 2, 'center');

  // Left P1 & Right P2 full-body matchup showcase panels
  const p1Spec = ROSTER[ui.p1Index];
  const p2Spec = ROSTER[ui.p2Index];
  drawSelectedFighterPanel(ctx, 8, 24, 92, 118, p1Spec, previewFighters[ui.p1Index], 'P1', '#d43545', 1, tick);
  drawSelectedFighterPanel(
    ctx,
    220,
    24,
    92,
    118,
    p2Spec,
    previewFighters[ui.p2Index],
    ui.mode === MODE.VERSUS_2P ? 'P2' : 'AI',
    '#2d82ff',
    -1,
    tick + 11
  );

  // Center 2x3 Roster Portrait Grid (6 distinct original fighters!)
  drawPixelText(ctx, '6 ROSTER', 160, 25, '#8ee8ff', 1, 'center');
  for (let i = 0; i < ROSTER.length; i++) {
    const spec = ROSTER[i];
    const card = layout.cards[i];
    const isP1 = ui.p1Index === i;
    const isP2 = ui.p2Index === i;
    const hov = pointInRect(pointer.x, pointer.y, card);

    ctx.fillStyle = '#090a12';
    ctx.fillRect(card.x - 1, card.y - 1, card.w + 2, card.h + 2);
    ctx.fillStyle = isP1 || isP2 ? '#232742' : hov ? '#1c1f33' : '#131524';
    ctx.fillRect(card.x, card.y, card.w, card.h);

    // Portrait frame inside grid cell (centered 24x24 inside 34px card)
    ctx.fillStyle = spec.palette.primaryDark;
    ctx.fillRect(card.x + 5, card.y + 4, 24, 24);
    ctx.drawImage(getPortraitSprite(spec), card.x + 5, card.y + 4, 24, 24);

    // Selection borders
    const borderCol = isP1 && isP2 ? '#ffd954' : isP1 ? '#ff5947' : isP2 ? '#63f2ff' : '#3a3f5c';
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = isP1 || isP2 ? 2 : 1;
    ctx.strokeRect(card.x + 0.5, card.y + 0.5, card.w - 1, card.h - 1);

    // P1 / P2 corner tags
    if (isP1) {
      ctx.fillStyle = '#d43545';
      ctx.fillRect(card.x + 1, card.y + 1, 12, 7);
      drawPixelText(ctx, 'P1', card.x + 2, card.y + 2, '#ffffff', 1, 'left', null);
    }
    if (isP2) {
      ctx.fillStyle = '#2d82ff';
      ctx.fillRect(card.x + card.w - 13, card.y + 1, 12, 7);
      drawPixelText(ctx, ui.mode === MODE.VERSUS_2P ? 'P2' : 'AI', card.x + card.w - 12, card.y + 2, '#ffffff', 1, 'left', null);
    }

    drawPixelText(ctx, spec.name.slice(0, 6), card.x + card.w / 2, card.y + 33, spec.palette.trim, 1, 'center');
  }

  // VS emblem under grid
  drawPixelText(ctx, 'VS', 160, 132, '#ffd954', 1, 'center');

  // Stage selector & Fight button
  const stage = STAGES[ui.stageIndex % STAGES.length];
  drawButton(ctx, layout.stagePrev, '<', false, pointInRect(pointer.x, pointer.y, layout.stagePrev), '#8ee8ff');
  ctx.fillStyle = '#151829';
  ctx.fillRect(28, 147, 164, 14);
  ctx.fillStyle = '#363b57';
  ctx.fillRect(28, 147, 164, 1);
  ctx.fillRect(28, 160, 164, 1);
  drawPixelText(ctx, `STAGE: ${stage.name}`, 110, 151, '#f0eadc', 1, 'center');
  drawButton(ctx, layout.stageNext, '>', false, pointInRect(pointer.x, pointer.y, layout.stageNext), '#8ee8ff');

  drawButton(ctx, layout.startBtn, 'FIGHT! [ENTER]', true, pointInRect(pointer.x, pointer.y, layout.startBtn), '#ffd954');
  drawPixelText(ctx, 'L-CLICK: P1  ·  SHIFT+CLICK OR ARROWS: P2', LOGIC_W / 2, 169, '#938da6', 1, 'center');
}

export function getMatchEndButtons() {
  return {
    rematch: { x: 64, y: 74, w: 58, h: 15 },
    select: { x: 130, y: 74, w: 60, h: 15 },
    title: { x: 198, y: 74, w: 58, h: 15 },
  };
}

export function drawMatchEndOverlay(ctx, match, ui, pointer) {
  ctx.fillStyle = 'rgba(10, 11, 20, 0.88)';
  ctx.fillRect(46, 34, 228, 60);
  ctx.fillStyle = '#f5be4f';
  ctx.fillRect(46, 34, 228, 2);
  ctx.fillRect(46, 92, 228, 2);

  const winFighter = match.winnerSlot === 0 ? match.p1 : match.p2;
  const headline = match.winnerSlot === -1 ? 'DRAW MATCH' : `K.O.!  ${winFighter.spec.name} WINS!`;
  drawPixelText(ctx, headline, LOGIC_W / 2, 41, '#ffe79e', 2, 'center');
  drawPixelText(
    ctx,
    `${match.p1.spec.name} ${match.p1.roundsWon} - ${match.p2.roundsWon} ${match.p2.spec.name}   ·   HP ${match.p1.hp} VS ${match.p2.hp}`,
    LOGIC_W / 2,
    60,
    '#8ee8ff',
    1,
    'center'
  );

  const btns = getMatchEndButtons();
  drawButton(ctx, btns.rematch, 'REMATCH', ui.endCursor === 0, pointInRect(pointer.x, pointer.y, btns.rematch), '#ffd954');
  drawButton(ctx, btns.select, 'FIGHTERS', ui.endCursor === 1, pointInRect(pointer.x, pointer.y, btns.select), '#63f2ff');
  drawButton(ctx, btns.title, 'TITLE', ui.endCursor === 2, pointInRect(pointer.x, pointer.y, btns.title), '#ff7d52');
}
