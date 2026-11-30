/**
 * Tactical fighting AI opponent: uses dash/backdash spacing, anti-airs jumps,
 * guards high/low mixups, whiff-punishes recovery, spends 50% EX & Iron Burst, and fires Supers.
 */

import { BURST_COST, EX_COST, FIGHTER_STATE, FLOOR_Y, MAX_METER } from './constants.js';
import { getMove } from './moves.js';

export class FighterAI {
  constructor(difficulty = 'rival') {
    this.difficulty = difficulty;
    this.thinkTimer = 0;
    this.intent = {};
    this.blockTimer = 0;
    this.blockLow = false;
  }

  decide(self, opp) {
    const out = {};
    const dist = Math.abs(opp.x - self.x);
    const dirToOpp = opp.x >= self.x ? 'right' : 'left';
    const dirAway = opp.x >= self.x ? 'left' : 'right';
    const heavyReach = getMove(self.id, 'heavy').reach;

    // Emergency Iron Burst escape when taking a 3+ hit combo
    if (self.state === FIGHTER_STATE.HITSTUN && self.comboTaken >= 3 && self.meter >= BURST_COST && Math.random() < 0.25) {
      out.superParry = true;
      out.superParryJust = true;
      out.special = true;
      return out;
    }

    if (this.blockTimer > 0) {
      this.blockTimer--;
      out[dirAway] = true;
      if (this.blockLow) out.down = true;
      return out;
    }

    // Reactive defense & whiff punish
    if (opp.state === FIGHTER_STATE.ATTACK && opp.move && dist <= opp.move.reach + 24) {
      const inRecovery = opp.moveFrame >= opp.move.startup + opp.move.active;
      if (inRecovery && dist <= heavyReach + 8) {
        out[dirToOpp] = true;
        if (self.meter >= EX_COST && Math.random() < 0.35) {
          out.heavy = true;
          out.special = true;
          out.specialJust = true;
        } else {
          out.heavy = true;
          out.heavyJust = true;
        }
        return out;
      }
      if (Math.random() < 0.72) {
        this.blockTimer = 14;
        this.blockLow = opp.move.height === 'low';
        out[dirAway] = true;
        if (this.blockLow) out.down = true;
        if (opp.moveFrame <= opp.move.startup && Math.random() < 0.18 && self.meter < MAX_METER) {
          out.superParry = true;
          out.superParryJust = true;
        }
        return out;
      }
    }

    // Anti-air reaction
    if (opp.y < FLOOR_Y - 24 && dist < 64 && this.thinkTimer <= 0) {
      this.thinkTimer = 10;
      if (self.id === 'kaze') {
        out.special = true;
        out.specialJust = true;
      } else {
        out.heavy = true;
        out.heavyJust = true;
      }
      return out;
    }

    if (this.thinkTimer > 0) {
      this.thinkTimer--;
      return this.intent;
    }

    this.thinkTimer = 8 + Math.floor(Math.random() * 7);
    this.intent = {};

    if (self.meter >= MAX_METER && dist <= 70 && Math.random() < 0.55) {
      out.superParry = true;
      out.superParryJust = true;
      return out;
    }

    if (dist <= 30) {
      const r = Math.random();
      if (r < 0.24) {
        out.throwBtn = true;
        out.throwBtnJust = true;
      } else if (r < 0.54) {
        out.light = true;
        out.lightJust = true;
      } else if (r < 0.78) {
        out.down = true;
        out.light = true;
        out.lightJust = true;
      } else {
        out[dirAway] = true;
        out.dash = true;
        out.dashJust = true;
      }
      return out;
    }

    if (dist <= heavyReach + 8) {
      const r = Math.random();
      if (r < 0.34) {
        out.heavy = true;
        out.heavyJust = true;
      } else if (r < 0.58) {
        out[dirToOpp] = true;
        out.special = true;
        out.specialJust = true;
      } else if (r < 0.72 && self.meter >= EX_COST) {
        out.heavy = true;
        out.special = true;
        out.specialJust = true;
      } else if (r < 0.86) {
        this.intent[dirToOpp] = true;
      } else {
        this.intent[dirAway] = true;
      }
      return out;
    }

    const r = Math.random();
    if ((self.id === 'vespa' || self.id === 'lyra' || self.id === 'bram' || self.id === 'sora' || self.id === 'tetsun') && r < 0.38) {
      out.special = true;
      out.specialJust = true;
    } else if (r < 0.62) {
      out[dirToOpp] = true;
      out.dash = true;
      out.dashJust = true;
    } else if (r < 0.86) {
      this.intent[dirToOpp] = true;
    } else {
      this.intent[dirToOpp] = true;
      this.intent.up = true;
    }
    return out;
  }
}
