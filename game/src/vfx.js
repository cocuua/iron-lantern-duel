/**
 * Dual-buffer pixelfx-style VFX engine (base layer + additive glow canvas):
 * - Multi-stage impact sparks: bright white cores, tapered diagonal slash ribbons,
 *   velocity-stretched spark streaks, dashed pixel shockwave rings, and local ground lighting
 * - Distinct visual languages: Cyan Hex Shield (Guard), Gold Octagon Starburst (Just Parry),
 *   Platinum X-Flare (Weapon Clash), and Dramatic Finish radial speedlines (K.O.)
 * - Afterimage ghosts for Dash / EX / Super and persistent fading floor cracks/scorch marks
 */

import { FLOOR_Y, LOGIC_H, LOGIC_W } from './constants.js';
import { drawFighter } from './fighterRenderer.js';

const MAX_PARTICLES = 180;
const MAX_RINGS = 24;
const MAX_DECALS = 16;
const MAX_GHOSTS = 14;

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
    this.dramaticKo = { active: false, x: 160, y: 120, timer: 0 };
  }

  clear() {
    this.particles.length = 0;
    this.rings.length = 0;
    this.flares.length = 0;
    this.slashes.length = 0;
    this.decals.length = 0;
    this.ghosts.length = 0;
    this.dramaticKo = { active: false, x: 160, y: 120, timer: 0 };
  }

  spawnAfterimage(fighter, color) {
    this.ghosts.push({
      snapshot: { ...fighter, flashFrames: 0 },
      color: color || fighter.spec.palette.accent,
      life: 11,
      maxLife: 11,
    });
    if (this.ghosts.length > MAX_GHOSTS) this.ghosts.shift();
  }

  spawnFloorCrack(x, heavy = false) {
    this.decals.push({
      x: Math.round(x),
      w: heavy ? 26 : 14,
      life: 180,
      maxLife: 180,
    });
    if (this.decals.length > MAX_DECALS) this.decals.shift();
  }

  spawnHitSparks(x, y, dir, color, heavy = false) {
    const count = heavy ? 28 : 14;
    this.flares.push({
      x,
      y,
      life: heavy ? 11 : 7,
      maxLife: heavy ? 11 : 7,
      size: heavy ? 28 : 16,
      color,
      rays: heavy ? 8 : 4,
    });
    this.rings.push({ x, y, r: 4, maxR: heavy ? 38 : 22, life: 13, maxLife: 13, color, shape: 'dashed' });
    if (heavy) {
      this.rings.push({ x, y, r: 2, maxR: 24, life: 10, maxLife: 10, color: '#ffffff', shape: 'circle' });
      this.spawnFloorCrack(x, true);
      this.spawnDust(x, FLOOR_Y, 8, dir);
    }

    // Twin crossing tapered slash streaks on heavy hits
    this.slashes.push({ x, y, len: heavy ? 34 : 18, dir, slope: -0.68, life: 8, maxLife: 8, color });
    if (heavy) {
      this.slashes.push({ x: x + dir * 3, y: y - 2, len: 22, dir, slope: 0.52, life: 7, maxLife: 7, color: '#ffe891' });
    }

    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 1.75;
      const speed = (heavy ? 2.6 : 1.9) + Math.random() * 3.4;
      const vx = dir * Math.cos(spread) * speed;
      const vy = Math.sin(spread) * speed - 0.75;
      this.particles.push({
        x,
        y,
        vx,
        vy,
        gravity: 0.08,
        size: i % 3 === 0 ? 2 : 1,
        streak: i % 2 === 0,
        life: 10 + Math.floor(Math.random() * 12),
        maxLife: 22,
        color: i % 4 === 0 ? '#ffffff' : i % 4 === 1 ? '#ffe680' : color,
        glow: true,
      });
    }
    this._trim();
  }

  spawnBlockSparks(x, y, color = '#78d8ff') {
    this.rings.push({ x, y, r: 6, maxR: 26, life: 12, maxLife: 12, color, shape: 'hex' });
    this.flares.push({ x, y, life: 6, maxLife: 6, size: 14, color, rays: 4 });
    for (let i = 0; i < 11; i++) {
      const a = (Math.PI * 2 * i) / 11;
      const spd = 1.6 + (i % 3) * 0.7;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        gravity: 0.02,
        size: i % 2 === 0 ? 2 : 1,
        streak: true,
        life: 10,
        maxLife: 10,
        color: i % 2 === 0 ? '#ffffff' : color,
        glow: true,
      });
    }
    this._trim();
  }

  spawnParryBurst(x, y, color = '#ffd954') {
    this.flares.push({ x, y, life: 13, maxLife: 13, size: 34, color, rays: 8 });
    this.rings.push({ x, y, r: 5, maxR: 44, life: 16, maxLife: 16, color, shape: 'hex' });
    this.rings.push({ x, y, r: 3, maxR: 30, life: 14, maxLife: 14, color: '#ffffff', shape: 'diamond' });
    this.rings.push({ x, y, r: 4, maxR: 20, life: 11, maxLife: 11, color: '#7ae8ff', shape: 'circle' });
    for (let i = 0; i < 22; i++) {
      const a = (Math.PI * 2 * i) / 22;
      const spd = 2.0 + (i % 3) * 1.1;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        gravity: 0,
        size: i % 2 === 0 ? 2 : 1,
        streak: i % 2 === 0,
        life: 15,
        maxLife: 15,
        color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? color : '#8df7ff',
        glow: true,
      });
    }
    this._trim();
  }

  spawnClashBurst(x, y) {
    this.flares.push({ x, y, life: 14, maxLife: 14, size: 40, color: '#ffe878', rays: 8 });
    this.slashes.push({ x, y, len: 40, dir: 1, slope: -0.8, life: 10, maxLife: 10, color: '#ffe878' });
    this.slashes.push({ x, y, len: 40, dir: 1, slope: 0.8, life: 10, maxLife: 10, color: '#7ae8ff' });
    this.rings.push({ x, y, r: 5, maxR: 50, life: 18, maxLife: 18, color: '#ffffff', shape: 'dashed' });
    this.rings.push({ x, y, r: 3, maxR: 32, life: 15, maxLife: 15, color: '#ffd954', shape: 'diamond' });
    for (let i = 0; i < 28; i++) {
      const a = (Math.PI * 2 * i) / 28;
      const spd = 2.2 + (i % 4) * 0.9;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        gravity: 0.05,
        size: i % 2 === 0 ? 2 : 1,
        streak: true,
        life: 16,
        maxLife: 16,
        color: i % 3 === 0 ? '#ffffff' : '#ffe066',
        glow: true,
      });
    }
    this._trim();
  }

  spawnDust(x, y = FLOOR_Y, count = 7, dir = 0) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y - 1,
        vx: (Math.random() - 0.5) * 1.4 + dir * 0.65,
        vy: -0.45 - Math.random() * 0.8,
        gravity: 0.03,
        size: i % 2 === 0 ? 2 : 1,
        streak: false,
        life: 14,
        maxLife: 14,
        color: i % 2 === 0 ? '#b2abc2' : '#7b748c',
        glow: false,
      });
    }
    this._trim();
  }

  spawnKoBurst(x, y) {
    this.spawnFloorCrack(x, true);
    this.spawnDust(x, FLOOR_Y, 14, 0);
    this.dramaticKo = { active: true, x, y, timer: 72 };
    this.flares.push({ x, y, life: 20, maxLife: 20, size: 48, color: '#ff7043', rays: 8 });
    this.slashes.push({ x, y, len: 52, dir: 1, slope: -0.55, life: 12, maxLife: 12, color: '#ffe16b' });
    this.slashes.push({ x, y, len: 42, dir: 1, slope: 0.65, life: 12, maxLife: 12, color: '#ff5238' });
    this.rings.push({ x, y, r: 6, maxR: 74, life: 24, maxLife: 24, color: '#ffe16b', shape: 'dashed' });
    this.rings.push({ x, y, r: 4, maxR: 52, life: 20, maxLife: 20, color: '#ff5238', shape: 'circle' });
    for (let i = 0; i < 40; i++) {
      const a = (Math.PI * 2 * i) / 40;
      const spd = 1.6 + (i % 5) * 0.95;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 0.4,
        gravity: 0.05,
        size: i % 2 === 0 ? 2 : 1,
        streak: i % 2 === 0,
        life: 24,
        maxLife: 24,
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
      } else if (ev.type === 'clash') {
        this.spawnClashBurst(ev.x, ev.y);
      } else if (ev.type === 'parry' || ev.type === 'guardCrush') {
        this.spawnParryBurst(ev.x, ev.y, ev.color || '#ffd954');
      } else if (ev.type === 'jump' || ev.type === 'land' || ev.type === 'dash') {
        this.spawnDust(ev.x, ev.y, 7);
      } else if (ev.type === 'super' || ev.type === 'ex') {
        this.spawnParryBurst(ev.x, ev.y, ev.color || '#ffe16b');
      } else if (ev.type === 'projectile') {
        this.rings.push({ x: ev.x, y: ev.y, r: 3, maxR: 16, life: 9, maxLife: 9, color: ev.color || '#ffffff', shape: 'diamond' });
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
    if (this.dramaticKo.timer > 0) {
      this.dramaticKo.timer--;
      if (this.dramaticKo.timer === 0) this.dramaticKo.active = false;
    }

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
    // Dramatic Finish radial manga speedlines radiating from K.O. point behind fighters!
    if (this.dramaticKo.active) {
      const cx = Math.round(this.dramaticKo.x);
      const cy = Math.round(this.dramaticKo.y);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 198, 92, 0.16)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 24; i++) {
        const a = (Math.PI * 2 * i) / 24 + 0.12;
        const inner = i % 2 === 0 ? 34 : 52;
        ctx.beginPath();
        ctx.moveTo(Math.round(cx + Math.cos(a) * inner), Math.round(cy + Math.sin(a) * inner));
        ctx.lineTo(Math.round(cx + Math.cos(a) * 240), Math.round(cy + Math.sin(a) * 240));
        ctx.stroke();
      }
      ctx.restore();
    }

    // Persistent fading floor cracks & scorch marks
    for (const d of this.decals) {
      const a = Math.min(0.68, d.life / d.maxLife);
      ctx.fillStyle = `rgba(8, 6, 12, ${a.toFixed(2)})`;
      ctx.fillRect(Math.round(d.x - d.w / 2), FLOOR_Y + 1, d.w, 3);
      ctx.fillStyle = `rgba(148, 134, 168, ${(a * 0.48).toFixed(2)})`;
      ctx.fillRect(Math.round(d.x - d.w / 2 + 2), FLOOR_Y + 4, d.w - 4, 1);
    }

    // Dash / EX / Super afterimage silhouettes
    for (const g of this.ghosts) {
      drawFighter(ctx, g.snapshot, {
        ghostColor: g.color,
        ghostAlpha: 0.48 * (g.life / g.maxLife),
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

    // Non-glow dust on main buffer
    for (const p of this.particles) {
      if (p.glow) continue;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }

    // Dynamic local illumination halo + floor bounce reflection + 8-point starburst flares
    for (const fl of this.flares) {
      const s = Math.max(4, Math.round(fl.size * (fl.life / fl.maxLife)));
      const cx = Math.round(fl.x);
      const cy = Math.round(fl.y);
      const grad = gctx.createRadialGradient(cx, cy, 1, cx, cy, s + 8);
      grad.addColorStop(0, 'rgba(255, 248, 214, 0.62)');
      grad.addColorStop(0.42, 'rgba(255, 190, 95, 0.24)');
      grad.addColorStop(1, 'rgba(255, 145, 50, 0)');
      gctx.fillStyle = grad;
      gctx.beginPath();
      gctx.arc(cx, cy, s + 8, 0, Math.PI * 2);
      gctx.fill();

      // Dynamic floor light pool directly below impact flare
      gctx.fillStyle = 'rgba(255, 206, 120, 0.22)';
      gctx.fillRect(cx - s, FLOOR_Y, s * 2, 3);

      // Cardinal crisp starburst axes
      gctx.fillStyle = fl.color;
      gctx.fillRect(cx - s, cy - 1, s * 2, 3);
      gctx.fillRect(cx - 1, cy - s, 3, s * 2);
      gctx.fillStyle = '#ffffff';
      gctx.fillRect(cx - Math.floor(s * 0.65), cy, Math.floor(s * 1.3), 1);
      gctx.fillRect(cx, cy - Math.floor(s * 0.65), 1, Math.floor(s * 1.3));

      // Diagonal secondary rays for heavy/parry/KO starbursts
      if (fl.rays >= 8) {
        const ds = Math.round(s * 0.56);
        for (let i = -ds; i <= ds; i++) {
          gctx.fillStyle = Math.abs(i) < ds * 0.45 ? '#ffffff' : fl.color;
          gctx.fillRect(cx + i, cy + i, 1, 1);
          gctx.fillRect(cx + i, cy - i, 1, 1);
        }
      }
    }

    // Tapered diagonal energy slash ribbons
    for (const sl of this.slashes) {
      const cx = Math.round(sl.x);
      const cy = Math.round(sl.y);
      const half = Math.round(sl.len * 0.5);
      for (let i = -half; i <= half; i++) {
        const edgeFade = 1 - Math.abs(i) / Math.max(1, half);
        const thick = edgeFade > 0.5 ? 3 : edgeFade > 0.2 ? 2 : 1;
        const pxX = cx + i * sl.dir;
        const pxY = cy + Math.round(i * sl.slope);
        gctx.fillStyle = sl.color;
        gctx.fillRect(pxX, pxY - Math.floor(thick / 2), 2, thick);
        if (edgeFade > 0.32) {
          gctx.fillStyle = '#ffffff';
          gctx.fillRect(pxX, pxY, 1, 1);
        }
      }
    }

    // Crisp pixel shockwave rings (hex guard, diamond parry, dashed impact, solid core)
    for (const r of this.rings) {
      const cx = Math.round(r.x);
      const cy = Math.round(r.y);
      gctx.fillStyle = r.color;
      if (r.shape === 'diamond') {
        for (let i = -r.r; i <= r.r; i++) {
          const d = r.r - Math.abs(i);
          gctx.fillRect(cx + i, cy - d, 2, 2);
          gctx.fillRect(cx + i, cy + d, 2, 2);
        }
      } else if (r.shape === 'hex') {
        const verts = [];
        for (let v = 0; v < 6; v++) {
          const a = (Math.PI * 2 * v) / 6 - Math.PI / 2;
          verts.push([cx + Math.cos(a) * r.r, cy + Math.sin(a) * r.r]);
        }
        for (let v = 0; v < 6; v++) {
          const [x0, y0] = verts[v];
          const [x1, y1] = verts[(v + 1) % 6];
          const steps = Math.max(4, Math.round(r.r * 0.9));
          for (let k = 0; k <= steps; k++) {
            const t = k / steps;
            gctx.fillRect(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), 2, 2);
          }
        }
      } else {
        const pts = r.shape === 'dashed' ? 28 : 36;
        for (let a = 0; a < pts; a++) {
          if (r.shape === 'dashed' && a % 3 === 2) continue;
          const theta = (Math.PI * 2 * a) / pts;
          gctx.fillRect(Math.round(cx + Math.cos(theta) * r.r), Math.round(cy + Math.sin(theta) * r.r), 2, 2);
        }
      }
    }

    // Velocity-stretched glowing spark streaks
    for (const p of this.particles) {
      if (!p.glow) continue;
      gctx.fillStyle = p.color;
      const px0 = Math.round(p.x);
      const py0 = Math.round(p.y);
      gctx.fillRect(px0, py0, p.size, p.size);
      if (p.streak) {
        gctx.fillRect(Math.round(p.x - p.vx * 0.7), Math.round(p.y - p.vy * 0.7), 1, 1);
        gctx.fillRect(Math.round(p.x - p.vx * 1.3), Math.round(p.y - p.vy * 1.3), 1, 1);
      }
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(this.glowCanvas, 0, 0);
    ctx.restore();
  }
}
