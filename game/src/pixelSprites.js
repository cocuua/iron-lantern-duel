/**
 * Hand-crafted 16x16 pixel portraits for all 6 original fighters and custom projectile sprites.
 * Cached to offscreen canvases for zero per-frame allocation overhead.
 */

const PORTRAIT_GRIDS = {
  kaze: [
    '......oooo......',
    '....ooTTTTto....',
    '..ooTTTTTTTTto..',
    '.oDDDDDDDDDDDDo.',
    'ooTTTTTTTTTTTToo',
    '..ooodssssdooo..',
    '...ooskooskoo...',
    '...oossssssoo...',
    '...oodssssdoo...',
    '..oPPPddddPPPo..',
    '.oPPPLSSSSLPppo.',
    '.oPPLSSSTSSLPPo.',
    'oPPPLSSSTSSLPPPo',
    'oPPDDSSSSSSDDPPo',
    'oPDDDTTTTTTDDDPo',
    'oooooooooooooooo',
  ],
  vespa: [
    '....oooooooo....',
    '...oDDDDDDDDoo..',
    '..oDDPPPPPPDDDo.',
    '..oDPPLLLPPPDDoo',
    '.oDDPddddddPDDDo',
    '.oDoAAAeeAAAoDo.',
    '.oDoAAeeeeAAoDo.',
    '..ooDDssssDDoo..',
    '..oDDDddddDDDo..',
    '.oPPDDDTTDDDPPo.',
    '.oPPLDDDDDDLPPo.',
    'oPPLLDDTTDDLLPPo',
    'oPPDDAAAAAAADPPo',
    'oPDDDDDDDDDDDDPo',
    'oDDDDTTTTTTDDDDo',
    'oooooooooooooooo',
  ],
  bram: [
    '..oo........oo..',
    '.oTTo.oooo.oTTo.',
    '.oTTToSSSSoTTTo.',
    '..oTTSSSSSSTTo..',
    '..oSSSSSSSSSSo..',
    '..oSSddSSddSSo..',
    '..oSSAAooAASSso.',
    '..oSSddSSddSSo..',
    '.oDDSSSSSSSSDDoo',
    'oPPPDDTTTTDDPPPo',
    'oPPLPPSSSSPPLPPo',
    'oPPLPPLTTLPPPLPo',
    'oPPPDDSSSSDDPPPo',
    'oPPDDDAAAAADDPPo',
    'oDDDDTTTTTTDDDDo',
    'oooooooooooooooo',
  ],
  lyra: [
    '.....ooTTTo.....',
    '....oTTPPTTTo...',
    '...oDDDDDDDDoo..',
    '..oDDddddddDDDo.',
    '..oDddssssddDDo.',
    '..oDdsokoskoDDo.',
    '..oDdssssssdDDo.',
    '..oDDdssssdDDDo.',
    '.oPPPddTTddPPPo.',
    '.oPPLSSSSSSLPPo.',
    'oPPPLSSPPSSLPPPo',
    'oPPLLSPTTPPLLPPo',
    'oPPDDSSSSSSDDPPo',
    'oPDDDTTTTTTDDDPo',
    'oDDDDAAAAAAADDDo',
    'oooooooooooooooo',
  ],
  sora: [
    '....oooooooo....',
    '...oPPPLLLPPo...',
    '..oPPLSSSSSLPo..',
    '.oPPLSDDDDDSLPo.',
    '.oPPDDssssDDPPo.',
    '.oPPDskooskDPPo.',
    '.oPPDssssssDPPo.',
    '..oPPDssssDPPo..',
    '..oDDTTTTTTDDo..',
    '.oPPLSSSSSSLPPo.',
    'oPPPLSSATSSLPPPo',
    'oPPLLSAeeASLPPPo',
    'oPPDDSSSSSSDDPPo',
    'oPDDDTTTTTTDDDPo',
    'oDDDDPPPPPPDDDDo',
    'oooooooooooooooo',
  ],
  tetsun: [
    '..oo..oooo..oo..',
    '.oeeooSSSSooeeo.',
    '.oeSSoPPPPoSSeo.',
    '..oSSPPPPPPSSo..',
    '..oPPLPPPPLPPo..',
    '..oPPTTkkTTPPo..',
    '..oPPeePPeePPo..',
    '..oPPDDDDDDPPo..',
    '.oSSoPeTTPeoSSo.',
    'oSSDDPPPPPPDDSSo',
    'oSSDPPLTTLPPDSSo',
    'oSSDDPPTTPPDDSSo',
    'oDDDDTTTTTTDDDDo',
    'oDDPPSSSSSSPPDDo',
    'oDDDDAAAAAAADDDo',
    'oooooooooooooooo',
  ],
};

const portraitCache = new Map();

function buildPortraitCanvas(spec) {
  const grid = PORTRAIT_GRIDS[spec.id] ?? PORTRAIT_GRIDS.kaze;
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d');
  const pal = spec.palette;
  const map = {
    o: pal.outline,
    P: pal.primary,
    L: pal.primaryLight || pal.primary,
    D: pal.primaryDark,
    S: pal.secondary,
    d: pal.secondaryDark || pal.primaryDark,
    T: pal.trim,
    t: pal.trim,
    s: pal.skin,
    k: pal.outline,
    A: pal.accent,
    e: '#ffffff',
  };
  for (let y = 0; y < 16; y++) {
    const row = grid[y];
    for (let x = 0; x < 16; x++) {
      const ch = row[x];
      if (!ch || ch === '.') continue;
      ctx.fillStyle = map[ch] || pal.primary;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

export function getPortraitSprite(spec) {
  if (!portraitCache.has(spec.id)) {
    portraitCache.set(spec.id, buildPortraitCanvas(spec));
  }
  return portraitCache.get(spec.id);
}

export function drawCustomProjectile(ctx, proj, tick) {
  const cx = Math.round(proj.x);
  const cy = Math.round(proj.y);
  const dir = proj.vx >= 0 ? 1 : -1;

  ctx.save();
  ctx.translate(cx, cy);

  if (proj.shape === 'fan') {
    const angle = (tick * 0.42) * dir;
    ctx.rotate(angle);
    ctx.fillStyle = '#091712';
    ctx.fillRect(-8, -8, 16, 16);
    ctx.fillStyle = '#156a46';
    ctx.fillRect(-7, -7, 14, 14);
    ctx.fillStyle = '#5ef29d';
    ctx.fillRect(-6, -6, 12, 5);
    ctx.fillRect(-6, 1, 12, 5);
    ctx.fillStyle = '#eefff5';
    ctx.fillRect(-7, -2, 14, 2);
    ctx.fillRect(-2, -7, 2, 14);
    ctx.fillStyle = '#ffd954';
    ctx.fillRect(-2, -2, 4, 4);
  } else if (proj.shape === 'kunai') {
    ctx.scale(dir, 1);
    ctx.fillStyle = '#0a0f1c';
    ctx.fillRect(-9, -4, 18, 8);
    ctx.fillStyle = '#2d82ff';
    ctx.fillRect(-8, -2, 7, 4);
    ctx.fillStyle = '#66f7ff';
    ctx.fillRect(-2, -3, 9, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, -1, 9, 2);
    ctx.fillStyle = '#99fbff';
    ctx.fillRect(-13, (tick % 4) - 2, 5, 1);
    ctx.fillRect(-16, 1 - (tick % 3), 4, 1);
  } else if (proj.shape === 'arrow') {
    // High-velocity crescent starlight arrow with glowing trail
    ctx.scale(dir, 1);
    ctx.fillStyle = '#120b1f';
    ctx.fillRect(-12, -3, 24, 6);
    ctx.fillStyle = '#8e4ef2';
    ctx.fillRect(-11, -2, 14, 4);
    ctx.fillStyle = proj.color;
    ctx.fillRect(-8, -2, 18, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-6, -1, 17, 2);
    // Crescent arrowhead
    ctx.fillStyle = '#ffb8eb';
    ctx.fillRect(7, -4, 3, 8);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(9, -2, 3, 4);
  } else if (proj.shape === 'wave') {
    ctx.scale(dir, 1);
    ctx.fillStyle = '#160e0a';
    ctx.fillRect(-10, -7, 20, 14);
    ctx.fillStyle = '#b34112';
    ctx.fillRect(-9, -4, 18, 10);
    ctx.fillStyle = '#ff922e';
    ctx.fillRect(-6, -6, 14, 9);
    ctx.fillStyle = '#ffe48a';
    ctx.fillRect(-2, -5, 9, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(2, -4, 4, 2);
  } else {
    ctx.fillStyle = '#0c0d14';
    ctx.fillRect(-6, -6, 12, 12);
    ctx.fillStyle = proj.color;
    ctx.fillRect(-5, -5, 10, 10);
    ctx.fillStyle = proj.core;
    ctx.fillRect(-2, -2, 4, 4);
  }

  ctx.restore();
}
