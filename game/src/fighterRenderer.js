/**
 * Anatomical 16-bit arcade fighter renderer with automatic 1px pixel-outline pass
 * and bespoke move choreography across all 6 fighters:
 * - Dual-wielding off-hand weapons for Vespa (Twin Arc Blades) & Lyra (Twin Jade Fans)
 * - Deep lunge spear stance + spiral lance vortex for Kaze, full-draw bow pose for Sora,
 *   70px burning iron chain extension for Tetsun, and molten hammer ground eruption for Bram
 * - Expressive hit-recoil arching, hexagonal guard shields, and victory spotlight auras
 */

import { FIGHTER_STATE, FLOOR_Y } from './constants.js';
import { getFighterBoxes } from './combat.js';
import { drawCustomProjectile } from './pixelSprites.js';

const SPR_W = 148;
const SPR_H = 104;
const SPR_ORIGIN_X = 68;
const SPR_ORIGIN_Y = 88;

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

function drawWeaponLocal(ctx, f, hx, hy, pose, pal, compact, isOffhand = false) {
  const wType = f.spec.weapon;
  ctx.save();
  ctx.translate(Math.round(hx), Math.round(hy));

  if (wType === 'halberd') {
    const a = compact ? -1.02 : pose === 'thrust' ? 0 : pose === 'overhead' ? -0.95 : pose === 'low' ? 0.36 : pose === 'block' ? -1.32 : -0.34;
    ctx.rotate(a);
    const len = compact ? 32 : 48;
    drawLimbSegment(ctx, -16, 0, len - 14, 0, 2.6, '#73442a', '#b37449');
    const tip = len - 14;
    drawPoly(ctx, [[tip - 4, 1], [tip, 1], [tip - 2, 8], [tip - 6, 7]], pal.primary);
    ctx.fillStyle = pal.trim;
    ctx.fillRect(tip - 3, 2, 2, 5);
    drawPoly(ctx, [[tip - 2, -2], [tip + 15, -7], [tip + 21, -1], [tip + 12, 4], [tip, 2]], pal.weaponDark);
    drawPoly(ctx, [[tip, -2], [tip + 14, -7], [tip + 20, -1], [tip + 9, 1]], pal.weaponMain);
    drawPoly(ctx, [[tip + 5, -5], [tip + 15, -7], [tip + 21, -1], [tip + 13, -2]], pal.weaponEdge);
    ctx.fillStyle = pal.trim;
    ctx.fillRect(tip - 3, -3, 3, 6);
  } else if (wType === 'twinBlades') {
    const a = isOffhand
      ? compact ? 0.75 : pose === 'thrust' ? -0.35 : 0.6
      : compact ? -0.8 : pose === 'thrust' ? 0.06 : pose === 'overhead' ? -1.12 : pose === 'block' ? -1.2 : -0.4;
    ctx.rotate(a);
    ctx.fillStyle = pal.trim;
    ctx.fillRect(-3, -2, 4, 4);
    const blen = isOffhand ? 19 : 24;
    drawPoly(ctx, [[1, -2], [blen - 5, -4], [blen, -1], [blen - 7, 2], [1, 2]], pal.weaponDark);
    drawPoly(ctx, [[2, -2], [blen - 5, -4], [blen - 1, -1], [blen - 10, 0]], pal.weaponMain);
    drawPoly(ctx, [[5, -2], [blen - 5, -4], [blen, -1], [blen - 7, -2]], pal.weaponEdge);
  } else if (wType === 'hammer') {
    const a = compact ? -0.88 : pose === 'thrust' ? 0.22 : pose === 'overhead' ? -1.18 : pose === 'block' ? -1.36 : 0.35;
    ctx.rotate(a);
    const len = compact ? 18 : 26;
    drawLimbSegment(ctx, -8, 0, len - 6, 0, 3.6, '#593b2a', '#916648');
    const headX = len - 8;
    drawPoly(ctx, [
      [headX, -9], [headX + 12, -11], [headX + 16, -8], [headX + 16, 8],
      [headX + 12, 11], [headX, 9],
    ], pal.weaponDark);
    drawPoly(ctx, [
      [headX + 2, -8], [headX + 11, -9], [headX + 14, -6], [headX + 14, 6],
      [headX + 11, 8], [headX + 2, 7],
    ], pal.weaponMain);
    const edge = f.forgeHeat ? '#fff5a6' : pal.weaponEdge;
    const core = f.forgeHeat ? '#ff5719' : pal.trim;
    ctx.fillStyle = edge;
    ctx.fillRect(headX + 11, -8, 4, 16);
    ctx.fillStyle = core;
    ctx.fillRect(headX + 4, -4, 6, 8);
    ctx.fillStyle = '#fff5bd';
    ctx.fillRect(headX + 5, -2, 4, 4);
  } else if (wType === 'jadeFans') {
    const open = isOffhand || compact || pose === 'thrust' || pose === 'overhead' || pose === 'block';
    if (isOffhand) ctx.rotate(0.5);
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
    const a = compact ? -0.25 : pose === 'bowDraw' ? 0 : pose === 'overhead' ? -0.6 : -0.15;
    ctx.rotate(a);
    drawPoly(ctx, [
      [0, -17], [7, -13], [12, -5], [12, 5], [7, 13], [0, 17],
      [4, 11], [8, 4], [8, -4], [4, -11],
    ], pal.weaponDark);
    drawPoly(ctx, [
      [2, -16], [7, -12], [11, -4], [11, 4], [7, 12], [2, 16],
      [5, 10], [9, 3], [9, -3], [5, -10],
    ], pal.weaponMain);
    // Pulled glowing bowstring when drawing or releasing arrow!
    if (pose === 'bowDraw') {
      drawLimbSegment(ctx, 1, -14, -7, 0, 1.3, pal.weaponEdge);
      drawLimbSegment(ctx, -7, 0, 1, 14, 1.3, pal.weaponEdge);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-6, -1, 20, 2);
      ctx.fillStyle = pal.accent;
      ctx.fillRect(11, -3, 4, 6);
    } else {
      ctx.fillStyle = pal.weaponEdge;
      ctx.fillRect(1, -14, 1, 28);
    }
  } else if (wType === 'chainSickle') {
    const a = compact ? -0.65 : pose === 'thrust' ? 0.08 : pose === 'overhead' ? -1.0 : -0.35;
    ctx.rotate(a);
    drawLimbSegment(ctx, -4, 4, 5, -6, 3, '#543525', '#87573b');
    drawPoly(ctx, [[3, -7], [16, -10], [21, -4], [14, -2], [7, -4]], pal.weaponMain);
    drawPoly(ctx, [[6, -8], [16, -10], [21, -4], [14, -5]], pal.weaponEdge);
    const links = compact ? 3 : pose === 'thrust' ? 11 : 4;
    for (let i = 1; i <= links; i++) {
      const lx = pose === 'thrust' ? 5 + i * 5 : -3 - i * 3;
      const ly = pose === 'thrust' ? -2 + Math.sin(i * 0.9) * 2 : 5 + i * 3;
      ctx.fillStyle = i % 2 === 0 ? pal.trim : pal.primaryLight;
      ctx.fillRect(Math.round(lx), Math.round(ly), 3, 2);
    }
  }

  ctx.restore();
}

function drawHeadLocal(ctx, f, hx, hy, pal, tilt = 0) {
  ctx.save();
  ctx.translate(Math.round(hx), Math.round(hy));
  if (tilt !== 0) ctx.rotate(tilt);

  ctx.fillStyle = pal.skinDark;
  ctx.fillRect(-2, 4, 4, 4);
  drawPoly(ctx, [
    [-4, -5], [4, -5], [5, -2], [4, 4],
    [1, 5], [-3, 4], [-5, 0],
  ], pal.skin);
  drawPoly(ctx, [[-4, 2], [3, 3], [1, 5], [-3, 4]], pal.skinDark);
  ctx.fillStyle = pal.outline;
  ctx.fillRect(1, -1, 3, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(2, -1, 1, 1);

  const hg = f.spec.headgear;
  if (hg === 'kasa') {
    ctx.fillStyle = pal.skinDark;
    ctx.fillRect(-4, -4, 9, 2);
    drawPoly(ctx, [[-14, -3], [0, -11], [14, -3], [11, -1], [-11, -1]], pal.trim);
    drawPoly(ctx, [[-9, -4], [0, -10], [9, -4]], pal.primary);
    drawPoly(ctx, [[-4, -8], [0, -11], [4, -8]], pal.trim);
  } else if (hg === 'visor') {
    drawPoly(ctx, [[-7, -6], [4, -7], [6, -2], [-5, -1]], pal.secondary);
    drawPoly(ctx, [[-10, -5], [-4, -7], [-4, -2]], pal.primary);
    drawPoly(ctx, [[-8, -1], [-3, -2], [-4, 2]], pal.accent);
    ctx.fillStyle = pal.outline;
    ctx.fillRect(-1, -2, 6, 3);
    ctx.fillStyle = pal.accent;
    ctx.fillRect(0, -1, 5, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(2, -1, 2, 1);
  } else if (hg === 'helm') {
    drawPoly(ctx, [[-6, -6], [6, -6], [7, 4], [2, 6], [-5, 5]], pal.secondary);
    drawPoly(ctx, [[-5, -6], [5, -6], [5, -2], [-5, -2]], pal.weaponMain);
    drawPoly(ctx, [[-6, -5], [-11, -10], [-6, -9], [-4, -4]], pal.trim);
    drawPoly(ctx, [[5, -5], [10, -10], [6, -9], [3, -4]], pal.trim);
    ctx.fillStyle = pal.outline;
    ctx.fillRect(-1, -1, 7, 3);
    ctx.fillStyle = '#ffae33';
    ctx.fillRect(0, 0, 5, 2);
    ctx.fillStyle = '#fff3b8';
    ctx.fillRect(2, 0, 2, 1);
  } else if (hg === 'crest') {
    drawPoly(ctx, [[-6, -5], [5, -6], [5, -2], [-4, -2], [-7, 4]], '#1c2b30');
    drawPoly(ctx, [[-3, -10], [3, -10], [4, -5], [-4, -5]], '#283d45');
    ctx.fillStyle = pal.trim;
    ctx.fillRect(-4, -6, 8, 2);
    drawPoly(ctx, [[-1, -13], [2, -13], [1, -7], [-2, -7]], pal.accent);
  } else if (hg === 'hood') {
    drawPoly(ctx, [[-9, -3], [-4, -9], [5, -7], [6, -2], [-5, 4]], pal.primary);
    drawPoly(ctx, [[-7, -3], [-3, -8], [4, -6], [-3, -2]], pal.primaryLight);
    ctx.fillStyle = pal.trim;
    ctx.fillRect(1, -6, 3, 2);
  } else if (hg === 'oniMask') {
    drawPoly(ctx, [[-11, -4], [-4, -9], [2, -7], [-6, 5]], '#e8edf5');
    drawPoly(ctx, [[-5, -5], [5, -5], [6, 4], [1, 6], [-4, 4]], pal.primary);
    drawPoly(ctx, [[-2, -5], [-4, -10], [0, -6]], pal.trim);
    drawPoly(ctx, [[3, -5], [6, -10], [5, -5]], pal.trim);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(1, -2, 3, 2);
    ctx.fillRect(1, 2, 2, 2);
    ctx.fillRect(4, 2, 1, 2);
  }

  ctx.restore();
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
    // Dramatic tumbled K.O. knockdown silhouette with raised knee & dropped weapon
    drawLimbSegment(sctx, ox + 4, oy - 5, ox + 18, oy - 9, 5, pal.primaryDark);
    drawLimbSegment(sctx, ox + 18, oy - 9, ox + 24, oy - 2, 5, pal.secondaryDark);
    drawPoly(sctx, [[ox - 13, oy - 11], [ox + 10, oy - 12], [ox + 12, oy - 2], [ox - 11, oy - 2]], pal.primary);
    drawPoly(sctx, [[ox - 6, oy - 10], [ox + 6, oy - 10], [ox + 6, oy - 4], [ox - 6, oy - 4]], pal.secondary);
    sctx.fillStyle = pal.trim;
    sctx.fillRect(ox - 1, oy - 11, 3, 9);
    drawLimbSegment(sctx, ox + 6, oy - 4, ox + 16, oy - 14, 5.5, pal.primary, pal.primaryLight);
    drawLimbSegment(sctx, ox + 16, oy - 14, ox + 21, oy - 2, 5, pal.secondary, pal.trim);
    drawHeadLocal(sctx, f, ox - 17, oy - 7, pal, -0.35);
    drawWeaponLocal(sctx, f, ox - 5, oy - 7, 'thrust', pal, true);
    return;
  }

  const walkStep = Math.floor(f.animTick / 7) % 4;
  const isWalking = f.state === FIGHTER_STATE.WALK_F || f.state === FIGHTER_STATE.WALK_B;
  const idleBob = f.state === FIGHTER_STATE.IDLE ? Math.round(Math.sin(f.animTick * 0.14) * 1.3) : 0;

  let torsoLean = 0;
  let hipDrop = crouching ? 12 : 0;
  let headTilt = 0;
  let weaponPose = 'ready';
  let handOffX = 11;
  let handOffY = 4;
  let backHandOffX = -11;
  let backHandOffY = 10;
  let deepLunge = false;

  if (f.state === FIGHTER_STATE.HITSTUN || f.state === FIGHTER_STATE.WALL_BOUNCE || f.state === FIGHTER_STATE.GUARD_CRUSH) {
    // Dramatic recoil arch: torso snapped back, head whipped back, arms flung wide!
    torsoLean = -11;
    headTilt = -0.34;
    handOffX = -2;
    handOffY = -10;
    backHandOffX = -17;
    backHandOffY = 1;
  } else if (blocking) {
    torsoLean = -4;
    hipDrop = 4;
    weaponPose = 'block';
    handOffX = 14;
    handOffY = -5;
    backHandOffX = 6;
    backHandOffY = 2;
  } else if (f.state === FIGHTER_STATE.DASH_F) {
    torsoLean = 11;
    hipDrop = 5;
    headTilt = 0.12;
    handOffX = 10;
    deepLunge = true;
  } else if (f.state === FIGHTER_STATE.DASH_B) {
    torsoLean = -7;
    hipDrop = 2;
  } else if (f.state === FIGHTER_STATE.ATTACK && f.move) {
    const mf = f.moveFrame;
    if (mf < f.move.startup) {
      torsoLean = -7;
      headTilt = -0.1;
      weaponPose = f.spec.weapon === 'moonBow' ? 'bowDraw' : 'overhead';
      handOffX = f.spec.weapon === 'moonBow' ? 14 : -5;
      handOffY = f.spec.weapon === 'moonBow' ? 0 : -9;
      backHandOffX = f.spec.weapon === 'moonBow' ? -4 : -13;
      backHandOffY = f.spec.weapon === 'moonBow' ? 1 : 8;
    } else if (mf < f.move.startup + f.move.active + 2) {
      if (f.spec.weapon === 'moonBow' && f.move.projectile) {
        // Archer full-draw release stance
        torsoLean = -3;
        weaponPose = 'bowDraw';
        handOffX = 15;
        handOffY = 0;
        backHandOffX = -6;
        backHandOffY = 1;
      } else {
        // Explosive martial lunge strike
        torsoLean = 12;
        headTilt = 0.16;
        hipDrop = f.moveKey === 'low' ? 13 : 5;
        deepLunge = true;
        weaponPose = f.moveKey === 'low' ? 'low' : f.move.antiAir ? 'overhead' : 'thrust';
        handOffX = 21;
        handOffY = f.moveKey === 'low' ? 12 : -1;
        backHandOffX = f.spec.weapon === 'halberd' ? 4 : -14;
        backHandOffY = f.spec.weapon === 'halberd' ? 3 : 6;
      }
    } else {
      torsoLean = 4;
      handOffX = 12;
    }
  } else if (f.state === FIGHTER_STATE.VICTORY) {
    torsoLean = -2;
    weaponPose = 'overhead';
    handOffX = 7;
    handOffY = -15;
    backHandOffX = -10;
    backHandOffY = 4;
  }

  const hipX = ox + Math.round(torsoLean * 0.28);
  const hipY = oy - (isHeavy ? 21 : 19) + hipDrop + idleBob;
  const shoulderX = ox + torsoLean;
  const shoulderY = hipY - (isHeavy ? 18 : 16);

  // Flowing multi-segmented cape / scarf whips straight back during lunges!
  const whip = deepLunge ? -7 : 0;
  const w1 = Math.round(Math.sin(f.animTick * 0.2) * 3);
  const w2 = Math.round(Math.cos(f.animTick * 0.22) * 4);
  drawPoly(sctx, [
    [shoulderX - 4, shoulderY + 1],
    [shoulderX - 16 + whip, shoulderY + 3 + w1],
    [shoulderX - 27 + whip, shoulderY + 9 + w2],
    [shoulderX - 20 + whip, shoulderY + 15 + w2],
    [shoulderX - 7, shoulderY + 9 + w1],
  ], pal.primaryDark);
  drawPoly(sctx, [
    [shoulderX - 5, shoulderY + 2],
    [shoulderX - 16 + whip, shoulderY + 4 + w1],
    [shoulderX - 24 + whip, shoulderY + 8 + w2],
    [shoulderX - 15 + whip, shoulderY + 11 + w1],
  ], pal.accent);

  const gait = [
    { bkx: -6, bfx: -11, fkx: 8, ffx: 11, bl: 0, fl: 0 },
    { bkx: 4, bfx: 2, fkx: -6, ffx: -10, bl: 4, fl: 0 },
    { bkx: 7, bfx: 10, fkx: -4, ffx: -7, bl: 0, fl: 0 },
    { bkx: -5, bfx: -9, fkx: 9, ffx: 12, bl: 0, fl: 4 },
  ];
  const g = deepLunge
    ? { bkx: -10, bfx: -17, fkx: 13, ffx: 15, bl: 0, fl: 0 }
    : isWalking
      ? gait[walkStep]
      : { bkx: -6, bfx: -11, fkx: 8, ffx: 11, bl: 0, fl: 0 };
  const legT = isHeavy ? 7 : 5.5;

  // Back leg
  const bkX = hipX + g.bkx;
  const bkY = Math.round((hipY + oy) * 0.5) - g.bl;
  const bfX = ox + g.bfx;
  const bfY = oy - 2 - g.bl;
  drawLimbSegment(sctx, hipX - 2, hipY, bkX, bkY, legT, pal.primaryDark);
  drawLimbSegment(sctx, bkX, bkY, bfX, bfY, legT - 0.8, pal.primaryDark);
  drawPoly(sctx, [[bfX - 3, bfY - 2], [bfX + 5, bfY - 1], [bfX + 6, bfY + 2], [bfX - 3, bfY + 2]], pal.secondaryDark);

  // Back arm + dual-wield off-hand weapon for Vespa & Lyra!
  const bHandX = shoulderX + backHandOffX;
  const bHandY = shoulderY + backHandOffY;
  drawLimbSegment(sctx, shoulderX - 4, shoulderY + 3, bHandX, bHandY, 4.5, pal.primaryDark);
  sctx.fillStyle = pal.secondaryDark;
  sctx.fillRect(Math.round(bHandX - 2), Math.round(bHandY - 2), 4, 4);
  if (f.spec.weapon === 'twinBlades' || f.spec.weapon === 'jadeFans') {
    drawWeaponLocal(sctx, f, bHandX, bHandY, weaponPose, pal, compact, true);
  }

  // Flared warrior hakama / armored tassets
  const skirtW = isHeavy ? 12 : 9;
  drawPoly(sctx, [
    [hipX - skirtW + 1, hipY - 2],
    [hipX + skirtW - 1, hipY - 2],
    [hipX + skirtW + 5, hipY + 9],
    [hipX - skirtW - 4, hipY + 9],
  ], pal.primaryDark);
  drawPoly(sctx, [
    [hipX - skirtW + 3, hipY - 1],
    [hipX + skirtW - 2, hipY - 1],
    [hipX + skirtW + 2, hipY + 7],
    [hipX - skirtW, hipY + 7],
  ], pal.primary);
  drawPoly(sctx, [[hipX - 2, hipY], [hipX + 2, hipY], [hipX + 3, hipY + 8], [hipX - 1, hipY + 8]], pal.trim);

  // Tapered athletic warrior torso
  const sw = isHeavy ? 11 : 8;
  const ww = isHeavy ? 8 : 6;
  drawPoly(sctx, [
    [shoulderX - sw, shoulderY],
    [shoulderX + sw, shoulderY],
    [hipX + ww, hipY],
    [hipX - ww, hipY],
  ], pal.primary);
  drawPoly(sctx, [
    [shoulderX, shoulderY],
    [shoulderX + sw, shoulderY],
    [hipX + ww, hipY],
    [hipX + 1, hipY],
  ], pal.primaryLight);
  drawPoly(sctx, [
    [shoulderX - sw + 3, shoulderY + 2],
    [shoulderX + sw - 2, shoulderY + 2],
    [hipX + ww - 2, hipY - 3],
    [hipX - ww + 3, hipY - 3],
  ], pal.secondary);
  drawLimbSegment(sctx, shoulderX - sw + 3, shoulderY + 2, hipX + ww - 3, hipY - 3, 2, pal.primaryDark);
  drawLimbSegment(sctx, hipX - ww - 1, hipY - 1, hipX + ww + 1, hipY - 1, 3, pal.trim);
  sctx.fillStyle = '#ffffff';
  sctx.fillRect(hipX - 1, hipY - 2, 3, 3);

  // Front leg
  const fkX = hipX + g.fkx;
  const fkY = Math.round((hipY + oy) * 0.5) - g.fl;
  const ffX = ox + g.ffx;
  const ffY = oy - 2 - g.fl;
  drawLimbSegment(sctx, hipX + 2, hipY, fkX, fkY, legT, pal.primary, pal.primaryLight);
  drawLimbSegment(sctx, fkX, fkY, ffX, ffY, legT - 0.6, pal.primary, pal.primaryLight);
  drawLimbSegment(sctx, fkX, fkY + 2, ffX, ffY - 2, 2.5, pal.trim);
  drawPoly(sctx, [[ffX - 3, ffY - 2], [ffX + 6, ffY - 1], [ffX + 7, ffY + 2], [ffX - 3, ffY + 2]], pal.secondary);
  sctx.fillStyle = pal.trim;
  sctx.fillRect(ffX + 1, ffY - 1, 4, 2);

  // Shoulder pauldron
  drawPoly(sctx, [
    [shoulderX + 2, shoulderY - 3],
    [shoulderX + sw + 3, shoulderY - 1],
    [shoulderX + sw + 2, shoulderY + 5],
    [shoulderX + 1, shoulderY + 4],
  ], pal.primaryLight);
  sctx.fillStyle = pal.trim;
  sctx.fillRect(shoulderX + 3, shoulderY - 2, sw - 2, 2);

  // Head & headgear with dynamic tilt
  drawHeadLocal(sctx, f, shoulderX + 2, shoulderY - 7, pal, headTilt);

  // Front arm & main weapon rig
  const handX = shoulderX + handOffX;
  const handY = shoulderY + 5 + handOffY;
  const elbowX = Math.round((shoulderX + handX) * 0.5) - 2;
  const elbowY = Math.round((shoulderY + handY) * 0.5) + 3;
  drawLimbSegment(sctx, shoulderX + 4, shoulderY + 3, elbowX, elbowY, 4.5, pal.primary, pal.primaryLight);
  drawLimbSegment(sctx, elbowX, elbowY, handX, handY, 4.2, pal.secondary, pal.trim);
  sctx.fillStyle = pal.trim;
  sctx.fillRect(Math.round(handX - 2), Math.round(handY - 2), 4, 4);

  drawWeaponLocal(sctx, f, handX, handY, weaponPose, pal, compact, false);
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
    // Kaze signature Spiral Lance Vortex: tapered fiery lance beam + coiling wind rings!
    const len = hb.w + 16;
    const sx = dir === 1 ? f.x + 12 : f.x - 12 - len;
    const tipX = Math.round(dir === 1 ? sx + len : sx);
    // Tapered outer crimson lance aura
    drawPoly(ctx, [
      [dir === 1 ? sx : sx + len, cy - 3],
      [tipX - dir * 10, cy - 7],
      [tipX + dir * 6, cy],
      [tipX - dir * 10, cy + 7],
      [dir === 1 ? sx : sx + len, cy + 3],
    ], pal.primaryDark);
    drawPoly(ctx, [
      [dir === 1 ? sx + 4 : sx + len - 4, cy - 2],
      [tipX - dir * 8, cy - 5],
      [tipX + dir * 4, cy],
      [tipX - dir * 8, cy + 5],
      [dir === 1 ? sx + 4 : sx + len - 4, cy + 2],
    ], mainCol);
    // Razor white core needle
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(sx + (dir === 1 ? 8 : 2)), Math.round(cy - 1), Math.round(len - 10), 2);
    // Coiling spiral wind rings wrapping around shaft!
    for (let k = 0; k < 3; k++) {
      const rx = Math.round(sx + (dir === 1 ? 14 + k * 15 : len - 14 - k * 15));
      const rh = 7 + k * 2;
      ctx.fillStyle = '#ffe48a';
      ctx.fillRect(rx, Math.round(cy - rh), 2, rh * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(rx + dir, Math.round(cy - rh + 2), 1, Math.max(2, rh * 2 - 4));
    }
  } else if (f.spec.weapon === 'twinBlades') {
    // Vespa signature Twin X-Slash electric cross arcs
    for (const sign of [-1, 1]) {
      for (let i = -14; i <= 14; i++) {
        const pxX = Math.round(cx + i * dir);
        const pxY = Math.round(cy + i * 0.72 * sign);
        const thick = Math.abs(i) < 8 ? 4 : 2;
        ctx.fillStyle = pal.primaryDark;
        ctx.fillRect(pxX - 1, pxY - 2, 3, thick + 2);
        ctx.fillStyle = mainCol;
        ctx.fillRect(pxX, pxY - 1, 2, thick);
        if (Math.abs(i) < 10) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(pxX, pxY, 1, 1);
        }
      }
    }
  } else if (f.spec.weapon === 'chainSickle' && move.pullTarget) {
    // Tetsun 70px burning chain whip extending right across the screen!
    const len = hb.w + 8;
    const sx = f.x + dir * 14;
    for (let d = 0; d < len; d += 5) {
      const lx = Math.round(sx + dir * d);
      const ly = Math.round(cy + Math.sin(d * 0.25) * 3);
      ctx.fillStyle = '#140908';
      ctx.fillRect(lx - 1, ly - 2, 5, 5);
      ctx.fillStyle = d % 10 === 0 ? '#ffd942' : '#ff6c26';
      ctx.fillRect(lx, ly - 1, 3, 3);
    }
    const tipX = Math.round(sx + dir * len);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(tipX - 3, Math.round(cy - 5), 6, 10);
  } else if (f.spec.weapon === 'hammer' && move.damage >= 120) {
    // Bram molten ground eruption pillars + heavy arc
    const gx = Math.round(f.x + dir * (hb.x + hb.w * 0.6));
    drawPoly(ctx, [[gx - 12, FLOOR_Y], [gx - 4, FLOOR_Y - 24], [gx + 4, FLOOR_Y - 30], [gx + 14, FLOOR_Y]], '#ff6a1c');
    drawPoly(ctx, [[gx - 6, FLOOR_Y], [gx, FLOOR_Y - 22], [gx + 8, FLOOR_Y]], '#ffe48a');
  } else {
    // Tapered sweeping crescent arc
    const rx = Math.min(38, Math.max(18, Math.round(hb.w * 0.58)));
    const ry = Math.min(28, Math.max(14, Math.round(hb.h * 0.68)));
    for (let i = -7; i <= 7; i++) {
      const a = i * 0.2;
      const ox = Math.round(Math.cos(a) * rx * dir);
      const oy = Math.round(Math.sin(a) * ry);
      const thick = Math.max(1, 7 - Math.floor(Math.abs(i) * 0.85));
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

  // Victory golden spotlight pillar behind winner
  if (!isGhost && scale === 1 && f.state === FIGHTER_STATE.VICTORY) {
    const vGrad = ctx.createLinearGradient(0, FLOOR_Y - 76, 0, FLOOR_Y);
    vGrad.addColorStop(0, 'rgba(255, 224, 120, 0)');
    vGrad.addColorStop(1, 'rgba(255, 224, 120, 0.22)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(Math.round(f.x - 18), FLOOR_Y - 76, 36, 76);
  }

  // Ground shadow
  if (!isGhost && scale === 1) {
    const shadowScale = Math.max(0.42, 1 - (FLOOR_Y - f.y) / 140);
    const sw = Math.round((isHeavy ? 40 : 32) * shadowScale);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.fillRect(Math.round(f.x - sw / 2), FLOOR_Y - 1, sw, 4);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
    ctx.fillRect(Math.round(f.x - sw / 2 - 3), FLOOR_Y, sw + 6, 2);
  }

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
      // Hexagonal guard energy barrier
      drawPoly(ctx, [
        [sx, sy - 17], [sx + 7, sy - 9], [sx + 7, sy + 9],
        [sx, sy + 17], [sx - 7, sy + 9], [sx - 7, sy - 9],
      ], isParry ? 'rgba(255, 217, 84, 0.34)' : 'rgba(107, 227, 255, 0.24)');
      ctx.strokeStyle = isParry ? '#ffe478' : '#7ae8ff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 17);
      ctx.lineTo(sx + 7, sy - 9);
      ctx.lineTo(sx + 7, sy + 9);
      ctx.lineTo(sx, sy + 17);
      ctx.lineTo(sx - 7, sy + 9);
      ctx.lineTo(sx - 7, sy - 9);
      ctx.closePath();
      ctx.stroke();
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
      for (let i = 0; i < 6; i++) {
        const fx = f.x + Math.round(Math.sin(f.animTick * 0.18 + i * 1.2) * 16);
        const fy = f.y - 10 - ((f.animTick + i * 11) % 42);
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
