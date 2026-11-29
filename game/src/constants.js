/**
 * Core resolution, physics, state, and keybinding constants for Iron Lantern Duel.
 * Logical 320x180 pixel space scales cleanly by 4x to 1280x720 with zero subpixel blur.
 */

export const LOGIC_W = 320;
export const LOGIC_H = 180;
export const SCALE = 4;
export const CANVAS_W = LOGIC_W * SCALE;
export const CANVAS_H = LOGIC_H * SCALE;

export const FIXED_DT = 1 / 60;
export const FLOOR_Y = 154;
export const STAGE_LEFT = 22;
export const STAGE_RIGHT = LOGIC_W - 22;
export const GRAVITY = 0.41;

export const ROUND_TIME_SECONDS = 99;
export const ROUNDS_TO_WIN = 2;
export const MAX_METER = 100;
export const EX_COST = 50;
export const BURST_COST = 50;
export const MAX_GUARD = 100;
export const PARRY_WINDOW_FRAMES = 6;
export const INPUT_BUFFER_FRAMES = 7;

export const GAME_STATE = {
  TITLE: 'TITLE',
  SELECT: 'SELECT',
  ROUND_INTRO: 'ROUND_INTRO',
  FIGHT: 'FIGHT',
  KO_FREEZE: 'KO_FREEZE',
  ROUND_END: 'ROUND_END',
  MATCH_END: 'MATCH_END',
};

export const FIGHTER_STATE = {
  IDLE: 'IDLE',
  WALK_F: 'WALK_F',
  WALK_B: 'WALK_B',
  CROUCH: 'CROUCH',
  JUMP: 'JUMP',
  DASH_F: 'DASH_F',
  DASH_B: 'DASH_B',
  ATTACK: 'ATTACK',
  BLOCK_STAND: 'BLOCK_STAND',
  BLOCK_CROUCH: 'BLOCK_CROUCH',
  PARRY_ACTIVE: 'PARRY_ACTIVE',
  PARRY_SUCCESS: 'PARRY_SUCCESS',
  HITSTUN: 'HITSTUN',
  WALL_BOUNCE: 'WALL_BOUNCE',
  KNOCKDOWN: 'KNOCKDOWN',
  GUARD_CRUSH: 'GUARD_CRUSH',
  THROW_TECH: 'THROW_TECH',
  VICTORY: 'VICTORY',
  DEFEAT: 'DEFEAT',
};

export const MODE = {
  VERSUS_2P: '2P',
  VS_CPU: 'CPU',
  TRAINING: 'TRAINING',
};

export const P1_KEYS = {
  left: ['KeyA'],
  right: ['KeyD'],
  up: ['KeyW'],
  down: ['KeyS'],
  light: ['KeyF'],
  heavy: ['KeyG'],
  special: ['KeyH'],
  throwBtn: ['KeyR'],
  superParry: ['KeyT'],
  dash: ['ShiftLeft', 'KeyE'],
};

export const P2_KEYS = {
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  up: ['ArrowUp'],
  down: ['ArrowDown'],
  light: ['KeyJ', 'Numpad1'],
  heavy: ['KeyK', 'Numpad2'],
  special: ['KeyL', 'Numpad3'],
  throwBtn: ['KeyU', 'Numpad4'],
  superParry: ['KeyI', 'Numpad5'],
  dash: ['ShiftRight', 'KeyO', 'Numpad0'],
};

export const ACTIONS = [
  'left',
  'right',
  'up',
  'down',
  'light',
  'heavy',
  'special',
  'throwBtn',
  'superParry',
  'dash',
];
