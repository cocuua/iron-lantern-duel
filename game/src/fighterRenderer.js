/**
 * Anatomical 16-bit arcade fighter renderer with automatic 1px pixel-outline pass:
 * - Renders tapered warrior anatomy, flared hakama/coats, angled limbs, capes, headgear,
 *   and 6 iconic weapons onto a pixel-grid sprite scratch buffer, then applies a razor-sharp
 *   1px silhouette outline around the entire warrior (zero blocky rectangle seams!).
 * - Supports 6 fighters (Kaze, Vespa, Bram, Lyra, Sora, Tetsun), multi-layer blade smears,
 *   EX/Dash ghosts, trait auras, and optional Training Hitbox/Hurtbox overlays.
 */

import { FIGHTER_STATE, FLOOR_Y } from './constants.js';
import { getFighterBoxes } from './combat.js';
import { drawCustomProjectile } from './pixelSprites.js';

const SPR_W = 128;
const SPR_H = 96;
const SPR_ORIGIN_X = 64;
const SPR_ORIGIN_Y = 82;

const spriteBuf = document.createElement('canvas');
spriteBuf.width = SPR_W;
spriteBuf.height = SPR_H;
const sctx = spriteBuf.getContext('2d', { willReadFrequently: true });
sctx.imageSmoothingEnabled = false;

const outlinedBuf = document.createElement('canvas');
outlinedBuf.width = SPR_W;
outlinedBuf.height = SPR_H;
const octx = outlinedBuf.getContext('2d');
octx.imageSmoothingEnabled = false;

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16) || 16,
    parseInt(h.slice(2, 4), 16) || 12,
    parseInt(h.slice(4, 6), 16) || 20,
  ];
}

function drawPoly(ctx, pts, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(Math.round(pts[0][0]), Math.round(pts[0][1]));
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(Math.round(pts[i][0]), Math.round(pts[i][1]));
  }
  ctx.closePath();
  ctx.fill();
}

function drawLimbSegment(ctx, x1, y1, x2, y2, thickness, color, hiColor = null) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = (-dy / len) * (thickness * 0.5);
  const ny = (dx / len) * (thickness * 0.5);
  drawPoly(
    ctx,
    [
      [x1 + nx, y1 + ny],
      [x2 + nx, y2 + ny],
      [x2 - nx, y2 - ny],
      [x1 - nx, y1 - ny],
    ],
    color
  );
  if (hiColor) {
    drawPoly(
      ctx,
      [
        [x1 + nx, y1 + ny],
        [x2 + nx, y2 + ny],
        [x2 + nx * 0.25, y2 + ny * 0.25],
        [x1 + nx * 0.25, y1 + ny * 0.25],
      ],
      hiColor
    );
  }
}

function stampPixelOutline(outlineHex) {
  const src = sctx.getImageData(0, 0, SPR_W, SPR_H);
  const out = octx.createImageData(SPR_W, SPR_H);
  const d = src.data;
  const o = out.data;
  const [or, og, ob] = hexToRgb(outlineHex);

  // Threshold alpha to crisp 0 or 255 (100% hard pixel art edges, zero AA fuzz!)
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] >= 120) {
      d[i + 3] = 255;
      o[i] = d[i];
      o[i + 1] = d[i + 1];
      o[i + 2] = d[i + 2];
      o[i + 3] = 255;
    } else {
      d[i + 3] = 0;
    }
  }

  // 4-neighbor 1px crisp dark silhouette outline pass
  for (let y = 1; y < SPR_H - 1; y++) {
    const row = y * SPR_W;
    for (let x = 1; x < SPR_W - 1; x++) {
      const idx = (row + x) * 4;
      if (d[idx + 3] === 255) continue;
      if (
        d[idx - 4 + 3] === 255 ||
        d[idx + 4 + 3] === 255 ||
        d[idx - SPR_W * 4 + 3] === 255 ||
        d[idx + SPR_W * 4 + 3] === 255
      ) {
        o[idx] = or;
        o[idx + 1] = og;
        o[idx + 2] = ob;
        o[idx + 3] = 255;
      }
    }
  }

  octx.putImageData(out, 0, 0);
}

function drawWeaponLocal(ctx, f, hx, hy, pose, pal, compact) {
  const wType = f.spec.weapon;
  ctx.save();
  ctx.translate(Math.round(hx), Math.round(hy));

  if (wType === 'halberd') {
    const a = compact ? -1.05 : pose === 'thrust' ? 0 : pose === 'overhead' ? -0.92 : pose === 'low' ? 0.34 : pose === 'block' ? -1.3 : -0.34;
    ctx.rotate(a);
    const len = compact ? 32 : 46;
    drawLimbSegment(ctx, -15, 0, len - 14, 0, 2.5, '#73442a', '#a86c43');
    const tip = len - 14;
    // Crimson ribbon tassel
    drawPoly(ctx, [[tip - 4, 1], [tip, 1], [tip - 1, 7], [tip - 5, 6]], pal.primary);
    ctx.fillStyle = pal.trim;
    ctx.fillRect(tip - 3, 2, 2, 4);
    // Sweeping crescent halberd blade
    drawPoly(ctx, [[tip - 2, -2], [tip + 14, -6], [tip + 19, -1], [tip + 11, 4], [tip, 2]], pal.weaponDark);
    drawPoly(ctx, [[tip, -2], [tip + 13, -6], [tip + 18, -1], [tip + 8, 1]], pal.weaponMain);
    drawPoly(ctx, [[tip + 4, -4], [tip + 14, -6], [tip + 19, -1], [tip + 12, -2]], pal.weaponEdge);
    ctx.fillStyle = pal.trim;
    ctx.fillRect(tip - 3, -3, 3, 6);
  } else if (wType === 'twinBlades') {
    const a = compact ? -0.8 : pose === 'thrust' ? 0.08 : pose === 'overhead' ? -1.1 : pose === 'block' ? -1.2 : -0.4;
    ctx.rotate(a);
    // Sleek curved energy katana
    ctx.fillStyle = pal.trim;
    ctx.fillRect(-3, -2, 4, 4);
    drawPoly(ctx, [[1, -2], [19, -4], [24, -1], [17, 2], [1, 2]], pal.weaponDark);
    drawPoly(ctx, [[2, -2], [19, -4], [23, -1], [14, 0]], pal.weaponMain);
    drawPoly(ctx, [[5, -2], [19, -4], [24, -1], [17, -2]], pal.weaponEdge);
  } else if (wType === 'hammer') {
    const a = compact ? -0.88 : pose === 'thrust' ? 0.24 : pose === 'overhead' ? -1.15 : pose === 'block' ? -1.32 : 0.35;
    ctx.rotate(a);
    const len = compact ? 18 : 26;
    drawLimbSegment(ctx, -7, 0, len - 6, 0, 3.5, '#593b2a', '#8c6145');
    const headX = len - 8;
    // Chamfered octagonal foundry warhammer head
    drawPoly(ctx, [
      [headX, -9], [headX + 12, -11], [headX + 16, -8], [headX + 16, 8],
      [headX + 12, 11], [headX, 9],
    ], pal.weaponDark);
    drawPoly(ctx, [
      [headX + 2, -8], [headX + 11, -9], [headX + 14, -6], [headX + 14, 6],
      [headX + 11, 8], [headX + 2, 7],
    ], pal.weaponMain);
    const edge = f.forgeHeat ? '#fff3a1' : pal.weaponEdge;
    const core = f.forgeHeat ? '#ff5c1c' : pal.trim;
    ctx.fillStyle = edge;
    ctx.fillRect(headX + 11, -8, 4, 16);
    ctx.fillStyle = core;
    ctx.fillRect(headX + 4, -4, 6, 8);
    ctx.fillStyle = '#fff5bd';
    ctx.fillRect(headX + 5, -2, 4, 4);
  } else if (wType === 'jadeFans') {
    const open = compact || pose === 'thrust' || pose === 'overhead' || pose === 'block';
    if (open) {
      drawPoly(ctx, [[-1, 0], [11, -9], [16, -4], [16, 4], [11, 9]], pal.weaponDark);
      drawPoly(ctx, [[1, 0], [10, -7], [15, -3], [15, 3], [10, 7]], pal.weaponMain);
      drawPoly(ctx, [[10, -7], [15, -3], [15, 3], [10, 7], [12, 0]], pal.weaponEdge);
      ctx.fillStyle = pal.primaryDark;
      ctx.fillRect(4, -3, 7, 1);
      ctx.fillRect(4, 0, 8, 1);
      ctx.fillRect(4, 3, 7, 1);
      ctx.fillStyle = pal.trim;
      ctx.fillRect(-2, -2, 4, 4);
    } else {
      drawLimbSegment(ctx, -2, 0, 11, -4, 3, pal.weaponMain, pal.weaponEdge);
    }
  } else if (wType === 'moonBow') {
    const a = compact ? -0.25 : pose === 'thrust' ? 0 : pose === 'overhead' ? -0.6 : -0.15;
    ctx.rotate(a);
    // Elegant crescent lunar bow with glowing bowstring
    drawPoly(ctx, [
      [0, -16], [6, -13], [11, -5], [11, 5], [6, 13], [0, 16],
      [4, 11], [7, 4], [7, -4], [4, -11],
    ], pal.weaponDark);
    drawPoly(ctx, [
      [2, -15], [6, -12], [10, -4], [10, 4], [6, 12], [2, 15],
      [5, 10], [8, 3], [8, -3], [5, -10],
    ], pal.weaponMain);
    ctx.fillStyle = pal.weaponEdge;
    ctx.fillRect(1, -13, 1, 26);
    if (pose === 'thrust') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, -1, 16, 2);
    }
  } else if (wType === 'chainSickle') {
    const a = compact ? -0.65 : pose === 'thrust' ? 0.1 : pose === 'overhead' ? -1.0 : -0.35;
    ctx.rotate(a);
    // Steel kusarigama sickle + hanging golden chain weight
    drawLimbSegment(ctx, -4, 4, 5, -6, 3, '#543525', '#87573b');
    drawPoly(ctx, [[3, -7], [15, -10], [20, -4], [14, -2], [7, -4]], pal.weaponMain);
    drawPoly(ctx, [[6, -8], [15, -10], [20, -4], [14, -5]], pal.weaponEdge);
    // Chain links extending forward during thrust or hanging cleanly in compact pose
    const links = compact ? 3 : pose === 'thrust' ? 9 : 4;
    for (let i = 1; i <= links; i++) {
      const lx = pose === 'thrust' ? 4 + i * 5 : -3 - i * 3;
      const ly = pose === 'thrust' ? -2 + Math.sin(i * 0.9) * 2 : 5 + i * 3;
      ctx.fillStyle = i % 2 === 0 ? pal.trim : pal.primaryLight;
      ctx.fillRect(Math.round(lx), Math.round(ly), 3, 2);
    }
  }

  ctx.restore();
}

function drawHeadLocal(ctx, f, hx, hy, pal) {
  // Anatomical oval warrior head + neck + jaw shadow
  ctx.fillStyle = pal.skinDark;
  ctx.fillRect(hx - 2, hy + 4, 4, 4);
  drawPoly(ctx, [
    [hx - 4, hy - 5], [hx + 4, hy - 5], [hx + 5, hy - 2], [hx + 4, hy + 4],
    [hx + 1, hy + 5], [hx - 3, hy + 4], [hx - 5, hy],
  ], pal.skin);
  // Cheek & jaw shading
  drawPoly(ctx, [[hx - 4, hy + 2], [hx + 3, hy + 3], [hx + 1, hy + 5], [hx - 3, hy + 4]], pal.skinDark);
  // Sharp martial eye
  ctx.fillStyle = pal.outline;
  ctx.fillRect(hx + 1, hy - 1, 3, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(hx + 2, hy - 1, 1, 1);

  const hg = f.spec.headgear;
  if (hg === 'kasa') {
    // Sweeping arched ronin bamboo kasa hat casting cool shadow over brow
    ctx.fillStyle = pal.skinDark;
    ctx.fillRect(hx - 4, hy - 4, 9, 2);
    drawPoly(ctx, [[hx - 14, hy - 3], [hx, hy - 11], [hx + 14, hy - 3], [hx + 11, hy - 1], [hx - 11, hy - 1]], pal.trim);
    drawPoly(ctx, [[hx - 9, hy - 4], [hx, hy - 10], [hx + 9, hy - 4]], pal.primary);
    drawPoly(ctx, [[hx - 4, hy - 8], [hx, hy - 11], [hx + 4, hy - 8]], pal.trim);
  } else if (hg === 'visor') {
    // Swept aerodynamic shinobi hood & twin hair fins + glowing cyan visor
    drawPoly(ctx, [[hx - 7, hy - 6], [hx + 4, hy - 7], [hx + 6, hy - 2], [hx - 5, hy - 1]], pal.secondary);
    drawPoly(ctx, [[hx - 10, hy - 5], [hx - 4, hy - 7], [hx - 4, hy - 2]], pal.primary);
    drawPoly(ctx, [[hx - 8, hy - 1], [hx - 3, hy - 2], [hx - 4, hy + 2]], pal.accent);
    ctx.fillStyle = pal.outline;
    ctx.fillRect(hx - 1, hy - 2, 6, 3);
    ctx.fillStyle = pal.accent;
    ctx.fillRect(hx, hy - 1, 5, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(hx + 2, hy - 1, 2, 1);
  } else if (hg === 'helm') {
    // Sculpted foundry iron war-helm with sweeping golden bull horns
    drawPoly(ctx, [[hx - 6, hy - 6], [hx + 6, hy - 6], [hx + 7, hy + 4], [hx + 2, hy + 6], [hx - 5, hy + 5]], pal.secondary);
    drawPoly(ctx, [[hx - 5, hy - 6], [hx + 5, hy - 6], [hx + 5, hy - 2], [hx - 5, hy - 2]], pal.weaponMain);
    drawPoly(ctx, [[hx - 6, hy - 5], [hx - 11, hy - 10], [hx - 6, hy - 9], [hx - 4, hy - 4]], pal.trim);
    drawPoly(ctx, [[hx + 5, hy - 5], [hx + 10, hy - 10], [hx + 6, hy - 9], [hx + 3, hy - 4]], pal.trim);
    ctx.fillStyle = pal.outline;
    ctx.fillRect(hx - 1, hy - 1, 7, 3);
    ctx.fillStyle = '#ffae33';
    ctx.fillRect(hx, hy, 5, 2);
    ctx.fillStyle = '#fff3b8';
    ctx.fillRect(hx + 2, hy, 2, 1);
  } else if (hg === 'crest') {
    // Sweeping dark hair silhouette + side lock + jade crown pin
    drawPoly(ctx, [[hx - 6, hy - 5], [hx + 5, hy - 6], [hx + 5, hy - 2], [hx - 4, hy - 2], [hx - 7, hy + 4]], '#1c2b30');
    drawPoly(ctx, [[hx - 3, hy - 10], [hx + 3, hy - 10], [hx + 4, hy - 5], [hx - 4, hy - 5]], '#283d45');
    ctx.fillStyle = pal.trim;
    ctx.fillRect(hx - 4, hy - 6, 8, 2);
    drawPoly(ctx, [[hx - 1, hy - 13], [hx + 2, hy - 13], [hx + 1, hy - 7], [hx - 2, hy - 7]], pal.accent);
  } else if (hg === 'hood') {
    // Pointed ranger cowl + silver crescent clasp
    drawPoly(ctx, [[hx - 9, hy - 3], [hx - 4, hy - 9], [hx + 5, hy - 7], [hx + 6, hy - 2], [hx - 5, hy + 4]], pal.primary);
    drawPoly(ctx, [[hx - 7, hy - 3], [hx - 3, hy - 8], [hx + 4, hy - 6], [hx - 3, hy - 2]], pal.primaryLight);
    ctx.fillStyle = pal.trim;
    ctx.fillRect(hx + 1, hy - 6, 3, 2);
  } else if (hg === 'oniMask') {
    // Fierce horned Oni war mask + wild flowing silver-white mane
    drawPoly(ctx, [[hx - 11, hy - 4], [hx - 4, hy - 9], [hx + 2, hy - 7], [hx - 6, hy + 5]], '#e8edf5');
    drawPoly(ctx, [[hx - 5, hy - 5], [hx + 5, hy - 5], [hx + 6, hy + 4], [hx + 1, hy + 6], [hx - 4, hy + 4]], pal.primary);
    // White fangs & golden horns
    drawPoly(ctx, [[hx - 2, hy - 5], [hx - 4, hy - 10], [hx, hy - 6]], pal.trim);
    drawPoly(ctx, [[hx + 3, hy - 5], [hx + 6, hy - 10], [hx + 5, hy - 5]], pal.trim);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(hx + 1, hy - 2, 3, 2);
    ctx.fillRect(hx + 1, hy + 2, 2, 2);
    ctx.fillRect(hx + 4, hy + 2, 1, 2);
  }
}

function renderFighterToScratch(f, pal, compact) {
  sctx.clearRect(0, 0, SPR_W, SPR_H);

  const isHeavy = f.id === 'bram';
  const crouching =
    f.state === FIGHTER_STATE.CROUCH ||
    f.state === FIGHTER_STATE.BLOCK_CROUCH ||
    (f.state === FIGHTER_STATE.ATTACK && f.moveKey === 'low');
  const knocked = f.state === FIGHTER_STATE.KNOCKDOWN || f.state === FIGHTER_STATE.DEFEAT;
  const blocking =
    f.state === FIGHTER_STATE.BLOCK_STAND ||
    f.state === FIGHTER_STATE.BLOCK_CROUCH ||
    f.state === FIGHTER_STATE.PARRY_ACTIVE ||
    f.state === FIGHTER_STATE.PARRY_SUCCESS;

  const ox = SPR_ORIGIN_X;
  const oy = SPR_ORIGIN_Y;

  if (knocked) {
    // Expressive sprawled defeat pose with bent knee, arched back & dropped weapon
    drawLimbSegment(sctx, ox + 4, oy - 5, ox + 17, oy - 8, 5, pal.primaryDark);
    drawLimbSegment(sctx, ox + 17, oy - 8, ox + 22, oy - 2, 5, pal.secondaryDark);
    drawPoly(sctx, [[ox - 12, oy - 10], [ox + 10, oy - 11], [ox + 12, oy - 2], [ox - 10, oy - 2]], pal.primary);
    drawPoly(sctx, [[ox - 6, oy - 9], [ox + 6, oy - 9], [ox + 6, oy - 4], [ox - 6, oy - 4]], pal.secondary);
    sctx.fillStyle = pal.trim;
    sctx.fillRect(ox - 1, oy - 10, 3, 8);
    drawLimbSegment(sctx, ox + 6, oy - 4, ox + 15, oy - 12, 5.5, pal.primary, pal.primaryLight);
    drawLimbSegment(sctx, ox + 15, oy - 12, ox + 19, oy - 2, 5, pal.secondary, pal.trim);
    drawHeadLocal(sctx, f, ox - 16, oy - 6, pal);
    drawWeaponLocal(sctx, f, ox - 4, oy - 7, 'thrust', pal, true);
    return;
  }

  const walkStep = Math.floor(f.animTick / 7) % 4;
  const isWalking = f.state === FIGHTER_STATE.WALK_F || f.state === FIGHTER_STATE.WALK_B;
  const idleBob = f.state === FIGHTER_STATE.IDLE ? Math.round(Math.sin(f.animTick * 0.14) * 1.3) : 0;

  // Dynamic upper-body pitch, arm extension, and martial stance parameters
  let torsoLean = 0;
  let hipDrop = crouching ? 12 : 0;
  let weaponPose = 'ready';
  let handOffX = 11;
  let handOffY = 4;

  if (f.state === FIGHTER_STATE.HITSTUN || f.state === FIGHTER_STATE.WALL_BOUNCE || f.state === FIGHTER_STATE.GUARD_CRUSH) {
    torsoLean = -8;
    handOffX = -6;
    handOffY = -6;
  } else if (blocking) {
    torsoLean = -4;
    hipDrop = 3;
    weaponPose = 'block';
    handOffX = 13;
    handOffY = -4;
  } else if (f.state === FIGHTER_STATE.DASH_F) {
    torsoLean = 9;
    hipDrop = 4;
    handOffX = 8;
  } else if (f.state === FIGHTER_STATE.DASH_B) {
    torsoLean = -6;
    hipDrop = 2;
  } else if (f.state === FIGHTER_STATE.ATTACK && f.move) {
    const mf = f.moveFrame;
    if (mf < f.move.startup) {
      torsoLean = -6;
      weaponPose = 'overhead';
      handOffX = -4;
      handOffY = -8;
    } else if (mf < f.move.startup + f.move.active) {
      torsoLean = 9;
      hipDrop = f.moveKey === 'low' ? 12 : 3;
      weaponPose = f.moveKey === 'low' ? 'low' : f.move.antiAir ? 'overhead' : 'thrust';
      handOffX = 19;
      handOffY = f.moveKey === 'low' ? 11 : -2;
    } else {
      torsoLean = 3;
      handOffX = 12;
    }
  } else if (f.state === FIGHTER_STATE.VICTORY) {
    torsoLean = -2;
    weaponPose = 'overhead';
    handOffX = 7;
    handOffY = -14;
  }

  const hipX = ox + Math.round(torsoLean * 0.25);
  const hipY = oy - (isHeavy ? 21 : 19) + hipDrop + idleBob;
  const shoulderX = ox + torsoLean;
  const shoulderY = hipY - (isHeavy ? 18 : 16);

  // Flowing multi-segmented cape / martial scarf behind warrior
  const w1 = Math.round(Math.sin(f.animTick * 0.2) * 3);
  const w2 = Math.round(Math.cos(f.animTick * 0.22) * 4);
  drawPoly(sctx, [
    [shoulderX - 4, shoulderY + 1],
    [shoulderX - 15, shoulderY + 4 + w1],
    [shoulderX - 24, shoulderY + 10 + w2],
    [shoulderX - 18, shoulderY + 15 + w2],
    [shoulderX - 7, shoulderY + 9 + w1],
  ], pal.primaryDark);
  drawPoly(sctx, [
    [shoulderX - 5, shoulderY + 2],
    [shoulderX - 15, shoulderY + 5 + w1],
    [shoulderX - 22, shoulderY + 9 + w2],
    [shoulderX - 14, shoulderY + 11 + w1],
  ], pal.accent);

  // 4-frame angled martial gait (shaded back leg vs lit front leg)
  const gait = [
    { bkx: -6, bfx: -11, fkx: 8, ffx: 11, bl: 0, fl: 0 },
    { bkx: 4, bfx: 2, fkx: -6, ffx: -10, bl: 4, fl: 0 },
    { bkx: 7, bfx: 10, fkx: -4, ffx: -7, bl: 0, fl: 0 },
    { bkx: -5, bfx: -9, fkx: 9, ffx: 12, bl: 0, fl: 4 },
  ];
  const g = isWalking ? gait[walkStep] : { bkx: -6, bfx: -11, fkx: 8, ffx: 11, bl: 0, fl: 0 };
  const legT = isHeavy ? 7 : 5.5;

  // Back leg (hip -> knee -> shin -> boot, shaded darker for depth)
  const bkX = hipX + g.bkx;
  const bkY = Math.round((hipY + oy) * 0.5) - g.bl;
  const bfX = ox + g.bfx;
  const bfY = oy - 2 - g.bl;
  drawLimbSegment(sctx, hipX - 2, hipY, bkX, bkY, legT, pal.primaryDark);
  drawLimbSegment(sctx, bkX, bkY, bfX, bfY, legT - 0.8, pal.primaryDark);
  drawPoly(sctx, [[bfX - 3, bfY - 2], [bfX + 5, bfY - 1], [bfX + 6, bfY + 2], [bfX - 3, bfY + 2]], pal.secondaryDark);

  // Back arm behind torso
  drawLimbSegment(sctx, shoulderX - 4, shoulderY + 3, shoulderX - 11, shoulderY + 10, 4.5, pal.primaryDark);
  sctx.fillStyle = pal.secondaryDark;
  sctx.fillRect(shoulderX - 13, shoulderY + 9, 4, 4);

  // Flared warrior hakama / armored tassets draping smoothly over hips
  const skirtW = isHeavy ? 12 : 9;
  drawPoly(sctx, [
    [hipX - skirtW + 1, hipY - 2],
    [hipX + skirtW - 1, hipY - 2],
    [hipX + skirtW + 4, hipY + 9],
    [hipX - skirtW - 3, hipY + 9],
  ], pal.primaryDark);
  drawPoly(sctx, [
    [hipX - skirtW + 3, hipY - 1],
    [hipX + skirtW - 2, hipY - 1],
    [hipX + skirtW + 1, hipY + 7],
    [hipX - skirtW, hipY + 7],
  ], pal.primary);
  // Central gold tabard strip
  drawPoly(sctx, [[hipX - 2, hipY], [hipX + 2, hipY], [hipX + 3, hipY + 8], [hipX - 1, hipY + 8]], pal.trim);

  // Tapered athletic warrior torso (broad shoulders -> narrow belted waist)
  const sw = isHeavy ? 11 : 8;
  const ww = isHeavy ? 8 : 6;
  drawPoly(sctx, [
    [shoulderX - sw, shoulderY],
    [shoulderX + sw, shoulderY],
    [hipX + ww, hipY],
    [hipX - ww, hipY],
  ], pal.primary);
  // Lit front chest contour
  drawPoly(sctx, [
    [shoulderX, shoulderY],
    [shoulderX + sw, shoulderY],
    [hipX + ww, hipY],
    [hipX + 1, hipY],
  ], pal.primaryLight);
  // Diagonal martial tunic / armored breastplate
  drawPoly(sctx, [
    [shoulderX - sw + 3, shoulderY + 2],
    [shoulderX + sw - 2, shoulderY + 2],
    [hipX + ww - 2, hipY - 3],
    [hipX - ww + 3, hipY - 3],
  ], pal.secondary);
  drawLimbSegment(sctx, shoulderX - sw + 3, shoulderY + 2, hipX + ww - 3, hipY - 3, 2, pal.primaryDark);
  // Sash belt + bright clasp
  drawLimbSegment(sctx, hipX - ww - 1, hipY - 1, hipX + ww + 1, hipY - 1, 3, pal.trim);
  sctx.fillStyle = '#ffffff';
  sctx.fillRect(hipX - 1, hipY - 2, 3, 3);

  // Front leg (hip -> bent knee -> armored shin -> boot, brightly lit in foreground!)
  const fkX = hipX + g.fkx;
  const fkY = Math.round((hipY + oy) * 0.5) - g.fl;
  const ffX = ox + g.ffx;
  const ffY = oy - 2 - g.fl;
  drawLimbSegment(sctx, hipX + 2, hipY, fkX, fkY, legT, pal.primary, pal.primaryLight);
  drawLimbSegment(sctx, fkX, fkY, ffX, ffY, legT - 0.6, pal.primary, pal.primaryLight);
  // Gold shin wrap & armored boot
  drawLimbSegment(sctx, fkX, fkY + 2, ffX, ffY - 2, 2.5, pal.trim);
  drawPoly(sctx, [[ffX - 3, ffY - 2], [ffX + 6, ffY - 1], [ffX + 7, ffY + 2], [ffX - 3, ffY + 2]], pal.secondary);
  sctx.fillStyle = pal.trim;
  sctx.fillRect(ffX + 1, ffY - 1, 4, 2);

  // Sculpted shoulder pauldron
  drawPoly(sctx, [
    [shoulderX + 2, shoulderY - 3],
    [shoulderX + sw + 3, shoulderY - 1],
    [shoulderX + sw + 2, shoulderY + 5],
    [shoulderX + 1, shoulderY + 4],
  ], pal.primaryLight);
  sctx.fillStyle = pal.trim;
  sctx.fillRect(shoulderX + 3, shoulderY - 2, sw - 2, 2);

  // Head & iconic silhouette headgear
  drawHeadLocal(sctx, f, shoulderX + 2, shoulderY - 7, pal);

  // Front arm (shoulder -> elbow -> gauntlet) & weapon rig
  const handX = shoulderX + handOffX;
  const handY = shoulderY + 5 + handOffY;
  const elbowX = Math.round((shoulderX + handX) * 0.5) - 2;
  const elbowY = Math.round((shoulderY + handY) * 0.5) + 3;
  drawLimbSegment(sctx, shoulderX + 4, shoulderY + 3, elbowX, elbowY, 4.5, pal.primary, pal.primaryLight);
  drawLimbSegment(sctx, elbowX, elbowY, handX, handY, 4.2, pal.secondary, pal.trim);
  sctx.fillStyle = pal.trim;
  sctx.fillRect(handX - 2, handY - 2, 4, 4);

  drawWeaponLocal(sctx, f, handX, handY, weaponPose, pal, compact);
}

function drawSlashArc(ctx, f, moveFrame, move, pal) {
  if (!move || move.projectile || move.counterStance) return;
  if (moveFrame < move.startup || moveFrame >= move.startup + move.active + 3) return;

  const hb = move.hitbox;
  const dir = f.facing;
  const cx = dir === 1 ? f.x + hb.x + hb.w * 0.52 : f.x - hb.x - hb.w * 0.52;
  const cy = f.y + hb.y + hb.h * 0.5;
  const mainCol = move.sparkColor || pal.accent;

  ctx.save();
  if (f.spec.weapon === 'halberd' && !move.antiAir) {
    const len = hb.w + 12;
    const sx = dir === 1 ? f.x + 10 : f.x - 10 - len;
    ctx.fillStyle = pal.primaryDark;
    ctx.fillRect(Math.round(sx), Math.round(cy - 5), Math.round(len), 10);
    ctx.fillStyle = mainCol;
    ctx.fillRect(Math.round(sx + (dir === 1 ? 4 : 2)), Math.round(cy - 3), Math.round(len - 6), 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(sx + (dir === 1 ? 10 : 0)), Math.round(cy - 1), Math.round(len - 10), 2);
    const tipX = Math.round(dir === 1 ? sx + len : sx - 5);
    ctx.fillStyle = mainCol;
    ctx.fillRect(tipX, Math.round(cy - 8), 3, 16);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(tipX + dir, Math.round(cy - 4), 2, 8);
  } else {
    const rx = Math.min(36, Math.max(18, Math.round(hb.w * 0.56)));
    const ry = Math.min(26, Math.max(13, Math.round(hb.h * 0.65)));
    for (let i = -6; i <= 6; i++) {
      const a = i * 0.22;
      const ox = Math.round(Math.cos(a) * rx * dir);
      const oy = Math.round(Math.sin(a) * ry);
      const thick = 7 - Math.floor(Math.abs(i) / 2);
      ctx.fillStyle = pal.primaryDark;
      ctx.fillRect(Math.round(cx + ox - thick / 2), Math.round(cy + oy - thick / 2), thick + 2, thick);
      ctx.fillStyle = mainCol;
      ctx.fillRect(Math.round(cx + ox - thick / 2 + 1), Math.round(cy + oy - thick / 2 + 1), thick, Math.max(2, thick - 2));
      if (Math.abs(i) <= 4) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(cx + ox), Math.round(cy + oy - 1), Math.max(2, thick - 2), 2);
      }
    }
  }
  ctx.restore();
}

export function drawFighter(ctx, f, options = {}) {
  const isGhost = Boolean(options.ghostColor);
  const compact = Boolean(options.compactWeapon);
  const scale = options.scale ?? 1;
  const pal = isGhost
    ? {
        outline: options.ghostColor,
        primary: options.ghostColor,
        primaryLight: options.ghostColor,
        primaryDark: options.ghostColor,
        secondary: options.ghostColor,
        secondaryDark: options.ghostColor,
        trim: '#ffffff',
        skin: options.ghostColor,
        skinDark: options.ghostColor,
        accent: '#ffffff',
        weaponMain: '#ffffff',
        weaponDark: options.ghostColor,
        weaponEdge: '#ffffff',
      }
    : f.flashFrames > 0
      ? {
          outline: '#ffffff',
          primary: '#ffffff',
          primaryLight: '#ffffff',
          primaryDark: '#dce6ff',
          secondary: '#ffffff',
          secondaryDark: '#dce6ff',
          trim: '#ffffff',
          skin: '#ffffff',
          skinDark: '#dce6ff',
          accent: '#ffffff',
          weaponMain: '#ffffff',
          weaponDark: '#ffffff',
          weaponEdge: '#ffffff',
        }
      : f.spec.palette;

  const isHeavy = f.id === 'bram';
  const blocking =
    f.state === FIGHTER_STATE.BLOCK_STAND ||
    f.state === FIGHTER_STATE.BLOCK_CROUCH ||
    f.state === FIGHTER_STATE.PARRY_ACTIVE ||
    f.state === FIGHTER_STATE.PARRY_SUCCESS;

  ctx.save();
  if (isGhost) ctx.globalAlpha = options.ghostAlpha ?? 0.35;

  // Ground shadow
  if (!isGhost && scale === 1) {
    const shadowScale = Math.max(0.42, 1 - (FLOOR_Y - f.y) / 140);
    const sw = Math.round((isHeavy ? 38 : 30) * shadowScale);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(Math.round(f.x - sw / 2), FLOOR_Y - 1, sw, 4);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
    ctx.fillRect(Math.round(f.x - sw / 2 - 3), FLOOR_Y, sw + 6, 2);
  }

  // Render anatomical warrior + crisp 1px silhouette outline to offscreen scratch
  renderFighterToScratch(f, pal, compact);
  stampPixelOutline(pal.outline);

  ctx.save();
  ctx.translate(Math.round(f.x), Math.round(f.y));
  ctx.scale(f.facing * scale, scale);
  ctx.drawImage(outlinedBuf, -SPR_ORIGIN_X, -SPR_ORIGIN_Y);
  ctx.restore();

  if (!isGhost && scale === 1 && f.state === FIGHTER_STATE.ATTACK && f.move) {
    drawSlashArc(ctx, f, f.moveFrame, f.move, pal);
  }

  if (!isGhost && scale === 1) {
    if (blocking) {
      const isParry = f.state === FIGHTER_STATE.PARRY_ACTIVE || f.state === FIGHTER_STATE.PARRY_SUCCESS;
      const sx = Math.round(f.x + f.facing * 17);
      const sy = Math.round(f.y - 31);
      ctx.fillStyle = isParry ? 'rgba(255, 217, 84, 0.30)' : 'rgba(107, 227, 255, 0.24)';
      ctx.fillRect(sx - 4, sy - 15, 8, 30);
      ctx.strokeStyle = isParry ? '#ffd954' : '#7ae8ff';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx - 4.5, sy - 15.5, 9, 31);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - 1, sy - 12, 2, 24);
    } else if (f.state === FIGHTER_STATE.ATTACK && f.move?.counterStance) {
      ctx.strokeStyle = '#75ffaf';
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(f.x - 14) + 0.5, Math.round(f.y - 50) + 0.5, 28, 50);
    }

    if (f.voltMarkTimer > 0) {
      const vy = Math.round(f.y - 28 + Math.sin(f.animTick * 0.35) * 4);
      ctx.fillStyle = '#63f2ff';
      ctx.fillRect(Math.round(f.x - 12), vy, 24, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(f.x - 8), vy - 2, 3, 5);
      ctx.fillStyle = '#63f2ff';
      ctx.fillRect(Math.round(f.x + 6), vy - 2, 3, 5);
    }

    if (f.id === 'bram' && f.forgeHeat) {
      for (let i = 0; i < 5; i++) {
        const fx = f.x + Math.round(Math.sin(f.animTick * 0.18 + i * 1.4) * 15);
        const fy = f.y - 12 - ((f.animTick + i * 11) % 40);
        ctx.fillStyle = i % 2 === 0 ? '#ffd059' : '#ff6a26';
        ctx.fillRect(Math.round(fx), Math.round(fy), 2, 2);
      }
    }

    if (options.showBoxes) {
      const boxes = getFighterBoxes(f);
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255, 220, 60, 0.75)';
      ctx.strokeRect(Math.round(boxes.pushbox.x) + 0.5, Math.round(boxes.pushbox.y) + 0.5, Math.round(boxes.pushbox.w), Math.round(boxes.pushbox.h));
      ctx.strokeStyle = 'rgba(70, 240, 130, 0.9)';
      ctx.strokeRect(Math.round(boxes.hurtbox.x) + 0.5, Math.round(boxes.hurtbox.y) + 0.5, Math.round(boxes.hurtbox.w), Math.round(boxes.hurtbox.h));
      if (boxes.hitbox) {
        ctx.fillStyle = 'rgba(255, 65, 65, 0.25)';
        ctx.fillRect(Math.round(boxes.hitbox.x), Math.round(boxes.hitbox.y), Math.round(boxes.hitbox.w), Math.round(boxes.hitbox.h));
        ctx.strokeStyle = 'rgba(255, 70, 70, 0.95)';
        ctx.strokeRect(Math.round(boxes.hitbox.x) + 0.5, Math.round(boxes.hitbox.y) + 0.5, Math.round(boxes.hitbox.w), Math.round(boxes.hitbox.h));
      }
    }
  }

  ctx.restore();
}

export function drawProjectiles(ctx, projectiles, tick = 0) {
  for (const p of projectiles) {
    drawCustomProjectile(ctx, p, tick);
  }
}
