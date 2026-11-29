/**
 * Dual-buffer pixel VFX system (base layer + additive glow buffer):
 * - Diagonal slash hit sparks, bright cross-flares, directional embers & light bloom
 * - Distinct cyan shield diamonds (Block) vs golden starburst rings (Just Parry)
 * - Afterimage trails for Dash / EX / Super moves and persistent fading floor scorch marks
 */

import { FLOOR_Y, LOGIC_H, LOGIC_W } from './constants.js';
import { drawFighter } from './fighterRenderer.js';

const MAX_PARTICLES = 150;
const MAX_RINGS = 20;
const MAX_DECALS = 14;
const MAX_GHOSTS = 12;

export class VfxSystem {
  constructor() {
    this.glowCanvas = document.createElement('canvas');
    this.glowCanvas.width = LOGIC_W;
    this.glowCanvas.height = LOGIC_H;
    this.glowCtx = this.glowCanvas.getContext('2d');
    this.glowCtx.imageSmoothingEnabled = false;

    this.particles = [];
    this.rings = [];
    this.flares = [];
    this.slashes = [];
    this.decals = [];
    this.ghosts = [];
  }

  clear() {
    this.particles.length = 0;
    this.rings.length = 0;
    this.flares.length = 0;
    this.slashes.length = 0;
    this.decals.length = 0;
    this.ghosts.length = 0;
  }

  spawnAfterimage(fighter, color) {
    // Snapshot lightweight pose state for crisp trail ghost
    this.ghosts.push({
      snapshot: { ...fighter, flashFrames: 0 },
      color: color || fighter.spec.palette.accent,
      life: 10,
      maxLife: 10,
    });
    if (this.ghosts.length > MAX_GHOSTS) this.ghosts.shift();
  }

  spawnFloorCrack(x, heavy = false) {
    this.decals.push({
      x: Math.round(x),
      w: heavy ? 22 : 12,
      life: 160,
      maxLife: 160,
    });
    if (this.decals.length > MAX_DECALS) this.decals.shift();
  }

  spawnHitSparks(x, y, dir, color, heavy = false) {
    const count = heavy ? 22 : 12;
    this.flares.push({ x, y, life: heavy ? 10 : 6, maxLife: heavy ? 10 : 6, size: heavy ? 24 : 15, color });
    this.rings.push({ x, y, r: 4, maxR: heavy ? 34 : 20, life: 12, maxLife: 12, color, diamond: false });
    this.slashes.push({ x, y, len: heavy ? 28 : 16, dir, life: 7, maxLife: 7, color });
    if (heavy) this.spawnFloorCrack(x, true);

    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 1.6;
      const speed = (heavy ? 2.6 : 1.8) + Math.random() * 2.8;
      this.particles.push({
        x,
        y,
        vx: dir * Math.cos(spread) * speed,
        vy: Math.sin(spread) * speed - 0.7,
        gravity: 0.08,
        size: i % 3 === 0 ? 2 : 1,
        life: 11 + Math.floor(Math.random() * 11),
        maxLife: 22,
        color: i % 4 === 0 ? '#ffffff' : color,
        glow: true,
      });
    }
    this._trim();
  }

  spawnBlockSparks(x, y, color = '#78d8ff') {
    this.rings.push({ x, y, r: 5, maxR: 24, life: 11, maxLife: 11, color, diamond: true });
    for (let i = 0; i < 9; i++) {
      const a = (Math.PI * 2 * i) / 9;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * 1.9,
        vy: Math.sin(a) * 1.9,
        gravity: 0.02,
        size: i % 2 === 0 ? 2 : 1,
        life: 10,
        maxLife: 10,
        color: i % 2 === 0 ? '#ffffff' : color,
        glow: true,
      });
    }
    this._trim();
  }

  spawnParryBurst(x, y, color = '#ffd954') {
    this.flares.push({ x, y, life: 12, maxLife: 12, size: 30, color });
    this.rings.push({ x, y, r: 4, maxR: 40, life: 16, maxLife: 16, color, diamond: false });
    this.rings.push({ x, y, r: 3, maxR: 26, life: 13, maxLife: 13, color: '#ffffff', diamond: true });
    for (let i = 0; i < 18; i++) {
      const a = (Math.PI * 2 * i) / 18;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * 2.8,
        vy: Math.sin(a) * 2.8,
        gravity: 0,
        size: 2,
        life: 15,
        maxLife: 15,
        color: i % 2 === 0 ? '#ffffff' : color,
        glow: true,
      });
    }
    this._trim();
  }

  spawnDust(x, y = FLOOR_Y, count = 6) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 12,
        y: y - 1,
        vx: (Math.random() - 0.5) * 1.3,
        vy: -0.4 - Math.random() * 0.6,
        gravity: 0.02,
        size: 2,
        life: 13,
        maxLife: 13,
        color: '#9e97ad',
        glow: false,
      });
    }
    this._trim();
  }

  spawnKoBurst(x, y) {
    this.spawnFloorCrack(x, true);
    this.flares.push({ x, y, life: 18, maxLife: 18, size: 44, color: '#ff7043' });
    this.rings.push({ x, y, r: 5, maxR: 68, life: 24, maxLife: 24, color: '#ffe16b', diamond: false });
    this.rings.push({ x, y, r: 3, maxR: 48, life: 20, maxLife: 20, color: '#ff5238', diamond: false });
    for (let i = 0; i < 32; i++) {
      const a = (Math.PI * 2 * i) / 32;
      const spd = 1.6 + (i % 4) * 1.05;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        gravity: 0.05,
        size: i % 2 === 0 ? 2 : 1,
        life: 22,
        maxLife: 22,
        color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#ffe16b' : '#ff6c47',
        glow: true,
      });
    }
    this._trim();
  }

  consumeEvents(events, match = null) {
    for (const ev of events) {
      if (ev.type === 'hit') {
        this.spawnHitSparks(ev.x, ev.y, ev.dir || 1, ev.color || '#ff8a47', ev.heavy);
      } else if (ev.type === 'block') {
        this.spawnBlockSparks(ev.x, ev.y, ev.color || '#78d8ff');
      } else if (ev.type === 'parry' || ev.type === 'guardCrush') {
        this.spawnParryBurst(ev.x, ev.y, ev.color || '#ffd954');
      } else if (ev.type === 'jump' || ev.type === 'land' || ev.type === 'dash') {
        this.spawnDust(ev.x, ev.y, 6);
      } else if (ev.type === 'super' || ev.type === 'ex') {
        this.spawnParryBurst(ev.x, ev.y, ev.color || '#ffe16b');
      } else if (ev.type === 'afterimage' && match) {
        const fighter = ev.slot === 0 ? match.p1 : match.p2;
        this.spawnAfterimage(fighter, fighter.move?.isEx ? '#ffe16b' : fighter.spec.palette.accent);
      }
    }
  }

  _trim() {
    if (this.particles.length > MAX_PARTICLES) this.particles.splice(0, this.particles.length - MAX_PARTICLES);
    if (this.rings.length > MAX_RINGS) this.rings.splice(0, this.rings.length - MAX_RINGS);
  }

  update() {
    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.life--;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const r of this.rings) {
      r.life--;
      const t = 1 - r.life / r.maxLife;
      r.r = Math.round(4 + (r.maxR - 4) * t);
    }
    this.rings = this.rings.filter((r) => r.life > 0);

    for (const f of this.flares) f.life--;
    this.flares = this.flares.filter((f) => f.life > 0);

    for (const s of this.slashes) s.life--;
    this.slashes = this.slashes.filter((s) => s.life > 0);

    for (const d of this.decals) d.life--;
    this.decals = this.decals.filter((d) => d.life > 0);

    for (const g of this.ghosts) g.life--;
    this.ghosts = this.ghosts.filter((g) => g.life > 0);
  }

  drawBackLayer(ctx) {
    // Persistent fading floor impact scorch/crack decals
    for (const d of this.decals) {
      const a = Math.min(0.65, d.life / d.maxLife);
      ctx.fillStyle = `rgba(10, 8, 14, ${a.toFixed(2)})`;
      ctx.fillRect(Math.round(d.x - d.w / 2), FLOOR_Y + 1, d.w, 3);
      ctx.fillStyle = `rgba(120, 108, 138, ${(a * 0.45).toFixed(2)})`;
      ctx.fillRect(Math.round(d.x - d.w / 2 + 2), FLOOR_Y + 4, d.w - 4, 1);
    }
    // Crisp Dash / EX / Super afterimage silhouettes behind active fighters
    for (const g of this.ghosts) {
      drawFighter(ctx, g.snapshot, {
        ghostColor: g.color,
        ghostAlpha: 0.45 * (g.life / g.maxLife),
      });
    }
  }

  draw(ctx, superFlash = 0, superActor = null) {
    if (superFlash > 0 && superActor) {
      ctx.fillStyle = 'rgba(6, 7, 16, 0.72)';
      ctx.fillRect(0, 0, LOGIC_W, LOGIC_H);
      ctx.fillStyle = superActor.spec.palette.accent;
      for (let i = -4; i <= 4; i++) {
        ctx.fillRect(0, Math.round(superActor.y - 28 + i * 7), LOGIC_W, i === 0 ? 3 : 1);
      }
    }

    const gctx = this.glowCtx;
    gctx.clearRect(0, 0, LOGIC_W, LOGIC_H);

    for (const p of this.particles) {
      if (p.glow) continue;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }

    // Dynamic soft radial illumination around flares (zero hard square edges)
    for (const fl of this.flares) {
      const s = Math.max(4, Math.round(fl.size * (fl.life / fl.maxLife)));
      const cx = Math.round(fl.x);
      const cy = Math.round(fl.y);
      const grad = gctx.createRadialGradient(cx, cy, 1, cx, cy, s + 4);
      grad.addColorStop(0, 'rgba(255, 245, 200, 0.55)');
      grad.addColorStop(0.45, 'rgba(255, 190, 95, 0.22)');
      grad.addColorStop(1, 'rgba(255, 160, 60, 0)');
      gctx.fillStyle = grad;
      gctx.beginPath();
      gctx.arc(cx, cy, s + 4, 0, Math.PI * 2);
      gctx.fill();
      gctx.fillStyle = fl.color;
      gctx.fillRect(cx - s, cy - 1, s * 2, 3);
      gctx.fillRect(cx - 1, cy - s, 3, s * 2);
      gctx.fillStyle = '#ffffff';
      gctx.fillRect(cx - Math.floor(s * 0.6), cy, Math.floor(s * 1.2), 1);
      gctx.fillRect(cx, cy - Math.floor(s * 0.6), 1, Math.floor(s * 1.2));
    }

    // Diagonal impact cut lines
    for (const sl of this.slashes) {
      const cx = Math.round(sl.x);
      const cy = Math.round(sl.y);
      const half = Math.round(sl.len * 0.5);
      for (let i = -half; i <= half; i++) {
        gctx.fillStyle = sl.color;
        gctx.fillRect(cx + i * sl.dir, cy - Math.round(i * 0.7) - 1, 2, 3);
        gctx.fillStyle = '#ffffff';
        gctx.fillRect(cx + i * sl.dir, cy - Math.round(i * 0.7), 1, 1);
      }
    }

    // Pixel shockwave rings
    for (const r of this.rings) {
      const cx = Math.round(r.x);
      const cy = Math.round(r.y);
      gctx.fillStyle = r.color;
      if (r.diamond) {
        for (let i = -r.r; i <= r.r; i++) {
          const d = r.r - Math.abs(i);
          gctx.fillRect(cx + i, cy - d, 2, 2);
          gctx.fillRect(cx + i, cy + d, 2, 2);
        }
      } else {
        for (let a = 0; a < 32; a++) {
          const theta = (Math.PI * 2 * a) / 32;
          gctx.fillRect(Math.round(cx + Math.cos(theta) * r.r), Math.round(cy + Math.sin(theta) * r.r), 2, 2);
        }
      }
    }

    for (const p of this.particles) {
      if (!p.glow) continue;
      gctx.fillStyle = p.color;
      gctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(this.glowCanvas, 0, 0);
    ctx.restore();
  }
}
