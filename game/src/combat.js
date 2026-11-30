/**
 * Core deterministic 60Hz 2D fighting combat engine:
 * - State machine with Dash / Invulnerable Backdash / Double Jump / Wall Bounce
 * - High/Low Guard, 6f Just Parry, Guard Crush, Counter Hit, Whiff Punish, Throw Tech
 * - Resource depth: 50% EX Specials, 50% Iron Burst escape, 100% Super Arts
 * - Character traits: Kaze Tip Sweetspot, Vespa Volt Mark, Bram Forge Heat, Lyra Jade Counter
 */

import {
  BURST_COST,
  EX_COST,
  FIGHTER_STATE,
  FLOOR_Y,
  GRAVITY,
  MAX_GUARD,
  MAX_METER,
  PARRY_WINDOW_FRAMES,
  ROUNDS_TO_WIN,
  ROUND_TIME_SECONDS,
  STAGE_LEFT,
  STAGE_RIGHT,
} from './constants.js';
import { getMove } from './moves.js';
import { getFighterSpec } from './roster.js';

export function createFighter(fighterId, slot, startX) {
  const spec = getFighterSpec(fighterId);
  return {
    slot,
    id: spec.id,
    spec,
    x: startX,
    y: FLOOR_Y,
    vx: 0,
    vy: 0,
    facing: slot === 0 ? 1 : -1,
    hp: spec.maxHp,
    maxHp: spec.maxHp,
    trailHp: spec.maxHp,
    meter: 0,
    guard: MAX_GUARD,
    state: FIGHTER_STATE.IDLE,
    stateTimer: 0,
    animTick: 0,
    moveKey: null,
    move: null,
    moveFrame: 0,
    moveHit: false,
    armorLeft: 0,
    parryWindow: 0,
    parryCooldown: 0,
    wasBlocking: false,
    airJumpsLeft: spec.doubleJump ? 1 : 0,
    flashFrames: 0,
    hitReactFrames: 0,
    comboTaken: 0,
    comboDamageTaken: 0,
    comboScaled: 1,
    comboTimer: 0,
    comboDealt: 0,
    roundsWon: 0,
    invulnFrames: 0,
    wallBounceArmed: false,
    // Character-specific tactical states
    voltMarkTimer: 0,
    forgeHeat: false,
    lastMoveName: '',
    lastFrameAdv: null,
    // 32-frame rolling telemetry tape for live colored Frame Meter (startup/active/recovery/hit/block/parry)
    frameTape: [],
  };
}

export function createMatch(p1Id, p2Id, stageIndex = 0) {
  return {
    p1: createFighter(p1Id, 0, 96),
    p2: createFighter(p2Id, 1, 224),
    stageIndex,
    roundNumber: 1,
    timerFrames: ROUND_TIME_SECONDS * 60,
    hitstop: 0,
    superFlash: 0,
    superActorSlot: -1,
    superName: '',
    projectiles: [],
    callouts: [],
    firstAttackAwarded: false,
    winnerSlot: -1,
    roundWinnerSlot: -1,
    endReason: '',
    shakeFrames: 0,
    shakeMag: 0,
    shakeDirX: 0,
    shakeDirY: 0,
    events: [],
  };
}

export function resetRound(match) {
  const p1Wins = match.p1.roundsWon;
  const p2Wins = match.p2.roundsWon;
  const p1Meter = Math.min(MAX_METER, match.p1.meter);
  const p2Meter = Math.min(MAX_METER, match.p2.meter);

  match.p1 = createFighter(match.p1.id, 0, 96);
  match.p2 = createFighter(match.p2.id, 1, 224);
  match.p1.roundsWon = p1Wins;
  match.p2.roundsWon = p2Wins;
  match.p1.meter = p1Meter;
  match.p2.meter = p2Meter;

  match.timerFrames = ROUND_TIME_SECONDS * 60;
  match.hitstop = 0;
  match.superFlash = 0;
  match.superActorSlot = -1;
  match.projectiles = [];
  match.callouts = [];
  match.firstAttackAwarded = false;
  match.roundWinnerSlot = -1;
  match.endReason = '';
}

export function getFighterBoxes(f) {
  const crouching =
    f.state === FIGHTER_STATE.CROUCH ||
    f.state === FIGHTER_STATE.BLOCK_CROUCH ||
    (f.state === FIGHTER_STATE.ATTACK && f.moveKey === 'low');
  const knocked = f.state === FIGHTER_STATE.KNOCKDOWN || f.state === FIGHTER_STATE.DEFEAT;

  const w = f.spec.bodyW;
  const h = knocked ? 18 : crouching ? Math.round(f.spec.bodyH * 0.66) : f.spec.bodyH;
  const hurtbox = { x: f.x - w / 2, y: f.y - h, w, h };
  const pushbox = { x: f.x - w * 0.44, y: f.y - h, w: w * 0.88, h };

  let hitbox = null;
  if (f.state === FIGHTER_STATE.ATTACK && f.move && !f.move.projectile && !f.move.counterStance) {
    const start = f.move.startup;
    const end = start + f.move.active;
    if (f.moveFrame >= start && f.moveFrame < end && !f.moveHit) {
      const hb = f.move.hitbox;
      const hx = f.facing === 1 ? f.x + hb.x : f.x - hb.x - hb.w;
      hitbox = { x: hx, y: f.y + hb.y, w: hb.w, h: hb.h };
    }
  }
  return { hurtbox, pushbox, hitbox };
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function pushCallout(match, slot, text, color, x, y) {
  let finalY = y;
  for (const existing of match.callouts) {
    if (Math.abs(existing.x - x) < 72 && Math.abs(existing.y - finalY) < 11) {
      finalY = Math.min(finalY, existing.y - 11);
    }
  }
  finalY = Math.max(36, finalY);
  match.callouts.push({ slot, text, color, x, y: finalY, life: 56, maxLife: 56 });
}

function addMeter(f, amount) {
  f.meter = Math.max(0, Math.min(MAX_METER, f.meter + amount));
}

function triggerShake(match, mag, dirX = 1, dirY = 0.35, frames = 8) {
  match.shakeMag = Math.max(match.shakeMag, mag);
  match.shakeDirX = dirX;
  match.shakeDirY = dirY;
  match.shakeFrames = Math.max(match.shakeFrames, frames);
}

function canAct(f) {
  return (
    f.state === FIGHTER_STATE.IDLE ||
    f.state === FIGHTER_STATE.WALK_F ||
    f.state === FIGHTER_STATE.WALK_B ||
    f.state === FIGHTER_STATE.CROUCH ||
    f.state === FIGHTER_STATE.BLOCK_STAND ||
    f.state === FIGHTER_STATE.BLOCK_CROUCH
  );
}

function startMove(match, f, moveKey) {
  const move = getMove(f.id, moveKey);
  if (move.isSuper) {
    if (f.meter < (move.cost || MAX_METER)) return false;
    f.meter -= move.cost || MAX_METER;
    match.superFlash = 16;
    match.superActorSlot = f.slot;
    match.superName = move.name;
    match.events.push({ type: 'super', slot: f.slot, x: f.x, y: f.y - 30, color: move.sparkColor });
  } else if (move.isEx) {
    if (f.meter < EX_COST) return false;
    f.meter -= EX_COST;
    match.events.push({ type: 'ex', slot: f.slot, x: f.x, y: f.y - 30, color: '#ffe16b' });
    pushCallout(match, f.slot, 'EX MOVE!', '#ffe16b', f.x, f.y - 58);
  }

  f.state = FIGHTER_STATE.ATTACK;
  f.moveKey = moveKey;
  f.move = move;
  f.lastMoveName = move.name;
  f.moveFrame = 0;
  f.moveHit = false;
  f.armorLeft = move.armor || 0;
  f.stateTimer = move.startup + move.active + move.recovery;
  if (move.velX) {
    f.vx = f.facing * move.velX;
  } else if (f.y >= FLOOR_Y) {
    f.vx = 0;
  }
  match.events.push({ type: 'swing', slot: f.slot, moveKey, x: f.x, y: f.y - 28 });
  return true;
}

function triggerIronBurst(match, defender, attacker) {
  defender.meter -= BURST_COST;
  defender.state = FIGHTER_STATE.IDLE;
  defender.stateTimer = 0;
  defender.invulnFrames = 14;
  defender.comboTaken = 0;
  defender.comboDamageTaken = 0;
  defender.comboScaled = 1;
  defender.comboTimer = 0;

  const dist = Math.abs(attacker.x - defender.x);
  if (dist < 76) {
    attacker.state = FIGHTER_STATE.KNOCKDOWN;
    attacker.stateTimer = 26;
    attacker.move = null;
    attacker.moveKey = null;
    attacker.vx = (attacker.x >= defender.x ? 1 : -1) * 6.5;
    attacker.vy = -3.4;
  }
  match.hitstop = 10;
  triggerShake(match, 4.5, 1, 0.4, 10);
  pushCallout(match, defender.slot, 'IRON BURST!', '#63f2ff', defender.x, defender.y - 56);
  match.events.push({ type: 'parry', slot: defender.slot, x: defender.x, y: defender.y - 28, color: '#63f2ff' });
}

function updateFighterInput(match, f, opp, input) {
  const grounded = f.y >= FLOOR_Y - 0.1;
  const holdingBack = f.facing === 1 ? input.held.left : input.held.right;
  const holdingForward = f.facing === 1 ? input.held.right : input.held.left;

  // Defensive IRON BURST escape during hitstun or blockstun (50% meter + Super/Parry + Special or Heavy)
  if (
    (f.state === FIGHTER_STATE.HITSTUN ||
      f.state === FIGHTER_STATE.BLOCK_STAND ||
      f.state === FIGHTER_STATE.BLOCK_CROUCH) &&
    f.meter >= BURST_COST &&
    input.pressed.superParry &&
    (input.held.special || input.held.heavy)
  ) {
    input.consume('superParry');
    triggerIronBurst(match, f, opp);
    return;
  }

  // Active Just Parry button when below 100% meter
  if (input.pressed.superParry && f.meter < MAX_METER && canAct(f) && f.parryCooldown <= 0) {
    f.parryWindow = PARRY_WINDOW_FRAMES;
    f.parryCooldown = 15;
    f.state = FIGHTER_STATE.PARRY_ACTIVE;
    f.stateTimer = 8;
    f.vx = 0;
    input.consume('superParry');
    match.events.push({ type: 'parryAttempt', slot: f.slot, x: f.x + f.facing * 10, y: f.y - 28 });
    return;
  }

  if (holdingBack && !f.wasBlocking) {
    f.parryWindow = PARRY_WINDOW_FRAMES;
  }
  f.wasBlocking = holdingBack;

  // Chain cancel window on hit or block (Light -> Heavy -> Special / EX / Super)
  if (
    f.state === FIGHTER_STATE.ATTACK &&
    f.move &&
    f.move.cancelable &&
    f.moveHit &&
    f.moveFrame >= f.move.startup
  ) {
    if (input.buffered.superParry && f.meter >= MAX_METER) {
      input.consume('superParry');
      startMove(match, f, 'super');
      return;
    }
    if (input.buffered.special && (input.held.heavy || input.held.dash) && f.meter >= EX_COST) {
      input.consume('special');
      startMove(match, f, 'exSpecial');
      return;
    }
    if (input.buffered.special) {
      input.consume('special');
      startMove(match, f, holdingForward ? 'specialForward' : 'specialNeutral');
      return;
    }
    if (f.moveKey === 'light' && input.buffered.heavy) {
      input.consume('heavy');
      startMove(match, f, 'heavy');
      return;
    }
  }

  // Air actions: Vespa double jump + Air Overhead
  if (f.state === FIGHTER_STATE.JUMP && f.moveKey !== 'air') {
    if (input.pressed.up && f.airJumpsLeft > 0) {
      f.airJumpsLeft--;
      f.vy = f.spec.jumpVel * 0.88;
      f.vx = input.held.right ? f.spec.jumpSpeed : input.held.left ? -f.spec.jumpSpeed : f.vx;
      match.events.push({ type: 'jump', slot: f.slot, x: f.x, y: f.y });
      return;
    }
    if (input.buffered.light || input.buffered.heavy) {
      input.consume('light');
      input.consume('heavy');
      startMove(match, f, 'air');
      return;
    }
  }

  if (!grounded || !canAct(f)) return;

  // Dash / Invulnerable Backdash
  if (input.buffered.dash) {
    input.consume('dash');
    if (holdingBack) {
      f.state = FIGHTER_STATE.DASH_B;
      f.stateTimer = 11;
      f.invulnFrames = 5;
      f.vx = -f.facing * f.spec.backdashSpeed;
      match.events.push({ type: 'dash', slot: f.slot, x: f.x, y: f.y });
    } else {
      f.state = FIGHTER_STATE.DASH_F;
      f.stateTimer = 11;
      f.vx = f.facing * f.spec.dashSpeed;
      match.events.push({ type: 'dash', slot: f.slot, x: f.x, y: f.y });
    }
    return;
  }

  if (input.buffered.superParry && f.meter >= MAX_METER) {
    input.consume('superParry');
    startMove(match, f, 'super');
    return;
  }

  if (input.buffered.throwBtn) {
    input.consume('throwBtn');
    startMove(match, f, 'throw');
    return;
  }

  if (input.buffered.special && (input.held.heavy || input.held.dash) && f.meter >= EX_COST) {
    input.consume('special');
    startMove(match, f, 'exSpecial');
    return;
  }

  if (input.buffered.special) {
    input.consume('special');
    startMove(match, f, holdingForward ? 'specialForward' : 'specialNeutral');
    return;
  }

  if (input.buffered.heavy) {
    input.consume('heavy');
    startMove(match, f, input.held.down ? 'low' : 'heavy');
    return;
  }

  if (input.buffered.light) {
    input.consume('light');
    startMove(match, f, input.held.down ? 'low' : 'light');
    return;
  }

  if (input.held.up) {
    f.state = FIGHTER_STATE.JUMP;
    f.moveKey = null;
    f.vy = f.spec.jumpVel;
    f.vx = input.held.right ? f.spec.jumpSpeed : input.held.left ? -f.spec.jumpSpeed : 0;
    f.y = FLOOR_Y - 1;
    match.events.push({ type: 'jump', slot: f.slot, x: f.x, y: FLOOR_Y });
    return;
  }

  if (input.held.down) {
    f.state = FIGHTER_STATE.CROUCH;
    f.vx = 0;
    return;
  }

  if (holdingForward) {
    f.state = FIGHTER_STATE.WALK_F;
    f.vx = f.facing * f.spec.walkF;
    return;
  }

  if (holdingBack) {
    f.state = FIGHTER_STATE.WALK_B;
    f.vx = -f.facing * f.spec.walkB;
    return;
  }

  f.state = FIGHTER_STATE.IDLE;
  f.vx = 0;
}

function advanceFighterState(match, f, opp) {
  f.animTick++;
  if (f.flashFrames > 0) f.flashFrames--;
  if (f.hitReactFrames > 0) f.hitReactFrames--;
  if (f.parryWindow > 0) f.parryWindow--;
  if (f.parryCooldown > 0) f.parryCooldown--;
  if (f.invulnFrames > 0) f.invulnFrames--;
  if (f.voltMarkTimer > 0) f.voltMarkTimer--;

  if (f.trailHp > f.hp) {
    f.trailHp = Math.max(f.hp, f.trailHp - Math.max(1.8, (f.trailHp - f.hp) * 0.12));
  } else {
    f.trailHp = f.hp;
  }

  if (f.comboTimer > 0) {
    f.comboTimer--;
    if (f.comboTimer === 0) {
      f.comboTaken = 0;
      f.comboDamageTaken = 0;
      f.comboScaled = 1;
      opp.comboDealt = 0;
    }
  }

  if (
    f.state !== FIGHTER_STATE.BLOCK_STAND &&
    f.state !== FIGHTER_STATE.BLOCK_CROUCH &&
    f.state !== FIGHTER_STATE.GUARD_CRUSH &&
    f.guard < MAX_GUARD
  ) {
    f.guard = Math.min(MAX_GUARD, f.guard + 0.14);
  }

  if (f.state === FIGHTER_STATE.DASH_F || f.state === FIGHTER_STATE.DASH_B) {
    f.stateTimer--;
    f.vx *= 0.91;
    if (f.stateTimer % 3 === 0) {
      match.events.push({ type: 'afterimage', slot: f.slot });
    }
    if (f.stateTimer <= 0) {
      f.state = FIGHTER_STATE.IDLE;
      f.vx = 0;
    }
  } else if (f.state === FIGHTER_STATE.ATTACK && f.move) {
    f.moveFrame++;
    if ((f.move.isEx || f.move.isSuper) && f.moveFrame % 3 === 0) {
      match.events.push({ type: 'afterimage', slot: f.slot });
    }
    if (f.move.projectile && f.moveFrame === f.move.startup) {
      const p = f.move.projectile;
      match.projectiles.push({
        ownerSlot: f.slot,
        x: f.x + f.facing * 18,
        y: f.y + p.yOffset,
        originX: f.x,
        vx: f.facing * p.speed,
        w: p.w,
        h: p.h,
        life: p.life,
        maxLife: p.life,
        boomerang: Boolean(p.boomerang),
        shape: p.shape || 'orb',
        color: p.color,
        core: p.core,
        move: f.move,
        hitCooldown: 0,
      });
      match.events.push({ type: 'projectile', slot: f.slot, x: f.x + f.facing * 18, y: f.y + p.yOffset, color: p.color });
    }

    if (f.y >= FLOOR_Y && f.moveFrame >= f.move.startup + f.move.active) {
      f.vx *= 0.72;
    }

    if (f.moveFrame >= f.move.startup + f.move.active + f.move.recovery) {
      f.state = f.y < FLOOR_Y ? FIGHTER_STATE.JUMP : FIGHTER_STATE.IDLE;
      f.moveKey = null;
      f.move = null;
      f.moveFrame = 0;
      f.armorLeft = 0;
      f.vx = 0;
    }
  } else if (
    f.state === FIGHTER_STATE.HITSTUN ||
    f.state === FIGHTER_STATE.WALL_BOUNCE ||
    f.state === FIGHTER_STATE.BLOCK_STAND ||
    f.state === FIGHTER_STATE.BLOCK_CROUCH ||
    f.state === FIGHTER_STATE.PARRY_ACTIVE ||
    f.state === FIGHTER_STATE.PARRY_SUCCESS ||
    f.state === FIGHTER_STATE.GUARD_CRUSH ||
    f.state === FIGHTER_STATE.THROW_TECH
  ) {
    f.vx *= f.state === FIGHTER_STATE.WALL_BOUNCE ? 0.96 : 0.85;
    f.stateTimer--;
    if (f.stateTimer <= 0 && f.y >= FLOOR_Y) {
      f.state = FIGHTER_STATE.IDLE;
      f.vx = 0;
      f.wallBounceArmed = false;
    }
  } else if (f.state === FIGHTER_STATE.KNOCKDOWN) {
    f.vx *= 0.88;
    f.stateTimer--;
    if (f.stateTimer <= 0 && f.y >= FLOOR_Y) {
      f.state = FIGHTER_STATE.IDLE;
      f.invulnFrames = 14;
      f.vx = 0;
    }
  }

  if (f.y < FLOOR_Y || f.vy < 0) {
    f.vy += GRAVITY;
    f.y += f.vy;
    if (f.y >= FLOOR_Y) {
      f.y = FLOOR_Y;
      f.vy = 0;
      f.airJumpsLeft = f.spec.doubleJump ? 1 : 0;
      if (f.state === FIGHTER_STATE.JUMP || (f.state === FIGHTER_STATE.ATTACK && f.moveKey === 'air')) {
        f.state = FIGHTER_STATE.IDLE;
        f.move = null;
        f.moveKey = null;
        f.vx = 0;
        match.events.push({ type: 'land', slot: f.slot, x: f.x, y: FLOOR_Y });
      }
    }
  }

  f.x += f.vx;

  // Wall Bounce check on stage corner impact!
  if (f.wallBounceArmed && (f.x <= STAGE_LEFT + 2 || f.x >= STAGE_RIGHT - 2)) {
    f.wallBounceArmed = false;
    f.vx = f.x <= STAGE_LEFT + 2 ? 3.2 : -3.2;
    f.vy = -4.2;
    f.state = FIGHTER_STATE.HITSTUN;
    f.stateTimer = 30;
    f.comboTimer = 54;
    match.hitstop = Math.max(match.hitstop, 8);
    triggerShake(match, 4.0, f.vx > 0 ? 1 : -1, 0.3, 9);
    pushCallout(match, opp.slot, 'WALL BOUNCE!', '#ffbe54', f.x, f.y - 44);
    match.events.push({ type: 'hit', slot: f.slot, heavy: true, x: f.x, y: f.y - 26, dir: f.vx > 0 ? 1 : -1, color: '#ffbe54' });
  }

  f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x));
}

function resolvePushboxes(p1, p2) {
  const b1 = getFighterBoxes(p1).pushbox;
  const b2 = getFighterBoxes(p2).pushbox;
  if (!boxesOverlap(b1, b2)) return;

  const overlapX = Math.min(b1.x + b1.w, b2.x + b2.w) - Math.max(b1.x, b2.x);
  if (overlapX <= 0) return;

  const dir = p1.x <= p2.x ? -1 : 1;
  const half = overlapX * 0.5;
  p1.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, p1.x + dir * half));
  p2.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, p2.x - dir * half));
}

function updateFacing(p1, p2) {
  const locked = (s) => s === FIGHTER_STATE.ATTACK || s === FIGHTER_STATE.HITSTUN || s === FIGHTER_STATE.KNOCKDOWN || s === FIGHTER_STATE.WALL_BOUNCE;
  if (!locked(p1.state)) p1.facing = p2.x >= p1.x ? 1 : -1;
  if (!locked(p2.state)) p2.facing = p1.x >= p2.x ? 1 : -1;
}

function isDefenderBlocking(defender, defenderInput, attackHeight) {
  if (attackHeight === 'throw') return false;
  if (
    defender.state === FIGHTER_STATE.GUARD_CRUSH ||
    defender.state === FIGHTER_STATE.KNOCKDOWN ||
    defender.state === FIGHTER_STATE.HITSTUN ||
    defender.state === FIGHTER_STATE.WALL_BOUNCE ||
    defender.state === FIGHTER_STATE.ATTACK
  ) {
    return false;
  }
  if (defender.y < FLOOR_Y - 1) return false;

  const holdingBack = defender.facing === 1 ? defenderInput.held.left : defenderInput.held.right;
  const isParry = defender.state === FIGHTER_STATE.PARRY_ACTIVE || defender.parryWindow > 0;
  if (!holdingBack && !isParry) return false;

  if (attackHeight === 'low') return defenderInput.held.down || isParry;
  if (attackHeight === 'high') return !defenderInput.held.down || isParry;
  return true;
}

function applyHit(match, attacker, defender, defenderInput, move, impactX, impactY, isProjectile = false) {
  if (defender.invulnFrames > 0) return;

  // Lyra's Jade Counter stance intercept
  if (
    !move.isThrow &&
    defender.state === FIGHTER_STATE.ATTACK &&
    defender.move?.counterStance &&
    defender.moveFrame >= defender.move.startup &&
    defender.moveFrame < defender.move.startup + defender.move.active
  ) {
    const counterMove = defender.move;
    defender.state = FIGHTER_STATE.PARRY_SUCCESS;
    defender.stateTimer = 8;
    defender.move = null;
    defender.moveKey = null;
    attacker.hp = Math.max(0, attacker.hp - counterMove.damage);
    attacker.state = FIGHTER_STATE.KNOCKDOWN;
    attacker.stateTimer = 34;
    attacker.vx = -attacker.facing * counterMove.pushback * 0.9;
    attacker.vy = counterMove.launchY;
    attacker.flashFrames = 4;
    attacker.hitReactFrames = 10;
    match.hitstop = Math.max(match.hitstop, 11);
    triggerShake(match, 4.2, defender.facing, 0.4, 10);
    addMeter(defender, 20);
    pushCallout(match, defender.slot, 'JADE COUNTER!', '#75ffaf', defender.x, defender.y - 58);
    match.events.push({ type: 'parry', slot: defender.slot, x: impactX, y: impactY, color: '#75ffaf' });
    return;
  }

  // Throw vs Throw tech
  if (
    move.isThrow &&
    defender.state === FIGHTER_STATE.ATTACK &&
    defender.move?.isThrow &&
    defender.moveFrame <= defender.move.startup + 4
  ) {
    attacker.state = FIGHTER_STATE.THROW_TECH;
    defender.state = FIGHTER_STATE.THROW_TECH;
    attacker.stateTimer = 16;
    defender.stateTimer = 16;
    attacker.vx = -attacker.facing * 4.5;
    defender.vx = -defender.facing * 4.5;
    attacker.move = null;
    defender.move = null;
    match.hitstop = 7;
    triggerShake(match, 2.5, 1, 0, 6);
    pushCallout(match, attacker.slot, 'THROW TECH!', '#ffd059', (attacker.x + defender.x) / 2, FLOOR_Y - 54);
    match.events.push({ type: 'block', slot: defender.slot, x: impactX, y: impactY, color: '#ffd059' });
    return;
  }

  const remainingRec = attacker.move ? Math.max(1, attacker.move.recovery) : 10;

  // Just Parry or Standard Block
  if (isDefenderBlocking(defender, defenderInput, move.height)) {
    if (defender.parryWindow > 0 || defender.state === FIGHTER_STATE.PARRY_ACTIVE) {
      defender.state = FIGHTER_STATE.PARRY_SUCCESS;
      defender.stateTimer = 4;
      defender.parryWindow = 0;
      defender.vx = -defender.facing * (move.pushback * 0.25);
      addMeter(defender, 22);
      defender.guard = Math.min(MAX_GUARD, defender.guard + 15);
      if (defender.id === 'bram') defender.forgeHeat = true;
      defender.lastFrameAdv = +8;
      attacker.lastFrameAdv = -8;
      match.hitstop = Math.max(match.hitstop, 8);
      triggerShake(match, 2.8, attacker.facing, 0.2, 6);
      pushCallout(match, defender.slot, 'JUST PARRY! +8F', '#ffd954', defender.x, defender.y - 58);
      match.events.push({ type: 'parry', slot: defender.slot, x: impactX, y: impactY, color: '#ffd954' });
      return;
    }

    const heatMult = attacker.id === 'bram' && attacker.forgeHeat && move.consumesHeat ? 1.45 : 1.0;
    const chipDmg = Math.min(Math.max(0, defender.hp - 1), Math.round((move.chip || 0) * heatMult));
    defender.hp -= chipDmg;
    defender.guard = Math.max(0, defender.guard - Math.round((move.guardDmg || 10) * heatMult));
    if (defender.id === 'bram' && move.damage >= 90) defender.forgeHeat = true;
    addMeter(attacker, 6);
    addMeter(defender, 6);
    defender.vx = -defender.facing * (move.pushback * 0.58);

    const frameAdv = move.blockstun - remainingRec;
    attacker.lastFrameAdv = frameAdv;
    defender.lastFrameAdv = -frameAdv;

    if (defender.guard <= 0) {
      defender.state = FIGHTER_STATE.GUARD_CRUSH;
      defender.stateTimer = 34;
      defender.guard = MAX_GUARD;
      match.hitstop = Math.max(match.hitstop, 11);
      triggerShake(match, 4.8, attacker.facing, 0.4, 9);
      pushCallout(match, attacker.slot, 'GUARD CRUSH!', '#ff6242', defender.x, defender.y - 58);
      match.events.push({ type: 'guardCrush', slot: defender.slot, x: impactX, y: impactY, color: '#ff6242' });
    } else {
      defender.state = defenderInput.held.down ? FIGHTER_STATE.BLOCK_CROUCH : FIGHTER_STATE.BLOCK_STAND;
      defender.stateTimer = move.blockstun;
      match.hitstop = Math.max(match.hitstop, Math.max(3, Math.floor(move.hitstop * 0.6)));
      triggerShake(match, 1.5, attacker.facing, 0.1, 4);
      match.events.push({ type: 'block', slot: defender.slot, x: impactX, y: impactY, color: '#78d8ff' });
    }
    return;
  }

  // Armor check (Bram heavy/EX/super)
  if (defender.armorLeft > 0 && !move.isThrow && !move.isSuper) {
    defender.armorLeft--;
    defender.hp = Math.max(1, defender.hp - Math.round(move.damage * 0.4));
    defender.flashFrames = 2;
    if (defender.id === 'bram') defender.forgeHeat = true;
    match.hitstop = Math.max(match.hitstop, 6);
    pushCallout(match, defender.slot, 'FORGE ARMOR!', '#ffba52', defender.x, defender.y - 56);
    match.events.push({ type: 'block', slot: defender.slot, x: impactX, y: impactY, color: '#ffba52' });
    return;
  }

  // Clean Hit: Counter Hit, Whiff Punish, and Character Traits!
  const isCounter =
    defender.state === FIGHTER_STATE.ATTACK &&
    defender.move &&
    defender.moveFrame < defender.move.startup + defender.move.active;
  const isPunish =
    defender.state === FIGHTER_STATE.ATTACK &&
    defender.move &&
    defender.moveFrame >= defender.move.startup + defender.move.active;

  let mult = isCounter ? 1.2 : 1.0;
  let bonusDmg = 0;

  // Kaze Sweetspot Tip Crit
  const dist = Math.abs(defender.x - attacker.x);
  let isSweetspot = false;
  if (attacker.id === 'kaze' && move.sweetspotMinDist && dist >= move.sweetspotMinDist) {
    mult *= 1.25;
    isSweetspot = true;
  }

  // Bram Forge Heat discharge
  let usedHeat = false;
  if (attacker.id === 'bram' && attacker.forgeHeat && move.consumesHeat) {
    attacker.forgeHeat = false;
    mult *= 1.25;
    usedHeat = true;
  }

  // Vespa Volt Mark apply / detonation
  if (move.appliesVoltMark) {
    defender.voltMarkTimer = 240;
    pushCallout(match, attacker.slot, 'VOLT MARK!', '#63f2ff', defender.x, defender.y - 62);
  } else if (move.detonatesVolt && defender.voltMarkTimer > 0) {
    defender.voltMarkTimer = 0;
    bonusDmg += 45;
    pushCallout(match, attacker.slot, 'VOLT BURST!', '#8df7ff', impactX, impactY - 22);
    match.events.push({ type: 'parry', slot: attacker.slot, x: impactX, y: impactY, color: '#63f2ff' });
  }

  const scaledDmg = Math.max(8, Math.round(move.damage * mult * defender.comboScaled) + bonusDmg);
  defender.hp = Math.max(0, defender.hp - scaledDmg);
  defender.comboTaken++;
  defender.comboDamageTaken += scaledDmg;
  defender.comboScaled = Math.max(0.45, 1 - defender.comboTaken * 0.1);
  defender.comboTimer = 52;
  attacker.comboDealt++;

  const hitAdv = move.hitstun - remainingRec;
  attacker.lastFrameAdv = hitAdv;
  defender.lastFrameAdv = -hitAdv;

  addMeter(attacker, move.isSuper || move.isEx ? 0 : 12);
  addMeter(defender, 9);

  defender.flashFrames = 2;
  defender.hitReactFrames = 9;
  defender.move = null;
  defender.moveKey = null;

  // Tetsun's Chain Snare yanks the opponent right into close-range combo distance
  if (move.pullTarget) {
    const targetX = attacker.x + attacker.facing * 38;
    defender.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, defender.x + (targetX - defender.x) * 0.65));
    defender.vx = -attacker.facing * 2.4;
    pushCallout(match, attacker.slot, 'CHAIN SNARE!', '#ffd942', impactX, impactY - 22);
  } else {
    defender.vx = -defender.facing * (move.pushback * (move.isSuper ? 0.92 : 0.78));
  }

  if (move.wallBounce && defender.hp > 0) {
    defender.state = FIGHTER_STATE.WALL_BOUNCE;
    defender.stateTimer = 28;
    defender.vy = move.launchY || -3.0;
    defender.wallBounceArmed = true;
  } else if (move.knockdown || move.launchY < -2.3 || defender.hp <= 0) {
    defender.state = FIGHTER_STATE.KNOCKDOWN;
    defender.stateTimer = 28;
    defender.vy = move.launchY || -2.8;
  } else {
    defender.state = FIGHTER_STATE.HITSTUN;
    defender.stateTimer = move.hitstun + (isCounter ? 4 : 0) + (isSweetspot ? 4 : 0);
    if (move.launchY < 0) defender.vy = move.launchY * 0.6;
  }

  const stop = move.hitstop + (isCounter ? 3 : 0) + (isSweetspot || usedHeat ? 2 : 0);
  match.hitstop = Math.max(match.hitstop, stop);
  triggerShake(
    match,
    move.isSuper ? 5.2 : move.damage >= 100 || isSweetspot ? 3.8 : 2.2,
    attacker.facing,
    0.35,
    move.isSuper ? 12 : 7
  );

  if (!match.firstAttackAwarded) {
    match.firstAttackAwarded = true;
    addMeter(attacker, 8);
    pushCallout(match, attacker.slot, 'FIRST ATTACK!', '#ffe16b', attacker.x, attacker.y - 60);
  }
  if (isSweetspot) {
    pushCallout(match, attacker.slot, 'TIP SWEETSPOT!', '#ff8c42', impactX, impactY - 22);
  } else if (usedHeat) {
    pushCallout(match, attacker.slot, 'FORGE HEAT!', '#ffd059', impactX, impactY - 22);
  } else if (isCounter) {
    pushCallout(match, attacker.slot, 'COUNTER!', '#ff6a47', impactX, impactY - 18);
  } else if (isPunish) {
    pushCallout(match, attacker.slot, 'PUNISH!', '#ffd059', impactX, impactY - 18);
  }

  match.events.push({
    type: 'hit',
    slot: defender.slot,
    attackerSlot: attacker.slot,
    damage: scaledDmg,
    heavy: move.damage >= 95 || move.isSuper || isSweetspot,
    isSuper: Boolean(move.isSuper),
    isProjectile,
    x: impactX,
    y: impactY,
    dir: attacker.facing,
    color: move.sparkColor || attacker.spec.palette.accent,
  });
}

function updateProjectiles(match, p1Input, p2Input) {
  const inputs = [p1Input, p2Input];
  const fighters = [match.p1, match.p2];

  for (let i = 0; i < match.projectiles.length; i++) {
    const a = match.projectiles[i];
    if (a.dead) continue;
    for (let j = i + 1; j < match.projectiles.length; j++) {
      const b = match.projectiles[j];
      if (b.dead || a.ownerSlot === b.ownerSlot) continue;
      const boxA = { x: a.x - a.w / 2, y: a.y - a.h / 2, w: a.w, h: a.h };
      const boxB = { x: b.x - b.w / 2, y: b.y - b.h / 2, w: b.w, h: b.h };
      if (boxesOverlap(boxA, boxB)) {
        a.dead = true;
        b.dead = true;
        match.events.push({ type: 'block', slot: 0, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, color: '#ffffff' });
      }
    }
  }

  for (const proj of match.projectiles) {
    if (proj.dead) continue;
    proj.life--;
    if (proj.boomerang && proj.life === Math.floor(proj.maxLife * 0.52)) {
      proj.vx = -proj.vx;
      proj.hitCooldown = 0;
    }
    proj.x += proj.vx;
    if (proj.hitCooldown > 0) proj.hitCooldown--;

    if (proj.life <= 0 || proj.x < 4 || proj.x > 316) {
      proj.dead = true;
      continue;
    }

    const defenderSlot = proj.ownerSlot === 0 ? 1 : 0;
    const attacker = fighters[proj.ownerSlot];
    const defender = fighters[defenderSlot];
    const defBoxes = getFighterBoxes(defender);
    const pBox = { x: proj.x - proj.w / 2, y: proj.y - proj.h / 2, w: proj.w, h: proj.h };

    if (proj.hitCooldown === 0 && boxesOverlap(pBox, defBoxes.hurtbox)) {
      applyHit(match, attacker, defender, inputs[defenderSlot], proj.move, proj.x, proj.y, true);
      if (proj.boomerang) proj.hitCooldown = 18;
      else proj.dead = true;
    }
  }

  match.projectiles = match.projectiles.filter((p) => !p.dead);
}

export function stepCombat(match, p1Input, p2Input, options = {}) {
  match.events = [];

  if (match.shakeFrames > 0) {
    match.shakeFrames--;
    if (match.shakeFrames === 0) match.shakeMag = 0;
  }

  for (const c of match.callouts) {
    c.life--;
    c.y -= 0.16;
  }
  match.callouts = match.callouts.filter((c) => c.life > 0);

  if (match.superFlash > 0) {
    match.superFlash--;
    return;
  }

  if (match.hitstop > 0) {
    match.hitstop--;
    return;
  }

  if (!options.infiniteTime && match.timerFrames > 0) {
    match.timerFrames--;
  }

  updateFighterInput(match, match.p1, match.p2, p1Input);
  updateFighterInput(match, match.p2, match.p1, p2Input);

  advanceFighterState(match, match.p1, match.p2);
  advanceFighterState(match, match.p2, match.p1);

  resolvePushboxes(match.p1, match.p2);
  updateFacing(match.p1, match.p2);

  const b1 = getFighterBoxes(match.p1);
  const b2 = getFighterBoxes(match.p2);

  // Epic Weapon Clash when both melee attack hitboxes collide directly in active frames!
  if (
    b1.hitbox &&
    b2.hitbox &&
    !match.p1.move?.isThrow &&
    !match.p2.move?.isThrow &&
    boxesOverlap(b1.hitbox, b2.hitbox)
  ) {
    const cx = (match.p1.x + match.p2.x) / 2;
    const cy = FLOOR_Y - 34;
    match.p1.move = null;
    match.p1.moveKey = null;
    match.p1.state = FIGHTER_STATE.IDLE;
    match.p1.vx = -match.p1.facing * 4.4;
    match.p2.move = null;
    match.p2.moveKey = null;
    match.p2.state = FIGHTER_STATE.IDLE;
    match.p2.vx = -match.p2.facing * 4.4;
    addMeter(match.p1, 14);
    addMeter(match.p2, 14);
    match.hitstop = 12;
    triggerShake(match, 4.2, 1, 0.3, 10);
    pushCallout(match, 0, 'WEAPON CLASH!', '#ffe878', cx, cy - 22);
    match.events.push({ type: 'parry', slot: 0, x: cx, y: cy, color: '#ffe878' });
  } else {
    if (b1.hitbox && boxesOverlap(b1.hitbox, b2.hurtbox)) {
      match.p1.moveHit = true;
      const ix = (Math.max(b1.hitbox.x, b2.hurtbox.x) + Math.min(b1.hitbox.x + b1.hitbox.w, b2.hurtbox.x + b2.hurtbox.w)) / 2;
      const iy = (Math.max(b1.hitbox.y, b2.hurtbox.y) + Math.min(b1.hitbox.y + b1.hitbox.h, b2.hurtbox.y + b2.hurtbox.h)) / 2;
      applyHit(match, match.p1, match.p2, p2Input, match.p1.move, ix, iy, false);
    }

    if (b2.hitbox && boxesOverlap(b2.hitbox, b1.hurtbox)) {
      match.p2.moveHit = true;
      const ix = (Math.max(b2.hitbox.x, b1.hurtbox.x) + Math.min(b2.hitbox.x + b2.hitbox.w, b1.hurtbox.x + b1.hurtbox.w)) / 2;
      const iy = (Math.max(b2.hitbox.y, b1.hurtbox.y) + Math.min(b2.hitbox.y + b2.hitbox.h, b1.hurtbox.y + b1.hurtbox.h)) / 2;
      applyHit(match, match.p2, match.p1, p1Input, match.p2.move, ix, iy, false);
    }
  }

  // Record rolling 32-frame state telemetry for live colored Frame Meter
  for (const fighter of [match.p1, match.p2]) {
    let code = 'idle';
    if (fighter.state === FIGHTER_STATE.ATTACK && fighter.move) {
      if (fighter.moveFrame < fighter.move.startup) code = 'startup';
      else if (fighter.moveFrame < fighter.move.startup + fighter.move.active) code = 'active';
      else code = 'recovery';
    } else if (fighter.state === FIGHTER_STATE.PARRY_ACTIVE || fighter.state === FIGHTER_STATE.PARRY_SUCCESS) {
      code = 'parry';
    } else if (fighter.state === FIGHTER_STATE.BLOCK_STAND || fighter.state === FIGHTER_STATE.BLOCK_CROUCH) {
      code = 'block';
    } else if (
      fighter.state === FIGHTER_STATE.HITSTUN ||
      fighter.state === FIGHTER_STATE.WALL_BOUNCE ||
      fighter.state === FIGHTER_STATE.KNOCKDOWN ||
      fighter.state === FIGHTER_STATE.GUARD_CRUSH
    ) {
      code = 'hitstun';
    }
    fighter.frameTape.push(code);
    if (fighter.frameTape.length > 32) fighter.frameTape.shift();
  }

  updateProjectiles(match, p1Input, p2Input);

  if (options.trainingMode) {
    if (match.p2.comboTimer === 0 && match.p2.hp < match.p2.maxHp) {
      match.p2.hp = Math.min(match.p2.maxHp, match.p2.hp + 8);
    }
    if (match.p1.comboTimer === 0 && match.p1.hp < match.p1.maxHp) {
      match.p1.hp = Math.min(match.p1.maxHp, match.p1.hp + 8);
    }
    return;
  }

  if (match.p1.hp <= 0 || match.p2.hp <= 0 || match.timerFrames <= 0) {
    let winner = -1;
    let reason = 'K.O.';
    if (match.p1.hp <= 0 && match.p2.hp <= 0) {
      winner = -1;
      reason = 'DOUBLE K.O.';
    } else if (match.p2.hp <= 0) {
      winner = 0;
    } else if (match.p1.hp <= 0) {
      winner = 1;
    } else {
      reason = 'TIME OVER';
      const r1 = match.p1.hp / match.p1.maxHp;
      const r2 = match.p2.hp / match.p2.maxHp;
      if (Math.abs(r1 - r2) > 0.001) winner = r1 > r2 ? 0 : 1;
    }

    match.roundWinnerSlot = winner;
    match.endReason = reason;
    if (winner === 0) match.p1.roundsWon++;
    if (winner === 1) match.p2.roundsWon++;
    if (match.p1.roundsWon >= ROUNDS_TO_WIN) match.winnerSlot = 0;
    else if (match.p2.roundsWon >= ROUNDS_TO_WIN) match.winnerSlot = 1;
    match.events.push({ type: 'ko', winner, reason });
  }
}
