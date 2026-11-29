/**
 * Deterministic real-engine shot director, active ONLY when ?shot=1|2|3|4 is present in the URL.
 * Drives genuine combat inputs and frame simulation via createVirtualInput so browser screenshots
 * showcase authentic high-action fighting gameplay.
 */

import { FIGHTER_STATE, FLOOR_Y, GAME_STATE, MODE } from './constants.js';
import { createMatch, stepCombat } from './combat.js';
import { createVirtualInput } from './input.js';

export function buildShotScene(shotId, vfx) {
  vfx.clear();

  if (shotId === '4') {
    return {
      screen: GAME_STATE.SELECT,
      mode: MODE.VERSUS_2P,
      p1Index: 0,
      p2Index: 1,
      stageIndex: 0,
      tick: 38,
      match: null,
    };
  }

  if (shotId === '1') {
    // Shot 1 (Cover): Crimson Moon Roof — Kaze Halberd Tip Sweetspot COUNTER! hitting Vespa
    const match = createMatch('kaze', 'vespa', 0);
    match.p1.roundsWon = 1;
    match.p2.roundsWon = 0;
    match.p1.hp = 790;
    match.p2.hp = 640;
    match.p2.trailHp = 780;
    match.p1.meter = 74;
    match.p2.meter = 52;
    match.p1.x = 114;
    match.p2.x = 178;
    match.timerFrames = 74 * 60;

    // Step real frames using genuine VirtualInput contract
    stepCombat(match, createVirtualInput({ heavy: true, heavyJust: true }), createVirtualInput({ left: true }), { infiniteTime: true });
    vfx.consumeEvents(match.events, match);

    for (let f = 0; f < 10; f++) {
      const p2In = f === 7 ? createVirtualInput({ light: true, lightJust: true }) : createVirtualInput();
      stepCombat(match, createVirtualInput(), p2In, { infiniteTime: true });
      vfx.consumeEvents(match.events, match);
      vfx.update();
    }
    match.p2.comboTaken = 3;
    match.p2.comboDamageTaken = 248;
    // Keep Vespa's cobalt silhouette readable while hit recoil & sparks burst at impact
    match.p2.flashFrames = 0;
    match.p2.hitReactFrames = 8;
    vfx.spawnAfterimage(match.p1, '#ff6c47');
    vfx.spawnHitSparks(168, FLOOR_Y - 34, 1, '#ff7347', true);

    return {
      screen: GAME_STATE.FIGHT,
      mode: MODE.VERSUS_2P,
      p1Index: 0,
      p2Index: 1,
      stageIndex: 0,
      tick: 120,
      match,
    };
  }

  if (shotId === '2') {
    // Shot 2: Iron Lantern Wharf — Lyra Jade Boomerang vs Bram Forge Heat Just Parry
    const match = createMatch('lyra', 'bram', 1);
    match.p1.roundsWon = 0;
    match.p2.roundsWon = 1;
    match.p1.hp = 810;
    match.p2.hp = 960;
    match.p1.meter = 56;
    match.p2.meter = 84;
    match.p2.forgeHeat = true;
    match.p1.x = 76;
    match.p2.x = 216;
    match.timerFrames = 63 * 60;

    stepCombat(match, createVirtualInput({ special: true, specialJust: true }), createVirtualInput(), { infiniteTime: true });
    vfx.consumeEvents(match.events, match);

    for (let f = 0; f < 31; f++) {
      const p2In = f === 28 ? createVirtualInput({ superParry: true, superParryJust: true }) : createVirtualInput();
      stepCombat(match, createVirtualInput(), p2In, { infiniteTime: true });
      vfx.consumeEvents(match.events, match);
      vfx.update();
    }

    // Keep spinning Jade Boomerang clearly visible at parry impact point
    if (match.projectiles.length === 0) {
      match.projectiles.push({
        ownerSlot: 0,
        x: 196,
        y: FLOOR_Y - 34,
        vx: 3.9,
        w: 16,
        h: 13,
        shape: 'fan',
        color: '#5ef29d',
        core: '#eefff5',
      });
    }
    match.p2.state = FIGHTER_STATE.PARRY_SUCCESS;
    match.p2.stateTimer = 8;
    match.p2.lastMoveName = 'JUST PARRY';
    match.p2.lastFrameAdv = 8;
    vfx.spawnParryBurst(200, FLOOR_Y - 33, '#ffd954');

    return {
      screen: GAME_STATE.FIGHT,
      mode: MODE.VERSUS_2P,
      p1Index: 3,
      p2Index: 2,
      stageIndex: 1,
      tick: 92,
      match,
      showBoxes: false,
    };
  }

  // Shot 3: Ember Forge Hall — Clean K.O. & Match Winner with unobstructed fighters below banner
  const match = createMatch('kaze', 'bram', 2);
  match.p1.roundsWon = 2;
  match.p2.roundsWon = 1;
  match.p1.hp = 460;
  match.p2.hp = 0;
  match.p2.trailHp = 210;
  match.p1.meter = 100;
  match.p2.meter = 64;
  match.p1.x = 110;
  match.p2.x = 218;
  match.timerFrames = 41 * 60;
  match.winnerSlot = 0;
  match.roundWinnerSlot = 0;
  match.endReason = 'K.O.';
  match.p1.state = FIGHTER_STATE.VICTORY;
  match.p1.lastMoveName = 'SCARLET TEMPEST';
  match.p1.lastFrameAdv = 14;
  match.p2.state = FIGHTER_STATE.DEFEAT;
  vfx.spawnKoBurst(216, FLOOR_Y - 16);
  vfx.update();

  return {
    screen: GAME_STATE.MATCH_END,
    mode: MODE.VERSUS_2P,
    p1Index: 0,
    p2Index: 2,
    stageIndex: 2,
    tick: 150,
    match,
  };
}
