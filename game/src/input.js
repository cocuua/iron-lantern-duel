/**
 * Keyboard, input-buffer, double-tap dash, and logical-coordinate mouse handler.
 * Exports createVirtualInput() so AI and deterministic replay share the exact same contract.
 */

import { ACTIONS, INPUT_BUFFER_FRAMES, LOGIC_H, LOGIC_W, P1_KEYS, P2_KEYS } from './constants.js';

function emptyFrameState() {
  const s = {};
  for (const a of ACTIONS) s[a] = false;
  return s;
}

export function createVirtualInput(overrides = {}) {
  const held = emptyFrameState();
  const pressed = emptyFrameState();
  const buffered = {};
  for (const a of ACTIONS) {
    held[a] = Boolean(overrides[a]);
    pressed[a] = Boolean(overrides[`${a}Just`]);
    buffered[a] = pressed[a] ? INPUT_BUFFER_FRAMES : 0;
  }
  return {
    held,
    pressed,
    buffered,
    consume: (action) => {
      buffered[action] = 0;
    },
  };
}

export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.heldCodes = new Set();
    this.prevHeldCodes = new Set();
    this.justPressedCodes = new Set();

    this.buffers = [this._createBuffer(), this._createBuffer()];
    this.doubleTap = [
      { dir: null, timer: 0 },
      { dir: null, timer: 0 },
    ];

    this.pointer = {
      x: -100,
      y: -100,
      down: false,
      clicked: false,
      justMoved: false,
    };

    this.anyKeyJustPressed = false;
    this.lastKeyCode = null;
    this._bindEvents();
  }

  _createBuffer() {
    const buf = {};
    for (const a of ACTIONS) buf[a] = 0;
    return buf;
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!this.heldCodes.has(e.code)) {
        this.anyKeyJustPressed = true;
        this.lastKeyCode = e.code;
        this.justPressedCodes.add(e.code);
      }
      this.heldCodes.add(e.code);
    }, { passive: false });

    window.addEventListener('keyup', (e) => {
      this.heldCodes.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.heldCodes.clear();
      this.prevHeldCodes.clear();
      this.justPressedCodes.clear();
      this.pointer.down = false;
    });

    const updateCoords = (clientX, clientY) => {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      this.pointer.x = ((clientX - rect.left) / rect.width) * LOGIC_W;
      this.pointer.y = ((clientY - rect.top) / rect.height) * LOGIC_H;
      this.pointer.justMoved = true;
    };

    this.canvas.addEventListener('mousemove', (e) => updateCoords(e.clientX, e.clientY));
    this.canvas.addEventListener('mousedown', (e) => {
      updateCoords(e.clientX, e.clientY);
      if (e.button === 0) {
        this.pointer.down = true;
        this.pointer.clicked = true;
      }
    });
    window.addEventListener('mouseup', () => {
      this.pointer.down = false;
    });
  }

  readPlayer(slot, virtualOverride = null) {
    if (virtualOverride) {
      return createVirtualInput(virtualOverride);
    }
    const map = slot === 0 ? P1_KEYS : P2_KEYS;
    const held = emptyFrameState();
    const pressed = emptyFrameState();
    const buf = this.buffers[slot];

    for (const action of ACTIONS) {
      const codes = map[action] || [];
      let isHeld = false;
      let isJust = false;
      for (const code of codes) {
        if (this.heldCodes.has(code)) {
          isHeld = true;
          if (!this.prevHeldCodes.has(code)) isJust = true;
        }
        if (this.justPressedCodes.has(code)) {
          isJust = true;
        }
      }
      held[action] = isHeld;
      pressed[action] = isJust;
      if (isJust) {
        buf[action] = INPUT_BUFFER_FRAMES;
      } else if (buf[action] > 0) {
        buf[action]--;
      }
    }

    // Detect quick double-tap left/right for classic fighting dash / backdash
    const dt = this.doubleTap[slot];
    if (dt.timer > 0) dt.timer--;
    if (pressed.left || pressed.right) {
      const dir = pressed.left ? 'left' : 'right';
      if (dt.dir === dir && dt.timer > 0) {
        pressed.dash = true;
        buf.dash = INPUT_BUFFER_FRAMES;
        dt.timer = 0;
      } else {
        dt.dir = dir;
        dt.timer = 13;
      }
    }

    return {
      held,
      pressed,
      buffered: { ...buf },
      consume: (action) => {
        buf[action] = 0;
      },
    };
  }

  endFrame() {
    this.prevHeldCodes = new Set(this.heldCodes);
    this.justPressedCodes.clear();
    this.pointer.clicked = false;
    this.pointer.justMoved = false;
    this.anyKeyJustPressed = false;
    this.lastKeyCode = null;
  }
}
