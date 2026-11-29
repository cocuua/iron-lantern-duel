/**
 * High-detail 16-bit martial-arts fighter renderer (50-56px logical sprites):
 * - Tapered warrior torso, flared hakama/coat hems, rounded pixel heads, dynamic scarf/cape
 * - Wide bent-knee martial stance with foreground lit leg vs background shaded leg depth occlusion
 * - Detailed iconic weapons, multi-layered crescent/lance smear arcs, EX afterimages & trait auras
 */

import { FIGHTER_STATE, FLOOR_Y } from './constants.js';
import { getFighterBoxes } from './combat.js';
import { drawCustomProjectile } from './pixelSprites.js';

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawShadedLimb(ctx, x, y, w, h, main, hi, dark, outline) {
  px(ctx, x - 1, y - 1, w + 2, h + 2, outline);
  px(ctx, x, y, w, h, main);
  if (w >= 4) {
    px(ctx, x, y, 1, h, hi);
    px(ctx, x + w - 1, y, 1, h, dark);
  }
  if (h >= 4) {
    px(ctx, x, y, w, 1, hi);
    px(ctx, x, y + h - 1, w, 1, dark);
  }
}

function drawRoundedPixelBox(ctx, x, y, w, h, main, hi, dark, outline) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  // Corner-trimmed outline for organic 16-bit silhouette instead of boxy rectangles
  px(ctx, rx, ry - 1, w, h + 2, outline);
  px(ctx, rx - 1, ry, w + 2, h, outline);
  px(ctx, rx, ry, w, h, main);
  px(ctx, rx + 1, ry, Math.max(1, w - 2), 1, hi);
  px(ctx, rx, ry + 1, 1, Math.max(1, h - 2), hi);
  px(ctx, rx + w - 1, ry + 1, 1, Math.max(1, h - 2), dark);
  px(ctx, rx + 1, ry + h - 1, Math.max(1, w - 2), 1, dark);
}

function drawWeaponRig(ctx, f, handX, handY, pose, pal, compact = false) {
  const wType = f.spec.weapon;
  ctx.save();
  ctx.translate(Math.round(handX), Math.round(handY));
  ctx.scale(f.facing, 1);

  if (wType === 'halberd') {
    const angle = compact
      ? -1.05
      : pose === 'thrust'
        ? 0
        : pose === 'overhead'
          ? -0.92
          : pose === 'low'
            ? 0.34
            : pose === 'block'
              ? -1.3
              : -0.36;
    ctx.rotate(angle);
    const shaftLen = compact ? 34 : 46;
    px(ctx, -16, -2, shaftLen + 2, 4, pal.outline);
    px(ctx, -15, -1, shaftLen, 2, '#73442a');
    px(ctx, -14, -1, shaftLen - 2, 1, '#a66942');
    const tipBase = shaftLen - 18;
    // Crimson spear tassel
    px(ctx, tipBase - 2, 2, 5, 6, pal.outline);
    px(ctx, tipBase - 1, 2, 3, 5, pal.primary);
    px(ctx, tipBase, 3, 1, 3, pal.trim);
    // Curved crescent halberd blade
    px(ctx, tipBase + 2, -7, 16, 12, pal.outline);
    px(ctx, tipBase + 3, -6, 14, 9, pal.weaponDark);
    px(ctx, tipBase + 4, -6, 12, 5, pal.weaponMain);
    px(ctx, tipBase + 6, -6, 11, 2, pal.weaponEdge);
    px(ctx, tipBase + 15, -3, 5, 4, pal.outline);
    px(ctx, tipBase + 15, -2, 4, 2, pal.weaponEdge);
    px(ctx, tipBase + 1, -3, 4, 6, pal.trim);
  } else if (wType === 'twinBlades') {
    const angle = compact ? -0.75 : pose === 'thrust' ? 0.08 : pose === 'overhead' ? -1.1 : pose === 'block' ? -1.2 : -0.4;
    ctx.rotate(angle);
    px(ctx, -4, -3, 25, 6, pal.outline);
    px(ctx, -3, -2, 5, 4, pal.trim);
    px(ctx, 2, -2, 18, 4, pal.weaponDark);
    px(ctx, 3, -2, 17, 2, pal.weaponMain);
    px(ctx, 6, -2, 14, 1, pal.weaponEdge);
    px(ctx, 18, -3, 3, 2, pal.weaponEdge);
  } else if (wType === 'hammer') {
    const angle = compact ? -0.9 : pose === 'thrust' ? 0.24 : pose === 'overhead' ? -1.15 : pose === 'block' ? -1.35 : 0.36;
    ctx.rotate(angle);
    const hLen = compact ? 20 : 28;
    px(ctx, -8, -3, hLen + 2, 6, pal.outline);
    px(ctx, -7, -2, hLen, 4, '#593b2a');
    px(ctx, -6, -2, hLen - 2, 1, '#8c6145');
    const headX = hLen - 11;
    px(ctx, headX, -11, 16, 22, pal.outline);
    px(ctx, headX + 1, -10, 14, 20, pal.weaponDark);
    px(ctx, headX + 2, -9, 11, 16, pal.weaponMain);
    const edgeCol = f.forgeHeat ? '#fff099' : pal.weaponEdge;
    const coreCol = f.forgeHeat ? '#ff6a26' : pal.trim;
    px(ctx, headX + 10, -9, 5, 18, edgeCol);
    px(ctx, headX + 4, -4, 6, 8, coreCol);
    px(ctx, headX + 5, -2, 4, 4, '#fff2b3');
  } else if (wType === 'jadeFans') {
    const open = compact || pose === 'thrust' || pose === 'overhead' || pose === 'block';
    const w = open ? 15 : 11;
    const h = open ? 15 : 6;
    px(ctx, -2, -h / 2 - 1, w + 3, h + 2, pal.outline);
    px(ctx, -1, -h / 2, w + 1, h, pal.weaponDark);
    px(ctx, 0, -h / 2 + 1, w - 1, h - 2, pal.weaponMain);
    px(ctx, w - 4, -h / 2 + 1, 4, h - 2, pal.weaponEdge);
    if (open) {
      px(ctx, 2, -3, w - 4, 1, pal.primaryDark);
      px(ctx, 2, 0, w - 4, 1, pal.primaryDark);
      px(ctx, 2, 3, w - 4, 1, pal.primaryDark);
    }
    px(ctx, -1, -2, 4, 4, pal.trim);
  }

  ctx.restore();
}

function drawHeadAndGear(ctx, f, hx, hy, hw, hh, pal) {
  drawRoundedPixelBox(ctx, hx, hy, hw, hh, pal.skin, pal.skin, pal.skinDark, pal.outline);

  // Expressive face & headband / scarf collar
  const eyeX = f.facing === 1 ? hx + hw - 4 : hx + 2;
  px(ctx, eyeX, hy + 4, 2, 2, pal.outline);
  px(ctx, eyeX + (f.facing === 1 ? 1 : 0), hy + 4, 1, 1, '#ffffff');
  // Chin / collar scarf wrap
  px(ctx, hx - 1, hy + hh - 2, hw + 2, 3, pal.outline);
  px(ctx, hx, hy + hh - 1, hw, 2, pal.primaryDark);

  const hg = f.spec.headgear;
  if (hg === 'kasa') {
    // Wide conical ronin kasa with shadow across brow
    px(ctx, hx, hy, hw, 2, pal.skinDark);
    px(ctx, hx - 9, hy - 2, hw + 18, 4, pal.outline);
    px(ctx, hx - 8, hy - 1, hw + 16, 2, pal.trim);
    px(ctx, hx - 5, hy - 5, hw + 10, 4, pal.outline);
    px(ctx, hx - 4, hy - 4, hw + 8, 3, pal.primary);
    px(ctx, hx - 2, hy - 7, hw + 4, 3, pal.outline);
    px(ctx, hx - 1, hy - 6, hw + 2, 2, pal.trim);
  } else if (hg === 'visor') {
    // Sleek cyber-shinobi hood, twin hair spikes & glowing visor
    px(ctx, hx - 2, hy - 4, hw + 4, 6, pal.outline);
    px(ctx, hx - 1, hy - 3, hw + 2, 4, pal.secondary);
    px(ctx, hx + (f.facing === 1 ? -5 : hw + 1), hy - 3, 5, 3, pal.primary);
    px(ctx, hx + (f.facing === 1 ? -3 : hw), hy, 3, 2, pal.accent);
    // Glowing cyan visor
    px(ctx, hx + (f.facing === 1 ? 3 : 1), hy + 3, 6, 3, pal.outline);
    px(ctx, hx + (f.facing === 1 ? 4 : 2), hy + 4, 5, 2, pal.accent);
    px(ctx, hx + (f.facing === 1 ? 6 : 2), hy + 4, 2, 1, '#ffffff');
  } else if (hg === 'helm') {
    // Horned foundry iron helm with glowing forge slit
    drawRoundedPixelBox(ctx, hx - 1, hy - 3, hw + 2, hh + 2, pal.secondary, pal.weaponMain, pal.secondaryDark, pal.outline);
    px(ctx, hx - 5, hy - 6, 5, 4, pal.outline);
    px(ctx, hx - 4, hy - 5, 3, 3, pal.trim);
    px(ctx, hx + hw, hy - 6, 5, 4, pal.outline);
    px(ctx, hx + hw + 1, hy - 5, 3, 3, pal.trim);
    px(ctx, hx + (f.facing === 1 ? 4 : 1), hy + 3, 6, 3, pal.outline);
    px(ctx, hx + (f.facing === 1 ? 5 : 2), hy + 4, 4, 2, '#ffae33');
    px(ctx, hx + (f.facing === 1 ? 7 : 2), hy + 4, 2, 1, '#fff2b3');
  } else if (hg === 'crest') {
    // Flowing dark hair, side locks, gold hairpiece & jade plume
    px(ctx, hx - 2, hy - 2, hw + 4, 5, pal.outline);
    px(ctx, hx - 1, hy - 1, hw + 2, 3, '#1f2b30');
    px(ctx, hx + (f.facing === 1 ? -2 : hw - 1), hy + 2, 3, 6, '#1f2b30');
    px(ctx, hx + 2, hy - 6, hw - 4, 5, pal.outline);
    px(ctx, hx + 3, hy - 5, hw - 6, 3, '#2d3f47');
    px(ctx, hx + 1, hy - 4, hw - 2, 2, pal.trim);
    px(ctx, hx + Math.floor(hw / 2) - 1, hy - 9, 3, 5, pal.accent);
  }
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
    const len = hb.w + 10;
    const sx = dir === 1 ? f.x + 8 : f.x - 8 - len;
    px(ctx, sx, cy - 4, len, 8, pal.primaryDark);
    px(ctx, sx + (dir === 1 ? 4 : 2), cy - 3, len - 6, 6, mainCol);
    px(ctx, sx + (dir === 1 ? 10 : 0), cy - 1, len - 10, 2, '#ffffff');
    const tipX = dir === 1 ? sx + len : sx - 4;
    px(ctx, tipX, cy - 6, 3, 12, mainCol);
    px(ctx, tipX + dir, cy - 3, 2, 6, '#ffffff');
  } else {
    const rx = Math.min(34, Math.max(16, Math.round(hb.w * 0.55)));
    const ry = Math.min(24, Math.max(12, Math.round(hb.h * 0.65)));
    for (let i = -5; i <= 5; i++) {
      const a = i * 0.24;
      const ox = Math.round(Math.cos(a) * rx * dir);
      const oy = Math.round(Math.sin(a) * ry);
      const thick = 6 - Math.floor(Math.abs(i) / 2);
      px(ctx, cx + ox - thick / 2, cy + oy - thick / 2, thick + 2, thick, pal.primaryDark);
      px(ctx, cx + ox - thick / 2 + 1, cy + oy - thick / 2 + 1, thick, Math.max(2, thick - 2), mainCol);
      if (Math.abs(i) <= 3) {
        px(ctx, cx + ox, cy + oy - 1, Math.max(2, thick - 2), 2, '#ffffff');
      }
    }
  }
  ctx.restore();
}

export function drawFighter(ctx, f, options = {}) {
  const isGhost = Boolean(options.ghostColor);
  const compact = Boolean(options.compactWeapon);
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

  ctx.save();
  if (isGhost) ctx.globalAlpha = options.ghostAlpha ?? 0.35;

  // Ground shadow
  if (!isGhost) {
    const shadowScale = Math.max(0.42, 1 - (FLOOR_Y - f.y) / 140);
    const sw = Math.round((isHeavy ? 34 : 26) * shadowScale);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.fillRect(Math.round(f.x - sw / 2), FLOOR_Y - 1, sw, 4);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(Math.round(f.x - sw / 2 - 2), FLOOR_Y, sw + 4, 2);
  }

  // Expressive knocked-down / defeated fighter pose
  if (knocked) {
    const dir = f.facing;
    const gx = Math.round(f.x);
    const gy = Math.round(f.y);
    drawShadedLimb(ctx, gx + dir * 9, gy - 8, 12, 6, pal.primaryDark, pal.primary, pal.primaryDark, pal.outline);
    drawRoundedPixelBox(ctx, gx - 12, gy - 11, 21, 10, pal.primary, pal.primaryLight, pal.primaryDark, pal.outline);
    px(ctx, gx - 8, gy - 9, 13, 6, pal.secondary);
    px(ctx, gx - 10, gy - 6, 17, 2, pal.trim);
    drawShadedLimb(ctx, gx + dir * 10, gy - 11, 10, 6, pal.primary, pal.primaryLight, pal.primaryDark, pal.outline);
    const headX = dir === 1 ? gx - 21 : gx + 10;
    drawRoundedPixelBox(ctx, headX, gy - 10, 10, 9, pal.skin, pal.skin, pal.skinDark, pal.outline);
    px(ctx, headX + 2, gy - 7, 5, 2, pal.outline);
    drawWeaponRig(ctx, f, gx - dir * 5, gy - 7, 'thrust', pal, true);
    ctx.restore();
    return;
  }

  const walkStep = Math.floor(f.animTick / 7) % 4;
  const isWalking = f.state === FIGHTER_STATE.WALK_F || f.state === FIGHTER_STATE.WALK_B;
  const idleBob = f.state === FIGHTER_STATE.IDLE && Math.floor(f.animTick / 16) % 2 === 1 ? 1 : 0;

  let leanX = 0;
  let weaponPose = 'ready';
  let frontArmExt = 7;
  let frontArmYOff = 0;

  if (f.state === FIGHTER_STATE.HITSTUN || f.state === FIGHTER_STATE.WALL_BOUNCE || f.state === FIGHTER_STATE.GUARD_CRUSH) {
    leanX = -f.facing * (f.hitReactFrames > 3 ? 6 : 3);
    frontArmExt = -3;
    frontArmYOff = -4;
  } else if (blocking) {
    leanX = -f.facing * 3;
    weaponPose = 'block';
    frontArmExt = 9;
    frontArmYOff = -4;
  } else if (f.state === FIGHTER_STATE.DASH_F) {
    leanX = f.facing * 6;
    frontArmExt = 4;
  } else if (f.state === FIGHTER_STATE.DASH_B) {
    leanX = -f.facing * 4;
    frontArmExt = 2;
  } else if (f.state === FIGHTER_STATE.ATTACK && f.move) {
    const mf = f.moveFrame;
    if (mf < f.move.startup) {
      leanX = -f.facing * 4;
      weaponPose = 'overhead';
      frontArmExt = -3;
      frontArmYOff = -5;
    } else if (mf < f.move.startup + f.move.active) {
      leanX = f.facing * 6;
      weaponPose = f.moveKey === 'low' ? 'low' : f.move.antiAir ? 'overhead' : 'thrust';
      frontArmExt = 15;
      frontArmYOff = f.moveKey === 'low' ? 10 : -2;
    } else {
      leanX = f.facing * 2;
      weaponPose = 'ready';
      frontArmExt = 7;
    }
  } else if (f.state === FIGHTER_STATE.VICTORY) {
    weaponPose = 'overhead';
    frontArmExt = 4;
    frontArmYOff = -12;
  }

  const baseX = Math.round(f.x + leanX);
  const footY = Math.round(f.y);
  const torsoW = isHeavy ? 18 : 14;
  const torsoH = crouching ? 14 : isHeavy ? 20 : 18;
  const legH = crouching ? 10 : isHeavy ? 18 : 17;
  const torsoY = footY - legH - torsoH + idleBob;
  const torsoX = baseX - Math.floor(torsoW / 2);

  // Flowing two-segment martial sash / scarf behind torso
  const wave1 = Math.round(Math.sin(f.animTick * 0.2) * 2);
  const wave2 = Math.round(Math.cos(f.animTick * 0.22) * 3);
  const backDir = -f.facing;
  drawRoundedPixelBox(ctx, baseX + backDir * 10 - 3, torsoY + 2 + wave1, 8, 5, pal.primaryDark, pal.accent, pal.primaryDark, pal.outline);
  drawRoundedPixelBox(ctx, baseX + backDir * 17 - 3, torsoY + 5 + wave2, 7, 4, pal.accent, pal.trim, pal.primaryDark, pal.outline);

  // Dynamic bent-knee martial stance (wide planted feet, not stiff straight sticks!)
  const gait = [
    { bKneeX: -5, bFootX: -7, fKneeX: 6, fFootX: 8, bl: 0, fl: 0 },
    { bKneeX: 2, bFootX: 1, fKneeX: -5, fFootX: -7, bl: 3, fl: 0 },
    { bKneeX: 5, bFootX: 7, fKneeX: -4, fFootX: -5, bl: 0, fl: 0 },
    { bKneeX: -4, bFootX: -6, fKneeX: 6, fFootX: 8, bl: 0, fl: 3 },
  ];
  const g = isWalking ? gait[walkStep] : { bKneeX: -5, bFootX: -8, fKneeX: 6, fFootX: 8, bl: 0, fl: 0 };
  const legW = isHeavy ? 6 : 5;
  const halfLeg = Math.floor(legH / 2);

  // Back leg: thigh -> knee -> angled shin -> boot (darker shaded for clear depth!)
  const bThighX = baseX + g.bKneeX * f.facing - Math.floor(legW / 2);
  const bFootX = baseX + g.bFootX * f.facing - Math.floor(legW / 2);
  drawShadedLimb(ctx, bThighX, footY - legH - g.bl, legW, halfLeg + 1, pal.primaryDark, pal.primaryDark, pal.outline, pal.outline);
  drawShadedLimb(ctx, bFootX, footY - halfLeg - g.bl, legW, halfLeg - 2, pal.primaryDark, pal.secondaryDark, pal.outline, pal.outline);
  drawShadedLimb(ctx, bFootX - (f.facing === -1 ? 2 : 0), footY - 4 - g.bl, legW + 2, 4, pal.secondaryDark, pal.secondaryDark, pal.outline, pal.outline);

  // Back arm
  const backArmX = torsoX + (f.facing === 1 ? -4 : torsoW - 2);
  drawRoundedPixelBox(ctx, backArmX, torsoY + 3, 6, 9, pal.primaryDark, pal.secondaryDark, pal.outline, pal.outline);

  // Flared martial hakama / coat skirt hem overlapping upper thighs
  drawRoundedPixelBox(ctx, torsoX - 2, torsoY + torsoH - 4, torsoW + 4, 8, pal.primaryDark, pal.primary, pal.outline, pal.outline);
  px(ctx, torsoX, torsoY + torsoH - 3, torsoW, 5, pal.primary);
  px(ctx, baseX - 1, torsoY + torsoH - 2, 2, 6, pal.trim);

  // Tapered upper warrior torso + oblique gi lapel + armored shoulders
  drawRoundedPixelBox(ctx, torsoX, torsoY, torsoW, torsoH - 2, pal.primary, pal.primaryLight, pal.primaryDark, pal.outline);
  // Broad shoulder flare
  drawRoundedPixelBox(ctx, torsoX - 2, torsoY, torsoW + 4, 6, pal.primary, pal.primaryLight, pal.primaryDark, pal.outline);
  // Diagonal lapel tunic & chestplate
  px(ctx, torsoX + 3, torsoY + 2, torsoW - 6, torsoH - 7, pal.secondary);
  px(ctx, torsoX + 4, torsoY + 2, torsoW - 8, 2, pal.secondaryDark);
  px(ctx, torsoX + 4, torsoY + 5, 2, torsoH - 10, pal.primaryDark);
  // Sash belt + gold buckle
  px(ctx, torsoX - 1, torsoY + torsoH - 5, torsoW + 2, 3, pal.trim);
  px(ctx, baseX - 2, torsoY + torsoH - 5, 4, 3, '#ffffff');
  // Front shoulder pauldron
  drawRoundedPixelBox(
    ctx,
    torsoX + (f.facing === 1 ? torsoW - 5 : -2),
    torsoY - 1,
    7,
    6,
    pal.primaryLight,
    pal.trim,
    pal.primaryDark,
    pal.outline
  );

  // Front leg: bent thigh -> forward shin -> armored boot (lit foreground depth!)
  const fThighX = baseX + g.fKneeX * f.facing - Math.floor(legW / 2);
  const fFootX = baseX + g.fFootX * f.facing - Math.floor(legW / 2);
  drawShadedLimb(ctx, fThighX, footY - legH - g.fl, legW, halfLeg + 1, pal.primary, pal.primaryLight, pal.primaryDark, pal.outline);
  drawShadedLimb(ctx, fFootX, footY - halfLeg - g.fl, legW, halfLeg - 2, pal.primary, pal.primaryLight, pal.primaryDark, pal.outline);
  px(ctx, fFootX, footY - 8 - g.fl, legW, 2, pal.trim);
  drawShadedLimb(ctx, fFootX - (f.facing === -1 ? 2 : 0), footY - 4 - g.fl, legW + 2, 4, pal.secondary, pal.trim, pal.secondaryDark, pal.outline);

  // Head & iconic silhouette headgear
  const headW = isHeavy ? 12 : 10;
  const headH = 10;
  const headX = baseX - Math.floor(headW / 2) + f.facing;
  const headY = torsoY - headH - 1;
  drawHeadAndGear(ctx, f, headX, headY, headW, headH, pal);

  // Front arm forearm & gauntlet + weapon rig
  const handX = baseX + f.facing * frontArmExt;
  const handY = torsoY + 7 + frontArmYOff;
  drawRoundedPixelBox(ctx, Math.min(baseX, handX) - 1, handY - 2, Math.abs(handX - baseX) + 4, 5, pal.primary, pal.primaryLight, pal.primaryDark, pal.outline);
  drawRoundedPixelBox(ctx, handX - 3, handY - 3, 6, 6, pal.secondary, pal.trim, pal.secondaryDark, pal.outline);
  drawWeaponRig(ctx, f, handX, handY, weaponPose, pal, compact);

  if (!isGhost && f.state === FIGHTER_STATE.ATTACK && f.move) {
    drawSlashArc(ctx, f, f.moveFrame, f.move, pal);
  }

  // Distinct readable Guard Shield / Just Parry aura / Jade Counter / Volt Mark / Forge Heat
  if (!isGhost) {
    if (blocking) {
      const isParry = f.state === FIGHTER_STATE.PARRY_ACTIVE || f.state === FIGHTER_STATE.PARRY_SUCCESS;
      const sx = Math.round(f.x + f.facing * 15);
      const sy = Math.round(f.y - 31);
      ctx.fillStyle = isParry ? 'rgba(255, 217, 84, 0.28)' : 'rgba(107, 227, 255, 0.22)';
      ctx.fillRect(sx - 4, sy - 14, 8, 28);
      ctx.strokeStyle = isParry ? '#ffd954' : '#7ae8ff';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx - 4.5, sy - 14.5, 9, 29);
      px(ctx, sx - 1, sy - 11, 2, 22, '#ffffff');
    } else if (f.state === FIGHTER_STATE.ATTACK && f.move?.counterStance) {
      ctx.strokeStyle = '#75ffaf';
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(f.x - 14) + 0.5, Math.round(f.y - 50) + 0.5, 28, 50);
    }

    if (f.voltMarkTimer > 0) {
      const vy = Math.round(f.y - 28 + Math.sin(f.animTick * 0.35) * 4);
      px(ctx, f.x - 12, vy, 24, 1, '#63f2ff');
      px(ctx, f.x - 8, vy - 2, 3, 5, '#ffffff');
      px(ctx, f.x + 6, vy - 2, 3, 5, '#63f2ff');
    }

    if (f.id === 'bram' && f.forgeHeat) {
      for (let i = 0; i < 4; i++) {
        const fx = f.x + Math.round(Math.sin(f.animTick * 0.18 + i * 1.6) * 14);
        const fy = f.y - 12 - ((f.animTick + i * 11) % 38);
        px(ctx, fx, fy, 2, 2, i % 2 === 0 ? '#ffd059' : '#ff6a26');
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
