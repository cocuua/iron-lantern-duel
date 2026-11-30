/**
 * Main game entry point: fixed 60Hz loop, Title / Select / Combat / Match End screens,
 * keyboard + mouse navigation, AI sparring, and crisp 4x nearest-neighbor canvas scaling.
 */

import { FighterAI } from './ai.js';
import { SoundEngine } from './audio.js';
import { createFighter, createMatch, resetRound, stepCombat } from './combat.js';
import {
  CANVAS_H,
  CANVAS_W,
  FIGHTER_STATE,
  FIXED_DT,
  FLOOR_Y,
  GAME_STATE,
  LOGIC_H,
  LOGIC_W,
  MODE,
} from './constants.js';
import { drawFighter, drawProjectiles } from './fighterRenderer.js';
import {
  drawCombatHud,
  drawMatchEndOverlay,
  drawSelectScreen,
  drawTitleScreen,
  getCombatHudButtons,
  getMatchEndButtons,
  getSelectLayout,
  getTitleButtons,
  pointInRect,
} from './hud.js';
import { InputManager } from './input.js';
import { ROSTER } from './roster.js';
import { buildShotScene } from './shotDirector.js';
import { STAGES, drawStage } from './stages.js';
import { VfxSystem } from './vfx.js';

const canvas = document.getElementById('game-canvas');
const displayCtx = canvas.getContext('2d');
displayCtx.imageSmoothingEnabled = false;

const bufferCanvas = document.createElement('canvas');
bufferCanvas.width = LOGIC_W;
bufferCanvas.height = LOGIC_H;
const ctx = bufferCanvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

const input = new InputManager(canvas);
const vfx = new VfxSystem();
const sound = new SoundEngine();
const ai = new FighterAI('rival');

const previewFighters = ROSTER.map((spec, idx) => createFighter(spec.id, idx % 2, 0));

const ui = {
  screen: GAME_STATE.TITLE,
  mode: MODE.VERSUS_2P,
  titleCursor: 0,
  endCursor: 0,
  p1Index: 0,
  p2Index: 1,
  stageIndex: 0,
  showBoxes: false,
  showTelemetry: false,
  muted: false,
  tick: 0,
  stateTimer: 0,
  bannerText: '',
  subBannerText: '',
  bannerColor: '#ffd954',
};

let match = createMatch(ROSTER[0].id, ROSTER[1].id, 0);

const params = new URLSearchParams(window.location.search);
const shotId = params.get('shot');
let shotFrozen = false;
if (shotId) {
  document.body.classList.add('shot-mode');
  const shot = buildShotScene(shotId, vfx);
  ui.screen = shot.screen;
  ui.mode = shot.mode;
  ui.p1Index = shot.p1Index;
  ui.p2Index = shot.p2Index;
  ui.stageIndex = shot.stageIndex;
  ui.tick = shot.tick;
  ui.showBoxes = Boolean(shot.showBoxes);
  ui.showTelemetry = Boolean(shot.showTelemetry);
  ui.bannerText = shot.bannerText || '';
  ui.subBannerText = shot.subBannerText || '';
  ui.bannerColor = shot.bannerColor || '#ffd954';
  if (shot.match) match = shot.match;
  shotFrozen = true;
}

function startNewMatch() {
  vfx.clear();
  match = createMatch(ROSTER[ui.p1Index].id, ROSTER[ui.p2Index].id, ui.stageIndex);
  if (ui.mode === MODE.TRAINING) {
    ui.screen = GAME_STATE.FIGHT;
    ui.showBoxes = true;
    ui.bannerText = '';
    ui.subBannerText = '';
  } else {
    ui.screen = GAME_STATE.ROUND_INTRO;
    ui.stateTimer = 76;
    ui.bannerText = `ROUND ${match.roundNumber}`;
    ui.subBannerText = `${match.p1.spec.name} VS ${match.p2.spec.name}`;
    ui.bannerColor = '#ffe79e';
  }
  sound.playUiConfirm();
}

function handleTitleInput() {
  const btns = getTitleButtons();
  const p = input.pointer;
  const p1 = input.readPlayer(0);
  const p2 = input.readPlayer(1);

  if (p1.pressed.right || p2.pressed.right || p1.pressed.down || p2.pressed.down) {
    ui.titleCursor = (ui.titleCursor + 1) % 3;
    sound.playUiConfirm();
  }
  if (p1.pressed.left || p2.pressed.left || p1.pressed.up || p2.pressed.up) {
    ui.titleCursor = (ui.titleCursor + 2) % 3;
    sound.playUiConfirm();
  }

  const pickMode = (idx) => {
    ui.mode = idx === 0 ? MODE.VERSUS_2P : idx === 1 ? MODE.VS_CPU : MODE.TRAINING;
    ui.screen = GAME_STATE.SELECT;
    sound.playUiConfirm();
  };

  if (p.clicked) {
    if (pointInRect(p.x, p.y, btns.versus2p)) pickMode(0);
    else if (pointInRect(p.x, p.y, btns.vsCpu)) pickMode(1);
    else if (pointInRect(p.x, p.y, btns.training)) pickMode(2);
  } else if (
    input.lastKeyCode === 'Enter' ||
    input.lastKeyCode === 'Space' ||
    p1.pressed.light ||
    p2.pressed.light
  ) {
    pickMode(ui.titleCursor);
  }
}

function handleSelectInput() {
  const layout = getSelectLayout();
  const p = input.pointer;
  const p1 = input.readPlayer(0);
  const p2 = input.readPlayer(1);

  if (p1.pressed.right) {
    ui.p1Index = (ui.p1Index + 1) % ROSTER.length;
    sound.playUiConfirm();
  }
  if (p1.pressed.left) {
    ui.p1Index = (ui.p1Index + ROSTER.length - 1) % ROSTER.length;
    sound.playUiConfirm();
  }
  if (p2.pressed.right) {
    ui.p2Index = (ui.p2Index + 1) % ROSTER.length;
    sound.playUiConfirm();
  }
  if (p2.pressed.left) {
    ui.p2Index = (ui.p2Index + ROSTER.length - 1) % ROSTER.length;
    sound.playUiConfirm();
  }

  if (p.clicked) {
    if (pointInRect(p.x, p.y, layout.backBtn)) {
      ui.screen = GAME_STATE.TITLE;
      sound.playUiConfirm();
      return;
    }
    if (pointInRect(p.x, p.y, layout.stagePrev)) {
      ui.stageIndex = (ui.stageIndex + STAGES.length - 1) % STAGES.length;
      sound.playUiConfirm();
      return;
    }
    if (pointInRect(p.x, p.y, layout.stageNext)) {
      ui.stageIndex = (ui.stageIndex + 1) % STAGES.length;
      sound.playUiConfirm();
      return;
    }
    if (pointInRect(p.x, p.y, layout.startBtn)) {
      startNewMatch();
      return;
    }
    for (let i = 0; i < layout.cards.length; i++) {
      if (pointInRect(p.x, p.y, layout.cards[i])) {
        if (input.heldCodes.has('ShiftLeft') || input.heldCodes.has('ShiftRight')) {
          ui.p2Index = i;
        } else {
          ui.p1Index = i;
          if (ui.mode !== MODE.VERSUS_2P && ui.p2Index === i) {
            ui.p2Index = (i + 1) % ROSTER.length;
          }
        }
        sound.playUiConfirm();
        return;
      }
    }
  }

  if (input.lastKeyCode === 'Enter' || input.lastKeyCode === 'Space') {
    startNewMatch();
  } else if (input.lastKeyCode === 'Escape') {
    ui.screen = GAME_STATE.TITLE;
  }
}

function handleCombatHudClicks() {
  if (!input.pointer.clicked) return false;
  const btns = getCombatHudButtons();
  const p = input.pointer;
  if (pointInRect(p.x, p.y, btns.boxes)) {
    ui.showBoxes = !ui.showBoxes;
    sound.playUiConfirm();
    return true;
  }
  if (pointInRect(p.x, p.y, btns.mute)) {
    ui.muted = sound.toggleMute();
    return true;
  }
  if (pointInRect(p.x, p.y, btns.menu)) {
    ui.screen = GAME_STATE.SELECT;
    ui.bannerText = '';
    ui.subBannerText = '';
    sound.playUiConfirm();
    return true;
  }
  return false;
}

function stepFixedFrame() {
  if (shotFrozen) return;
  ui.tick++;

  if (input.anyKeyJustPressed || input.pointer.clicked) {
    sound.unlock();
  }

  if (ui.screen === GAME_STATE.TITLE) {
    handleTitleInput();
    input.endFrame();
    return;
  }

  if (ui.screen === GAME_STATE.SELECT) {
    handleSelectInput();
    input.endFrame();
    return;
  }

  handleCombatHudClicks();

  if (ui.screen === GAME_STATE.ROUND_INTRO) {
    ui.stateTimer--;
    if (ui.stateTimer === 24) {
      ui.bannerText = 'FIGHT!';
      ui.subBannerText = '';
      ui.bannerColor = '#63f2ff';
    }
    if (ui.stateTimer <= 0) {
      ui.screen = GAME_STATE.FIGHT;
      ui.bannerText = '';
      ui.subBannerText = '';
    }
    vfx.update();
    input.endFrame();
    return;
  }

  if (ui.screen === GAME_STATE.FIGHT) {
    const p1In = input.readPlayer(0);
    const p2Virt = ui.mode === MODE.VS_CPU ? ai.decide(match.p2, match.p1) : ui.mode === MODE.TRAINING ? {} : null;
    const p2In = input.readPlayer(1, p2Virt);

    stepCombat(match, p1In, p2In, {
      infiniteTime: ui.mode === MODE.TRAINING,
      trainingMode: ui.mode === MODE.TRAINING,
    });
    vfx.consumeEvents(match.events, match);
    sound.consumeEvents(match.events);
    vfx.update();
    sound.tickBgm(true);

    const koEv = match.events.find((e) => e.type === 'ko');
    if (koEv) {
      ui.screen = GAME_STATE.KO_FREEZE;
      ui.stateTimer = 64;
      ui.bannerText = koEv.reason === 'K.O.' ? 'K.O.!' : koEv.reason;
      ui.subBannerText =
        koEv.winner === -1
          ? 'DRAW ROUND'
          : `P${koEv.winner + 1} ${koEv.winner === 0 ? match.p1.spec.name : match.p2.spec.name} WINS`;
      ui.bannerColor = '#ffe16b';
      const loser = koEv.winner === 0 ? match.p2 : match.p1;
      vfx.spawnKoBurst(loser.x, loser.y - 20);
      if (koEv.winner === 0) match.p1.state = FIGHTER_STATE.VICTORY;
      if (koEv.winner === 1) match.p2.state = FIGHTER_STATE.VICTORY;
    }

    if (input.lastKeyCode === 'Escape') {
      ui.screen = GAME_STATE.SELECT;
      ui.bannerText = '';
      ui.subBannerText = '';
    }
    input.endFrame();
    return;
  }

  if (ui.screen === GAME_STATE.KO_FREEZE) {
    ui.stateTimer--;
    if (ui.stateTimer % 2 === 0) vfx.update();
    if (ui.stateTimer <= 0) {
      if (match.winnerSlot !== -1) {
        ui.screen = GAME_STATE.MATCH_END;
        ui.bannerText = '';
        ui.subBannerText = '';
      } else {
        match.roundNumber++;
        resetRound(match);
        vfx.clear();
        ui.screen = GAME_STATE.ROUND_INTRO;
        ui.stateTimer = 76;
        ui.bannerText = `ROUND ${match.roundNumber}`;
        ui.subBannerText = `${match.p1.spec.name} VS ${match.p2.spec.name}`;
        ui.bannerColor = '#ffe79e';
      }
    }
    input.endFrame();
    return;
  }

  if (ui.screen === GAME_STATE.MATCH_END) {
    vfx.update();
    const btns = getMatchEndButtons();
    const p = input.pointer;
    const p1 = input.readPlayer(0);
    const p2 = input.readPlayer(1);

    if (p1.pressed.right || p2.pressed.right) ui.endCursor = (ui.endCursor + 1) % 3;
    if (p1.pressed.left || p2.pressed.left) ui.endCursor = (ui.endCursor + 2) % 3;

    const triggerEndChoice = (idx) => {
      if (idx === 0) startNewMatch();
      else if (idx === 1) ui.screen = GAME_STATE.SELECT;
      else ui.screen = GAME_STATE.TITLE;
      sound.playUiConfirm();
    };

    if (p.clicked) {
      if (pointInRect(p.x, p.y, btns.rematch)) triggerEndChoice(0);
      else if (pointInRect(p.x, p.y, btns.select)) triggerEndChoice(1);
      else if (pointInRect(p.x, p.y, btns.title)) triggerEndChoice(2);
    } else if (input.lastKeyCode === 'Enter' || input.lastKeyCode === 'Space') {
      triggerEndChoice(ui.endCursor);
    }
    input.endFrame();
  }
}

function renderFrame() {
  let sx = 0;
  let sy = 0;
  if (match.shakeFrames > 0 && match.shakeMag > 0) {
    const sign = match.shakeFrames % 2 === 0 ? 1 : -1;
    sx = Math.round(match.shakeDirX * match.shakeMag * sign);
    sy = Math.round(match.shakeDirY * match.shakeMag * sign);
  }

  ctx.save();
  ctx.clearRect(0, 0, LOGIC_W, LOGIC_H);
  ctx.translate(sx, sy);

  drawStage(ctx, ui.stageIndex, ui.tick);

  if (ui.screen === GAME_STATE.TITLE) {
    previewFighters[0].x = 68;
    previewFighters[0].y = FLOOR_Y;
    previewFighters[0].facing = 1;
    previewFighters[0].animTick = ui.tick;
    previewFighters[1].x = 252;
    previewFighters[1].y = FLOOR_Y;
    previewFighters[1].facing = -1;
    previewFighters[1].animTick = ui.tick + 12;
    drawFighter(ctx, previewFighters[0]);
    drawFighter(ctx, previewFighters[1]);
    drawTitleScreen(ctx, ui, ui.tick, input.pointer);
  } else if (ui.screen === GAME_STATE.SELECT) {
    drawSelectScreen(ctx, ui, previewFighters, ui.tick, input.pointer);
  } else {
    const superActor = match.superActorSlot === 0 ? match.p1 : match.superActorSlot === 1 ? match.p2 : null;
    vfx.drawBackLayer(ctx);
    drawFighter(ctx, match.p1, { showBoxes: ui.showBoxes });
    drawFighter(ctx, match.p2, { showBoxes: ui.showBoxes });
    drawProjectiles(ctx, match.projectiles, ui.tick);
    vfx.draw(ctx, match.superFlash, superActor);
    drawCombatHud(ctx, match, ui, input.pointer);
    if (ui.screen === GAME_STATE.MATCH_END) {
      drawMatchEndOverlay(ctx, match, ui, input.pointer);
    }
  }

  ctx.restore();

  displayCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  displayCtx.drawImage(bufferCanvas, 0, 0, CANVAS_W, CANVAS_H);
}

let lastTime = performance.now();
let accumulator = 0;

function loop(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  accumulator += dt;
  while (accumulator >= FIXED_DT) {
    stepFixedFrame();
    accumulator -= FIXED_DT;
  }
  renderFrame();
  requestAnimationFrame(loop);
}

renderFrame();
requestAnimationFrame(loop);
