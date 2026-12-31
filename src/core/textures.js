import * as THREE from 'three';
import { maxAniso } from './engine.js';
import { isMobileInit, state, WORKLOADS } from './state.js';

// =========================================================
// CORE TEXTURE HELPERS
// =========================================================
export function makeTex(canvas, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

export function makeDataTex(canvas, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = maxAniso;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

export function createLabelTex(w, h, bg, fn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
  }
  fn(ctx, w, h);
  return makeTex(c);
}

/**
 * Converts a grayscale height canvas into a tangent-space normal map CanvasTexture
 * (NoColorSpace, seamless wrapping).
 */
export function heightCanvasToNormalTex(heightCanvas, strength = 2.0, repeatX = 1, repeatY = 1) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d');
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d');
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t  = sample(x,     y - 1);
      const tr = sample(x + 1, y - 1);
      const l  = sample(x - 1, y);
      const r  = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b  = sample(x,     y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      dst[idx]     = Math.round(((-dx * invLen) * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round(((-dy * invLen) * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((( dz * invLen) * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);
  return makeDataTex(outCanvas, repeatX, repeatY);
}

// Seeded PRNG for deterministic procedural PBR textures
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// =========================================================
// STAGE 2: PROCEDURAL PBR TEXTURE SETS (DIFFUSE + NORMAL + ROUGHNESS)
// =========================================================
export function createWalnutFloorPBR() {
  const size = isMobileInit ? 256 : 1024;
  const rnd = mulberry32(202604);

  const diffC = document.createElement('canvas'); diffC.width = size; diffC.height = size;
  const hgtC  = document.createElement('canvas'); hgtC.width = size;  hgtC.height = size;
  const rghC  = document.createElement('canvas'); rghC.width = size;  rghC.height = size;

  const dCtx = diffC.getContext('2d');
  const hCtx = hgtC.getContext('2d');
  const rCtx = rghC.getContext('2d');

  dCtx.fillStyle = '#2c1d13'; dCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#c8c8c8'; hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#5a5a5a'; rCtx.fillRect(0, 0, size, size);

  const planks = 12;
  const ph = size / planks;
  const seamPx = Math.max(2, Math.round(size / 512));

  for (let i = 0; i < planks; i++) {
    const base = 36 + Math.floor(rnd() * 18);
    const plankRough = 66 + Math.floor(rnd() * 28); // ~0.26..0.37 satin varnish
    const plankHgt = 198 + Math.floor(rnd() * 24);

    dCtx.fillStyle = `rgb(${base + 24}, ${base + 6}, ${base - 9})`;
    dCtx.fillRect(0, i * ph, size, ph - seamPx);

    hCtx.fillStyle = `rgb(${plankHgt}, ${plankHgt}, ${plankHgt})`;
    hCtx.fillRect(0, i * ph, size, ph - seamPx);

    rCtx.fillStyle = `rgb(${plankRough}, ${plankRough}, ${plankRough})`;
    rCtx.fillRect(0, i * ph, size, ph - seamPx);

    for (let g = 0; g < 28; g++) {
      const y = i * ph + rnd() * (ph - seamPx);
      const ctrl1 = y + (rnd() - 0.5) * (size * 0.012);
      const ctrl2 = y + (rnd() - 0.5) * (size * 0.012);
      const lw = (1 + rnd()) * (size / 1024);

      dCtx.strokeStyle = `rgba(14,7,3,${0.08 + rnd() * 0.14})`;
      dCtx.lineWidth = lw;
      dCtx.beginPath(); dCtx.moveTo(0, y); dCtx.bezierCurveTo(size * 0.31, ctrl1, size * 0.66, ctrl2, size, y); dCtx.stroke();

      hCtx.strokeStyle = `rgba(95,95,95,${0.18 + rnd() * 0.18})`;
      hCtx.lineWidth = lw;
      hCtx.beginPath(); hCtx.moveTo(0, y); hCtx.bezierCurveTo(size * 0.31, ctrl1, size * 0.66, ctrl2, size, y); hCtx.stroke();

      rCtx.strokeStyle = `rgba(145,145,145,${0.14 + rnd() * 0.14})`;
      rCtx.lineWidth = lw;
      rCtx.beginPath(); rCtx.moveTo(0, y); rCtx.bezierCurveTo(size * 0.31, ctrl1, size * 0.66, ctrl2, size, y); rCtx.stroke();
    }

    // Horizontal bevel seam & staggered butt joint
    const jointX = Math.floor((((i * 277) % 800) + 100) * (size / 1024));
    dCtx.fillStyle = '#120a05';
    dCtx.fillRect(0, (i + 1) * ph - seamPx, size, seamPx);
    dCtx.fillRect(jointX, i * ph, seamPx, ph);

    hCtx.fillStyle = '#141414';
    hCtx.fillRect(0, (i + 1) * ph - seamPx, size, seamPx);
    hCtx.fillRect(jointX, i * ph, seamPx, ph);

    rCtx.fillStyle = '#d8d8d8';
    rCtx.fillRect(0, (i + 1) * ph - seamPx, size, seamPx);
    rCtx.fillRect(jointX, i * ph, seamPx, ph);
  }

  return {
    map: makeTex(diffC, 5, 6),
    normalMap: isMobileInit ? null : heightCanvasToNormalTex(hgtC, 1.85, 5, 6),
    roughnessMap: makeDataTex(rghC, 5, 6),
  };
}

export function createCarbonDeskPBR() {
  const size = 256;
  const diffC = document.createElement('canvas'); diffC.width = size; diffC.height = size;
  const hgtC  = document.createElement('canvas'); hgtC.width = size;  hgtC.height = size;
  const rghC  = document.createElement('canvas'); rghC.width = size;  rghC.height = size;

  const dCtx = diffC.getContext('2d');
  const hCtx = hgtC.getContext('2d');
  const rCtx = rghC.getContext('2d');

  dCtx.fillStyle = '#14171f'; dCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#606060'; hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#929292'; rCtx.fillRect(0, 0, size, size);

  const cell = 8;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const diag = ((x / cell) + (y / cell)) % 2 === 0;
      if (diag) {
        dCtx.fillStyle = 'rgba(255,255,255,0.042)';
        dCtx.fillRect(x, y, cell, cell * 0.5);
        hCtx.fillStyle = '#d0d0d0';
        hCtx.fillRect(x + 1, y + 1, cell - 2, cell * 0.5 - 1);
        rCtx.fillStyle = '#5c5c5c';
        rCtx.fillRect(x, y, cell, cell * 0.5);
      } else {
        dCtx.fillStyle = 'rgba(255,255,255,0.025)';
        dCtx.fillRect(x, y, cell * 0.5, cell);
        hCtx.fillStyle = '#a8a8a8';
        hCtx.fillRect(x + 1, y + 1, cell * 0.5 - 1, cell - 2);
        rCtx.fillStyle = '#787878';
        rCtx.fillRect(x, y, cell * 0.5, cell);
      }
    }
  }
  dCtx.fillStyle = 'rgba(56, 189, 248, 0.22)';
  dCtx.fillRect(0, Math.round(size * 0.33), size, 2);

  return {
    map: makeTex(diffC, 4, 4),
    normalMap: isMobileInit ? null : heightCanvasToNormalTex(hgtC, 1.35, 4, 4),
    roughnessMap: makeDataTex(rghC, 4, 4),
  };
}

export function createLeatherPBR() {
  const size = 256;
  const rnd = mulberry32(9901);
  const diffC = document.createElement('canvas'); diffC.width = size; diffC.height = size;
  const hgtC  = document.createElement('canvas'); hgtC.width = size;  hgtC.height = size;
  const rghC  = document.createElement('canvas'); rghC.width = size;  rghC.height = size;

  const dCtx = diffC.getContext('2d');
  const hCtx = hgtC.getContext('2d');
  const rCtx = rghC.getContext('2d');

  dCtx.fillStyle = '#2d1a12'; dCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#7a7a7a'; hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#8c8c8c'; rCtx.fillRect(0, 0, size, size);

  // Fine pebbled grain cells
  for (let i = 0; i < 1900; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const rad = 1.6 + rnd() * 2.8;
    const tone = rnd();
    dCtx.fillStyle = tone > 0.5 ? 'rgba(72,42,28,0.22)' : 'rgba(18,9,5,0.24)';
    dCtx.beginPath(); dCtx.arc(x, y, rad, 0, Math.PI * 2); dCtx.fill();

    const hg = Math.floor(155 + rnd() * 80);
    hCtx.fillStyle = `rgba(${hg},${hg},${hg},0.55)`;
    hCtx.beginPath(); hCtx.arc(x, y, rad * 0.9, 0, Math.PI * 2); hCtx.fill();

    const rg = Math.floor(85 + rnd() * 58);
    rCtx.fillStyle = `rgba(${rg},${rg},${rg},0.48)`;
    rCtx.beginPath(); rCtx.arc(x, y, rad, 0, Math.PI * 2); rCtx.fill();
  }

  // Subtle leather crease veins
  for (let c = 0; c < 18; c++) {
    const x0 = rnd() * size, y0 = rnd() * size;
    const x1 = x0 + (rnd() - 0.5) * 90, y1 = y0 + (rnd() - 0.5) * 90;
    hCtx.strokeStyle = 'rgba(30,30,30,0.45)';
    hCtx.lineWidth = 1.2;
    hCtx.beginPath(); hCtx.moveTo(x0, y0); hCtx.lineTo(x1, y1); hCtx.stroke();
    rCtx.strokeStyle = 'rgba(170,170,170,0.35)';
    rCtx.beginPath(); rCtx.moveTo(x0, y0); rCtx.lineTo(x1, y1); rCtx.stroke();
  }

  return {
    map: makeTex(diffC, 3, 2),
    normalMap: isMobileInit ? null : heightCanvasToNormalTex(hgtC, 1.7, 3, 2),
    roughnessMap: makeDataTex(rghC, 3, 2),
  };
}

export function createAcousticFoamPBR() {
  const size = 256;
  const rnd = mulberry32(44100);
  const diffC = document.createElement('canvas'); diffC.width = size; diffC.height = size;
  const hgtC  = document.createElement('canvas'); hgtC.width = size;  hgtC.height = size;
  const rghC  = document.createElement('canvas'); rghC.width = size;  rghC.height = size;

  const dCtx = diffC.getContext('2d');
  const hCtx = hgtC.getContext('2d');
  const rCtx = rghC.getContext('2d');

  for (let x = 0; x < size; x += 16) {
    const g = dCtx.createLinearGradient(x, 0, x + 16, 0);
    g.addColorStop(0, '#0a0c12');
    g.addColorStop(0.5, '#262b38');
    g.addColorStop(1, '#0a0c12');
    dCtx.fillStyle = g;
    dCtx.fillRect(x, 0, 16, size);

    const hg = hCtx.createLinearGradient(x, 0, x + 16, 0);
    hg.addColorStop(0, '#121212');
    hg.addColorStop(0.5, '#f0f0f0');
    hg.addColorStop(1, '#121212');
    hCtx.fillStyle = hg;
    hCtx.fillRect(x, 0, 16, size);

    const rg = rCtx.createLinearGradient(x, 0, x + 16, 0);
    rg.addColorStop(0, '#f2f2f2');
    rg.addColorStop(0.5, '#d6d6d6');
    rg.addColorStop(1, '#f2f2f2');
    rCtx.fillStyle = rg;
    rCtx.fillRect(x, 0, 16, size);
  }

  // Open-cell acoustic pore micro-noise
  for (let i = 0; i < 1600; i++) {
    const x = rnd() * size, y = rnd() * size;
    hCtx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.22)';
    hCtx.fillRect(x, y, 2, 2);
  }

  return {
    map: makeTex(diffC, 3, 2),
    normalMap: isMobileInit ? null : heightCanvasToNormalTex(hgtC, 2.4, 3, 2),
    roughnessMap: makeDataTex(rghC, 3, 2),
  };
}

export function createWalnutWoodPBR() {
  const size = 256;
  const rnd = mulberry32(7331);
  const diffC = document.createElement('canvas'); diffC.width = size; diffC.height = size;
  const hgtC  = document.createElement('canvas'); hgtC.width = size;  hgtC.height = size;
  const rghC  = document.createElement('canvas'); rghC.width = size;  rghC.height = size;

  const dCtx = diffC.getContext('2d');
  const hCtx = hgtC.getContext('2d');
  const rCtx = rghC.getContext('2d');

  dCtx.fillStyle = '#9b683e'; dCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#b4b4b4'; hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#7e7e7e'; rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 64; i++) {
    const x = rnd() * size;
    const lw = 1 + rnd() * 2.4;
    dCtx.strokeStyle = rnd() > 0.4 ? 'rgba(54,28,12,0.22)' : 'rgba(195,142,92,0.16)';
    dCtx.lineWidth = lw;
    dCtx.beginPath(); dCtx.moveTo(x, 0); dCtx.bezierCurveTo(x + (rnd() - 0.5) * 14, size * 0.33, x + (rnd() - 0.5) * 14, size * 0.66, x, size); dCtx.stroke();

    hCtx.strokeStyle = 'rgba(72,72,72,0.26)';
    hCtx.lineWidth = lw;
    hCtx.beginPath(); hCtx.moveTo(x, 0); hCtx.lineTo(x + (rnd() - 0.5) * 6, size); hCtx.stroke();

    rCtx.strokeStyle = 'rgba(130,130,130,0.25)';
    rCtx.lineWidth = lw;
    rCtx.beginPath(); rCtx.moveTo(x, 0); rCtx.lineTo(x, size); rCtx.stroke();
  }

  return {
    map: makeTex(diffC, 1, 2),
    normalMap: isMobileInit ? null : heightCanvasToNormalTex(hgtC, 1.2, 1, 2),
    roughnessMap: makeDataTex(rghC, 1, 2),
  };
}

export function createWallPlasterPBR() {
  const size = 256;
  const rnd = mulberry32(5150);
  const hgtC = document.createElement('canvas'); hgtC.width = size; hgtC.height = size;
  const rghC = document.createElement('canvas'); rghC.width = size; rghC.height = size;
  const hCtx = hgtC.getContext('2d');
  const rCtx = rghC.getContext('2d');

  hCtx.fillStyle = '#808080'; hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4'; rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2400; i++) {
    const x = rnd() * size, y = rnd() * size;
    const v = Math.floor(105 + rnd() * 46);
    hCtx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    hCtx.fillRect(x, y, 2 + rnd() * 3, 2 + rnd() * 3);
    const rv = Math.floor(195 + rnd() * 40);
    rCtx.fillStyle = `rgba(${rv},${rv},${rv},0.35)`;
    rCtx.fillRect(x, y, 3, 3);
  }
  return {
    normalMap: isMobileInit ? null : heightCanvasToNormalTex(hgtC, 0.65, 6, 3),
    roughnessMap: makeDataTex(rghC, 6, 3),
  };
}

export function createCeilingTilePBR() {
  const size = 256;
  const rnd = mulberry32(6201);
  const hgtC = document.createElement('canvas'); hgtC.width = size; hgtC.height = size;
  const rghC = document.createElement('canvas'); rghC.width = size; rghC.height = size;
  const hCtx = hgtC.getContext('2d');
  const rCtx = rghC.getContext('2d');

  hCtx.fillStyle = '#808080'; hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e4e4e4'; rCtx.fillRect(0, 0, size, size);

  // Fine mineral-fiber acoustic ceiling stipple
  for (let i = 0; i < 2800; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const v = Math.floor(96 + rnd() * 68);
    hCtx.fillStyle = `rgba(${v},${v},${v},0.42)`;
    hCtx.fillRect(x, y, 2, 2);
    const rv = Math.floor(210 + rnd() * 38);
    rCtx.fillStyle = `rgba(${rv},${rv},${rv},0.4)`;
    rCtx.fillRect(x, y, 2 + rnd() * 2, 2 + rnd() * 2);
  }
  // Subtle micro-fissures
  for (let f = 0; f < 42; f++) {
    const x = rnd() * size;
    const y = rnd() * size;
    hCtx.fillStyle = 'rgba(28,28,28,0.42)';
    hCtx.fillRect(x, y, 3 + rnd() * 7, 1.5);
  }
  return {
    normalMap: isMobileInit ? null : heightCanvasToNormalTex(hgtC, 0.55, 8, 10),
    roughnessMap: makeDataTex(rghC, 8, 10),
  };
}

export function createAcousticRugPBR() {
  const size = isMobileInit ? 256 : 512;
  const rnd = mulberry32(31415);
  const diffC = document.createElement('canvas'); diffC.width = size; diffC.height = size;
  const hgtC  = document.createElement('canvas'); hgtC.width = size;  hgtC.height = size;
  const rghC  = document.createElement('canvas'); rghC.width = size;  rghC.height = size;

  const dCtx = diffC.getContext('2d');
  const hCtx = hgtC.getContext('2d');
  const rCtx = rghC.getContext('2d');

  // Deep charcoal-slate woven short-pile acoustic rug base
  dCtx.fillStyle = '#1b1f27'; dCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080'; hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e6e6e6'; rCtx.fillRect(0, 0, size, size);

  const step = Math.max(2, Math.round(size / 128));
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const warp = ((x / step) + (y / step)) % 2 === 0;
      const jitter = (rnd() - 0.5) * 14;
      const lum = Math.max(14, Math.min(54, (warp ? 31 : 25) + jitter));
      dCtx.fillStyle = `rgb(${lum}, ${lum + 3}, ${lum + 8})`;
      dCtx.fillRect(x, y, step, step);

      const hv = warp ? 168 + Math.round(jitter) : 108 + Math.round(jitter);
      hCtx.fillStyle = `rgb(${hv}, ${hv}, ${hv})`;
      hCtx.fillRect(x, y, step, step);

      const rv = Math.max(222, Math.min(250, (warp ? 232 : 242) + Math.round(jitter * 0.5)));
      rCtx.fillStyle = `rgb(${rv}, ${rv}, ${rv})`;
      rCtx.fillRect(x, y, step, step);
    }
  }

  // Tailored perimeter border frame (single rug repeat = 1, 1)
  const bOuter = Math.round(size * 0.032);
  const bInner = Math.round(size * 0.052);
  dCtx.strokeStyle = '#0f1218';
  dCtx.lineWidth = Math.round(size * 0.024);
  dCtx.strokeRect(bOuter * 0.5, bOuter * 0.5, size - bOuter, size - bOuter);

  dCtx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  dCtx.lineWidth = Math.max(1, Math.round(size * 0.004));
  dCtx.strokeRect(bInner, bInner, size - bInner * 2, size - bInner * 2);

  hCtx.strokeStyle = '#505050';
  hCtx.lineWidth = Math.round(size * 0.018);
  hCtx.strokeRect(bOuter * 0.5, bOuter * 0.5, size - bOuter, size - bOuter);

  return {
    map: makeTex(diffC, 1, 1),
    normalMap: isMobileInit ? null : heightCanvasToNormalTex(hgtC, 1.1, 1, 1),
    roughnessMap: makeDataTex(rghC, 1, 1),
  };
}

export function createBlackGranitePBR() {
  const size = 256;
  const rnd = mulberry32(8888);
  const diffC = document.createElement('canvas'); diffC.width = size; diffC.height = size;
  const rghC  = document.createElement('canvas'); rghC.width = size;  rghC.height = size;
  const dCtx = diffC.getContext('2d');
  const rCtx = rghC.getContext('2d');

  dCtx.fillStyle = '#0d0f14'; dCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#262626'; rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1800; i++) {
    const x = rnd() * size, y = rnd() * size;
    const s = 1 + rnd() * 2.2;
    const p = rnd();
    if (p < 0.14) {
      // Subtle crystalline quartz/mica sparkle
      dCtx.fillStyle = 'rgba(185, 198, 220, 0.28)';
      rCtx.fillStyle = 'rgba(18, 18, 18, 0.7)';
    } else if (p < 0.35) {
      dCtx.fillStyle = 'rgba(52, 58, 70, 0.32)';
      rCtx.fillStyle = 'rgba(48, 48, 48, 0.5)';
    } else {
      dCtx.fillStyle = 'rgba(6, 7, 10, 0.45)';
      rCtx.fillStyle = 'rgba(32, 32, 32, 0.5)';
    }
    dCtx.fillRect(x, y, s, s);
    rCtx.fillRect(x, y, s, s);
  }
  return {
    map: makeTex(diffC, 2, 2),
    roughnessMap: makeDataTex(rghC, 2, 2),
  };
}

// Stage 2: Contact Ambient Occlusion (AO) Soft Grounding Shadow Decal
export function createContactAOTex() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  // Layered soft rounded-box penumbra for realistic contact shadow under furniture & speakers
  const layers = [
    { pad: 14, r: 34, alpha: 0.10 },
    { pad: 24, r: 28, alpha: 0.16 },
    { pad: 34, r: 22, alpha: 0.24 },
    { pad: 44, r: 16, alpha: 0.36 },
    { pad: 52, r: 12, alpha: 0.48 },
  ];
  layers.forEach(({ pad, r, alpha }) => {
    const x = pad, y = pad, w = size - pad * 2, h = size - pad * 2;
    ctx.fillStyle = `rgba(2, 3, 6, ${alpha})`;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  return tex;
}

export const aoRectTex = createContactAOTex();
export const contactAoTex = aoRectTex;

export function createRoundContactAOTex() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.05, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0.0, 'rgba(2, 3, 6, 0.52)');
  grad.addColorStop(0.38, 'rgba(2, 3, 6, 0.36)');
  grad.addColorStop(0.72, 'rgba(2, 3, 6, 0.14)');
  grad.addColorStop(1.0, 'rgba(2, 3, 6, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  return tex;
}

export const aoRoundTex = createRoundContactAOTex();

// =========================================================
// EQUIPMENT & HARDWARE ULTRA-HD TEXTURES (PRESERVED FROM v2.9 + STAGE 3 ADDITIONS)
// =========================================================
export function createNordPanelTex() {
  return createLabelTex(512, 128, '#b91c1c', (ctx) => {
    ctx.fillStyle = '#0f172a'; ctx.fillRect(18, 18, 476, 48);
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 18px Inter, sans-serif';
    ctx.fillText('nord stage 4', 28, 46);
    ctx.fillStyle = '#22c55e';
    for (let i = 0; i < 9; i++) ctx.fillRect(180 + i * 12, 26, 6, 30);
    ctx.fillStyle = '#38bdf8'; ctx.fillRect(320, 24, 65, 34);
  });
}

export function createMpcPanelTex() {
  return createLabelTex(512, 320, '#11131a', (ctx) => {
    ctx.fillStyle = '#0f172a'; ctx.fillRect(280, 26, 206, 140);
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3; ctx.strokeRect(280, 26, 206, 140);
    ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 16px monospace'; ctx.fillText('AKAI MPC LIVE III', 294, 54);
    ctx.fillStyle = '#a855f7'; ctx.fillRect(294, 72, 176, 18);
    ctx.fillStyle = '#10b981'; ctx.fillRect(294, 102, 140, 18);
    ctx.fillStyle = '#f43f5e'; ctx.fillRect(294, 132, 160, 18);
  });
}

export function createSslPanelTex() {
  return createLabelTex(512, 320, '#1c202a', (ctx) => {
    const chs = ['KICK', 'SNARE', 'HAT', '808', 'KEYS', 'VOX', 'FX', 'MST'];
    for (let i = 0; i < 8; i++) {
      const x = 18 + i * 60;
      ctx.fillStyle = '#0b1120'; ctx.fillRect(x, 22, 50, 32);
      ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 11px monospace'; ctx.fillText(chs[i], x + 6, 42);
      ctx.fillStyle = '#05070c'; ctx.fillRect(x + 22, 80, 6, 200);
    }
  });
}

export function traceDragonPath(ctx, scale) {
  ctx.save();
  ctx.scale(scale / 256, scale / 256);
  ctx.beginPath();
  ctx.moveTo(118, 42); ctx.lineTo(154, 48); ctx.lineTo(176, 68); ctx.lineTo(164, 78);
  ctx.lineTo(186, 86); ctx.lineTo(172, 102); ctx.lineTo(148, 96); ctx.lineTo(132, 118);
  ctx.lineTo(158, 128); ctx.lineTo(176, 152); ctx.lineTo(146, 158); ctx.lineTo(126, 144);
  ctx.lineTo(142, 174); ctx.lineTo(172, 186); ctx.lineTo(168, 212); ctx.lineTo(140, 224);
  ctx.lineTo(112, 210); ctx.lineTo(128, 198); ctx.lineTo(108, 186); ctx.lineTo(86, 196);
  ctx.lineTo(74, 176); ctx.lineTo(94, 162); ctx.lineTo(66, 150); ctx.lineTo(52, 124);
  ctx.lineTo(78, 120); ctx.lineTo(58, 98); ctx.lineTo(86, 94); ctx.lineTo(74, 72);
  ctx.lineTo(104, 76); ctx.lineTo(98, 52); ctx.closePath();
  ctx.restore();
}

export function createDragonShroudTex() {
  return createLabelTex(512, 1024, '#0b0c12', (ctx) => {
    const sheen = ctx.createLinearGradient(0, 0, 512, 1024);
    sheen.addColorStop(0, 'rgba(255,255,255,0.12)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.02)');
    sheen.addColorStop(1, 'rgba(245,185,66,0.12)');
    ctx.fillStyle = sheen; ctx.fillRect(0, 0, 512, 1024);
    ctx.strokeStyle = 'rgba(235, 185, 72, 0.72)'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(256, 150); ctx.lineTo(465, 780); ctx.lineTo(47, 780); ctx.closePath(); ctx.stroke();
    ctx.save(); ctx.translate(58, 290);
    traceDragonPath(ctx, 396);
    const dg = ctx.createLinearGradient(0, 0, 396, 396);
    dg.addColorStop(0, '#fff5c2'); dg.addColorStop(0.5, '#f5b942'); dg.addColorStop(1, '#c48118');
    ctx.fillStyle = dg; ctx.shadowColor = 'rgba(255, 200, 70, 0.85)'; ctx.shadowBlur = 18;
    ctx.fill(); ctx.restore();
  });
}

export const godlikeTopTex = createLabelTex(1024, 256, '#262832', (ctx, w, h) => {
  ctx.fillStyle = '#323642';
  for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 2);
  ctx.fillStyle = '#cbd5e1'; ctx.font = '800 88px Inter, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('GODLIKE', w / 2, h / 2);
});

export const megDashTex = createLabelTex(512, 1024, '#0c0e14', (ctx, w) => {
  ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 8; ctx.strokeRect(18, 18, w - 36, 988);
  ctx.fillStyle = '#f5c251'; ctx.font = '800 104px Inter, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('MEG', w / 2, 430);
  ctx.fillStyle = '#e2e8f0'; ctx.font = '700 28px Inter, sans-serif';
  ctx.fillText('X870E GODLIKE', w / 2, 496);
  ctx.fillStyle = '#38bdf8'; ctx.font = '700 32px monospace';
  ctx.fillText('42°C  |  5.6GHz', w / 2, 580);
});

export const m2BarTex = createLabelTex(1024, 256, '#14161e', (ctx, w, h) => {
  ctx.fillStyle = '#f5be4a'; ctx.font = '800 72px Inter, sans-serif'; ctx.textBaseline = 'middle';
  ctx.fillText('MEG', 90, h / 2);
  ctx.fillStyle = '#e2e8f0'; ctx.font = '700 40px Inter, sans-serif';
  ctx.fillText('MSI ENTHUSIAST GAMING', 285, h / 2);
});

export const godlikeTriTex = createLabelTex(512, 512, '#1d1f28', (ctx) => {
  ctx.strokeStyle = '#f5b942'; ctx.lineWidth = 16;
  ctx.beginPath(); ctx.moveTo(256, 36); ctx.lineTo(476, 472); ctx.lineTo(36, 472); ctx.closePath(); ctx.stroke();
  ctx.fillStyle = '#090a0f'; ctx.fillRect(70, 310, 372, 98);
  ctx.fillStyle = '#ffdf88'; ctx.font = '800 66px Inter, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('GODLIKE', 256, 360);
});

export const cpuIhsTex = createLabelTex(512, 512, '#cfc8be', (ctx) => {
  const g = ctx.createLinearGradient(0, 0, 512, 512);
  g.addColorStop(0, '#dad4cb'); g.addColorStop(0.5, '#c2bbb0'); g.addColorStop(1, '#a9a297');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = '#222024'; ctx.font = '800 74px Inter, sans-serif'; ctx.fillText('AMD', 92, 165);
  ctx.font = '800 62px Inter, sans-serif'; ctx.fillText('RYZEN', 92, 232);
  ctx.font = '700 28px Inter, sans-serif'; ctx.fillText('9 9950X3D2', 92, 282);
  ctx.font = '700 22px Inter, sans-serif'; ctx.fillText('DUAL 3D V-CACHE', 92, 318);
});

export const cpuPcbTex = createLabelTex(512, 512, '#0d516e', (ctx) => {
  ctx.strokeStyle = '#1c7ca3'; ctx.lineWidth = 8; ctx.strokeRect(8, 8, 496, 496);
  ctx.fillStyle = '#e6c24a';
  ctx.beginPath(); ctx.moveTo(16, 16); ctx.lineTo(78, 16); ctx.lineTo(16, 78); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = '#d4af37';
    ctx.fillRect(100 + i * 54, 44, 24, 14);
    ctx.fillRect(100 + i * 54, 454, 24, 14);
  }
});

export const ramSideTex = createLabelTex(1024, 256, '#101218', (ctx, w, h) => {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#232630'); g.addColorStop(0.5, '#12141b'); g.addColorStop(1, '#1e222b');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(20, 74); ctx.bezierCurveTo(380, 62, 560, 128, 960, 18); ctx.stroke();
  ctx.font = 'italic 800 46px Inter, sans-serif'; ctx.fillStyle = '#f8fafc'; ctx.fillText('TRIDENT', 600, 152);
  ctx.fillStyle = '#ef4444'; ctx.fillText('Z', 822, 152);
  ctx.fillStyle = '#f8fafc'; ctx.fillText('5', 858, 152);
  ctx.font = 'italic 700 30px Inter, sans-serif'; ctx.fillText('NEO RGB', 735, 192);
});

export const samsungSsdTex = createLabelTex(1024, 320, '#13151c', (ctx, w, h) => {
  for (let i = 0; i < 4; i++) {
    const y = 38 + i * 64;
    ctx.fillStyle = '#252934'; ctx.fillRect(0, y, w, 44);
  }
  ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 8; ctx.strokeRect(8, 12, w - 16, h - 24);
  ctx.fillStyle = '#181a22'; ctx.fillRect(14, 18, 340, 78);
  ctx.fillStyle = '#f8fafc'; ctx.font = '800 46px Inter, sans-serif'; ctx.fillText('SAMSUNG', 34, 72);
  ctx.fillStyle = '#181a22'; ctx.fillRect(w - 380, h - 84, 366, 68);
  ctx.fillStyle = '#e2e8f0'; ctx.font = '700 30px Inter, sans-serif'; ctx.fillText('9100 PRO 8TB', w - 355, h - 40);
  ctx.fillStyle = '#ef4444'; ctx.fillRect(w - 68, h - 68, 36, 36);
});

export const crucialSsdTex = createLabelTex(1024, 320, '#14161e', (ctx, w) => {
  for (let i = 0; i < 4; i++) { ctx.fillStyle = '#202430'; ctx.fillRect(0, 32 + i * 68, w, 46); }
  ctx.fillStyle = '#f8fafc'; ctx.font = '600 34px Inter, sans-serif'; ctx.fillText('micron.', 120, 130);
  ctx.font = '800 72px Inter, sans-serif'; ctx.fillText('crucial.', 116, 200);
  ctx.font = '800 58px Inter, sans-serif'; ctx.fillText('T710', 700, 178);
  ctx.fillStyle = '#cbd5e1'; ctx.font = '700 26px Inter, sans-serif'; ctx.fillText('4TB · Gen5', 694, 224);
});

export const gpuBackplateTex = createLabelTex(1024, 420, '#1e222b', (ctx, w, h) => {
  ctx.fillStyle = '#161922';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w * 0.30, 0); ctx.lineTo(w * 0.78, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(220,235,255,0.08)'; ctx.lineWidth = 2;
  for (let i = -400; i < w + 400; i += 10) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + h, h); ctx.stroke();
  }
  ctx.strokeStyle = '#090b10'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(w * 0.30, 0); ctx.lineTo(w * 0.78, h); ctx.stroke();
  ctx.fillStyle = '#f1f5f9'; ctx.font = '800 46px Inter, sans-serif';
  ctx.fillText('GEFORCE RTX', 64, h - 54);
  ctx.save(); ctx.translate(w - 280, 70);
  traceDragonPath(ctx, 220);
  const dg = ctx.createLinearGradient(0, 0, 220, 220);
  dg.addColorStop(0, '#67e8f9'); dg.addColorStop(0.4, '#fde047'); dg.addColorStop(0.75, '#f9a8d4'); dg.addColorStop(1, '#a78bfa');
  ctx.fillStyle = dg; ctx.fill(); ctx.restore();
});

export const proSpunHubTex = createLabelTex(512, 512, '#1b1d22', (ctx) => {
  const cx = 256, cy = 256;
  for (let i = 0; i < 120; i++) {
    const a0 = (i / 120) * Math.PI * 2, a1 = ((i + 1.2) / 120) * Math.PI * 2;
    const lobe = Math.pow(Math.abs(Math.cos(a0 - Math.PI * 0.25)), 3.0);
    const lum = Math.floor(24 + lobe * 82);
    ctx.fillStyle = `rgb(${lum}, ${lum + 2}, ${lum + 5})`;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, 256, a0, a1); ctx.closePath(); ctx.fill();
  }
  for (let r = 8; r < 252; r += 4) {
    ctx.strokeStyle = r % 8 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(220,226,236,0.28)'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(cx, cy, 248, 0, Math.PI * 2); ctx.stroke();
});

export const proNvidiaBrandTex = createLabelTex(1024, 256, null, (ctx) => {
  ctx.save(); ctx.translate(90, 56);
  ctx.fillStyle = '#dcc598'; ctx.fillRect(0, 0, 156, 134);
  ctx.strokeStyle = '#0d0e11'; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.moveTo(18, 70); ctx.bezierCurveTo(45, 22, 115, 22, 140, 70);
  ctx.bezierCurveTo(115, 116, 45, 116, 22, 80); ctx.stroke();
  ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(82, 68, 24, 0, Math.PI * 1.65); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#e5d4b0'; ctx.font = '800 124px Inter, sans-serif'; ctx.textBaseline = 'middle';
  ctx.fillText('NVIDIA', 280, 128);
});

export const proStereoSyncTex = createLabelTex(512, 128, '#1d1f25', (ctx) => {
  ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 4; ctx.strokeRect(4, 4, 504, 120);
  ctx.fillStyle = '#94a3b8'; ctx.font = '700 24px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('STEREO', 155, 84); ctx.fillText('SYNC', 355, 84);
});

export const proBackplateTex = createLabelTex(1024, 425, '#111216', (ctx, w, h) => {
  ctx.strokeStyle = 'rgba(213, 190, 145, 0.22)'; ctx.lineWidth = 4; ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.beginPath(); ctx.moveTo(w * 0.34, 14); ctx.lineTo(w * 0.56, h - 14); ctx.stroke();
  ctx.fillStyle = '#d5be91'; ctx.font = '700 34px Inter, sans-serif'; ctx.fillText('NVIDIA RTX PRO 6000', 56, 195);
  ctx.fillStyle = '#a8946e'; ctx.font = '600 16px Inter, sans-serif'; ctx.fillText('BLACKWELL MAX-Q WORKSTATION EDITION · 96GB ECC', 58, 228);
  ctx.fillStyle = '#1a1c22'; ctx.fillRect(56, h - 76, 260, 44);
  ctx.fillStyle = '#94a3b8'; ctx.font = '600 11px Inter, sans-serif'; ctx.fillText('CE  FC  UL  VCCI  UKCA  RoHS', 68, h - 56);
  ctx.fillStyle = '#64748b'; ctx.font = '500 10px Inter, sans-serif'; ctx.fillText('P/N: 900-5G144-2250-000', 68, h - 40);
});

export const goldFingersTex = createLabelTex(512, 64, '#141715', (ctx) => {
  for (let x = 6; x < 504; x += 8) {
    if (x > 64 && x < 84) continue;
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, '#b58d3b'); g.addColorStop(0.5, '#f5d47a'); g.addColorStop(1, '#8c6a24');
    ctx.fillStyle = g; ctx.fillRect(x, 6, 5, 52);
  }
});

export const psuHoloSideTex = createLabelTex(1024, 512, '#0a0c12', (ctx, w, h) => {
  const holo = ctx.createLinearGradient(0, 80, 760, 480);
  holo.addColorStop(0, '#22d3ee'); holo.addColorStop(0.3, '#60a5fa');
  holo.addColorStop(0.55, '#e2e8f0'); holo.addColorStop(0.8, '#c084fc'); holo.addColorStop(1, '#fde68a');
  ctx.strokeStyle = holo; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.arc(270, 380, 220, Math.PI * 1.05, Math.PI * 1.72); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(70, 480); ctx.lineTo(270, 240); ctx.lineTo(340, 240); ctx.lineTo(210, 410); ctx.lineTo(310, 410); ctx.lineTo(470, 210); ctx.stroke();
  ctx.fillStyle = holo; ctx.fillRect(0, 12, 18, 470);
  ctx.font = 'italic 900 58px Inter, sans-serif'; ctx.textAlign = 'right';
  ctx.fillStyle = '#f8fafc'; ctx.fillText('msi', w - 42, 84);
  ctx.fillStyle = holo; ctx.fillText('MPG Ai1600TS', w - 42, 445);
});

export const wdGoldTex = createLabelTex(512, 720, '#b08b14', (ctx, w) => {
  const g = ctx.createLinearGradient(0, 0, 0, 560);
  g.addColorStop(0, '#c79f18'); g.addColorStop(1, '#9c780d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, 580);
  ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 580, w, 140);
  ctx.fillStyle = '#ffffff'; ctx.font = '700 84px Inter, sans-serif'; ctx.fillText('WD Gold', 48, 178);
  ctx.font = '500 32px Inter, sans-serif'; ctx.fillText('Enterprise SATA HDD', 48, 232);
  ctx.fillRect(48, 268, 62, 12);
  ctx.font = '700 32px Inter, sans-serif'; ctx.fillText('10TB · RAID 6', 48, 336);
  ctx.fillStyle = '#18181f'; ctx.font = '700 38px Inter, sans-serif'; ctx.textAlign = 'right';
  ctx.fillText('Western Digital.', w - 42, 668);
});

export const wdBlackTex = createLabelTex(512, 320, '#141418', (ctx, w, h) => {
  for (let x = 14; x < w - 14; x += 46) {
    ctx.fillStyle = '#20222a'; ctx.fillRect(x, 20, 30, h - 40);
  }
  ctx.fillStyle = '#f8fafc'; ctx.font = '800 44px Inter, sans-serif';
  ctx.fillText('WD_BLACK', 64, 152);
  ctx.font = '600 22px Inter, sans-serif'; ctx.fillText('D10 GAME DRIVE · 5TB', 64, 212);
});

// Stage 3 Equipment Faceplates (Furman IT-Reference 20i, UPS #2 5SC1500, Dry Cabinet Hygrometer)
export const furmanFaceTex = createLabelTex(1024, 256, '#14161d', (ctx, w, h) => {
  ctx.fillStyle = '#222633';
  ctx.fillRect(0, 0, w, 24);
  ctx.fillRect(0, h - 24, w, 24);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '800 44px Inter, sans-serif';
  ctx.fillText('FURMAN', 48, 96);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 24px Inter, sans-serif';
  ctx.fillText('IT-REFERENCE 20i  ·  SYMMETRICAL POWER', 48, 138);
  // Dual digital voltage / amperage meters
  ctx.fillStyle = '#05080f';
  ctx.fillRect(580, 56, 170, 126);
  ctx.fillRect(775, 56, 170, 126);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.strokeRect(580, 56, 170, 126);
  ctx.strokeRect(775, 56, 170, 126);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 52px monospace';
  ctx.fillText('110.2', 592, 132);
  ctx.fillStyle = '#34d399';
  ctx.fillText('04.8A', 787, 132);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 18px monospace';
  ctx.fillText('AC VOLTS', 618, 168);
  ctx.fillText('LOAD AMPS', 808, 168);
  // Status LEDs
  ['#22c55e', '#22c55e', '#38bdf8', '#f59e0b'].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(64 + i * 36, 190, 9, 0, Math.PI * 2); ctx.fill();
  });
});

export const eaton5scFaceTex = createLabelTex(256, 512, '#13151b', (ctx, w, h) => {
  // Subtle ribbed lower grill
  for (let y = 260; y < h - 36; y += 14) {
    ctx.fillStyle = '#090b0f';
    ctx.fillRect(28, y, w - 56, 7);
  }
  // Eaton / Phoenixtec circular backlit LCD
  ctx.fillStyle = '#0b192c';
  ctx.beginPath(); ctx.arc(w / 2, 135, 56, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(w / 2, 135, 56, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#7dd3fc';
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('110V', w / 2, 130);
  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('100% ON', w / 2, 158);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '800 20px Inter, sans-serif';
  ctx.fillText('5SC1500', w / 2, 224);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 12px Inter, sans-serif';
  ctx.fillText('110V/15A · NAS & OLED', w / 2, 244);
  ctx.textAlign = 'left';
});

export const dryCabLcdTex = createLabelTex(256, 128, '#070b12', (ctx, w, h) => {
  ctx.strokeStyle = '#334155'; ctx.lineWidth = 4; ctx.strokeRect(4, 4, w - 8, h - 8);
  ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 42px monospace'; ctx.fillText('42% RH', 16, 62);
  ctx.fillStyle = '#f59e0b'; ctx.font = 'bold 26px monospace'; ctx.fillText('23.5°C', 16, 104);
  ctx.fillStyle = '#22c55e'; ctx.font = 'bold 14px Inter, sans-serif'; ctx.fillText('DRY', 186, 102);
});

// Dynamic UPS #1 (2000VA Online Pure Sine) LCD Canvas
const ups1Canvas = document.createElement('canvas');
ups1Canvas.width = 256;
ups1Canvas.height = 128;
const ups1Ctx = ups1Canvas.getContext('2d');
export const ups1LcdTexture = makeTex(ups1Canvas);
ups1LcdTexture.generateMipmaps = false;

export function updateUps1Lcd() {
  const w = WORKLOADS[state.workload];
  const loadPct = Math.min(99, Math.round((w.watt / 1800) * 100));
  ups1Ctx.fillStyle = '#061224';
  ups1Ctx.fillRect(0, 0, 256, 128);
  ups1Ctx.strokeStyle = state.workload === 'ai' ? '#f59e0b' : '#22d3ee';
  ups1Ctx.lineWidth = 4;
  ups1Ctx.strokeRect(4, 4, 248, 120);
  ups1Ctx.fillStyle = '#94a3b8';
  ups1Ctx.font = 'bold 14px monospace';
  ups1Ctx.fillText('ONLINE 2000VA · 20A', 14, 24);
  ups1Ctx.fillStyle = state.workload === 'ai' ? '#fbbf24' : '#38bdf8';
  ups1Ctx.font = 'bold 34px monospace';
  ups1Ctx.fillText(`${w.watt}W`, 14, 68);
  ups1Ctx.fillStyle = '#34d399';
  ups1Ctx.font = 'bold 24px monospace';
  ups1Ctx.fillText(`${loadPct}%`, 156, 68);
  ups1Ctx.fillStyle = '#1e293b';
  ups1Ctx.fillRect(14, 86, 228, 18);
  ups1Ctx.fillStyle = loadPct > 70 ? '#f43f5e' : loadPct > 45 ? '#f59e0b' : '#22c55e';
  ups1Ctx.fillRect(14, 86, Math.round(2.28 * loadPct), 18);
  ups1LcdTexture.needsUpdate = true;
}

// =========================================================
// LG ULTRAGEAR 45GX950A-B LIVE OLED + STAGE 2 SCREEN SPILL COLOR
// =========================================================
export function drawUGLogo(ctx, cx, cy, scale, mode) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(-62, -48); ctx.lineTo(-42, -32); ctx.lineTo(-18, 42); ctx.lineTo(-6, 52); ctx.lineTo(-22, 4); ctx.lineTo(-34, -44); ctx.closePath();
  ctx.fillStyle = mode === 'rear' ? '#14131a' : '#e9d5ff';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(64, -50); ctx.lineTo(14, -18); ctx.lineTo(2, 48); ctx.lineTo(16, 40); ctx.lineTo(44, 6);
  ctx.lineTo(46, -12); ctx.lineTo(26, 2); ctx.lineTo(24, 18); ctx.lineTo(35, 8); ctx.lineTo(33, 24);
  ctx.lineTo(13, 36); ctx.lineTo(20, -10); ctx.closePath();
  ctx.fillStyle = mode === 'rear' ? '#a855f7' : '#d8b4fe';
  ctx.fill(); ctx.restore();
}

export const lgRearLogoTex = createLabelTex(512, 512, null, (ctx) => drawUGLogo(ctx, 256, 256, 3.0, 'rear'));
export const lgStandBackTex = createLabelTex(512, 1024, '#2d2b36', (ctx, w) => {
  ctx.save(); ctx.translate(w / 2, 380); ctx.rotate(Math.PI / 2);
  ctx.font = '700 72px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.09)'; ctx.fillText('UltraGear', 2, 2);
  ctx.fillStyle = '#1b1922'; ctx.fillText('UltraGear', 0, 0);
  ctx.restore();
});

const screenCanvas = document.createElement('canvas');
screenCanvas.width = isMobileInit ? 512 : 1024;
screenCanvas.height = isMobileInit ? 216 : 432;
const screenCtx = screenCanvas.getContext('2d');
if (isMobileInit) screenCtx.scale(0.5, 0.5);

export const screenTexture = makeTex(screenCanvas);
// Non-negotiable performance guard: keep mipmaps disabled on live OLED texture
screenTexture.generateMipmaps = false;
screenTexture.minFilter = THREE.LinearFilter;
screenTexture.magFilter = THREE.LinearFilter;

// Shared-canvas texture using glTF UV convention (flipY = false) for custom monitor .glb
export const screenTextureGltf = new THREE.CanvasTexture(screenCanvas);
screenTextureGltf.colorSpace = THREE.SRGBColorSpace;
screenTextureGltf.anisotropy = maxAniso;
screenTextureGltf.flipY = false;
screenTextureGltf.generateMipmaps = false;
screenTextureGltf.minFilter = THREE.LinearFilter;
screenTextureGltf.magFilter = THREE.LinearFilter;

export const screenSpillState = {
  color: new THREE.Color(0x5b8ef5),
  intensity: 1.5,
};

export function updateLGScreen(t) {
  const ctx = screenCtx, W = 1024, H = 432;
  ctx.fillStyle = '#060912'; ctx.fillRect(0, 0, W, H);

  if (state.screenMode === 'daw') {
    ctx.fillStyle = '#111827'; ctx.fillRect(0, 0, W, 38);
    ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 16px Inter, sans-serif';
    ctx.fillText('FL STUDIO / MASTERING DAW — LG 45GX950A-B 5K2K 165Hz OLED', 18, 25);
    ctx.fillStyle = '#34d399';
    ctx.fillText('91.0 BPM  |  48kHz 32-bit  |  9950X3D2 14%  |  256GB RAM', 560, 25);
    const colors = ['#a855f7', '#06b6d4', '#f43f5e', '#10b981', '#f59e0b', '#3b82f6'];
    const names = ['KICK + 808', 'SNARE BUS', 'HI-HATS', 'NORD RHODES', 'C-800G VOX', 'MASTER BUS'];
    for (let r = 0; r < 6; r++) {
      const y = 50 + r * 42;
      ctx.fillStyle = '#0f172a'; ctx.fillRect(10, y, 130, 34);
      ctx.fillStyle = colors[r]; ctx.fillRect(10, y, 6, 34);
      ctx.fillStyle = '#cbd5e1'; ctx.font = '12px sans-serif'; ctx.fillText(names[r], 24, y + 21);
      for (let b = 0; b < 5; b++) {
        const bx = 155 + b * 170 + (r % 2) * 30;
        ctx.fillStyle = colors[r] + '55'; ctx.fillRect(bx, y + 2, 140, 30);
        ctx.strokeStyle = colors[r]; ctx.strokeRect(bx, y + 2, 140, 30);
      }
    }
    const px = 155 + ((t * 95) % 850);
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px, 40); ctx.lineTo(px, 305); ctx.stroke();
    ctx.fillStyle = '#0b101d'; ctx.fillRect(10, 315, W - 20, 105);
    for (let i = 0; i < 48; i++) {
      const amp = (Math.sin(t * 6 + i * 0.45) * 0.5 + 0.5) * (0.35 + state.audioLevel * 0.65);
      const bh = 10 + amp * 82;
      ctx.fillStyle = i < 16 ? '#38bdf8' : i < 32 ? '#a855f7' : '#f43f5e';
      ctx.fillRect(22 + i * 20.5, 412 - bh, 14, bh);
    }
    // Dynamic spill color responds to DAW spectrum energy
    screenSpillState.color.setRGB(
      0.34 + state.audioLevel * 0.28,
      0.56 + Math.sin(t * 2.2) * 0.08,
      0.95
    );
    screenSpillState.intensity = 1.45 + state.audioLevel * 1.15;
  } else if (state.screenMode === 'game') {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#1e1b4b'); grad.addColorStop(0.55, '#4c1d95'); grad.addColorStop(1, '#070a12');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#06b6d4'; ctx.lineWidth = 1.6;
    const horizon = 220;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath(); ctx.moveTo(W / 2 + i * 28, horizon); ctx.lineTo(W / 2 + i * 180, H); ctx.stroke();
    }
    for (let j = 0; j < 7; j++) {
      const p = ((t * 1.5 + j / 7) % 1), y = horizon + p * p * (H - horizon);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.fillStyle = '#22d3ee'; ctx.font = 'bold 28px monospace';
    ctx.fillText('WFHD 330Hz OLED  |  330 FPS  |  RTX 5090', 26, 46);
    ctx.fillStyle = '#f43f5e'; ctx.font = 'bold 48px monospace';
    ctx.fillText(`${Math.floor(292 + Math.sin(t * 2) * 18)} KM/H`, W - 290, H - 32);

    const pulse = 0.5 + 0.5 * Math.sin(t * 4.5);
    screenSpillState.color.setRGB(0.62 + pulse * 0.22, 0.25 + (1 - pulse) * 0.35, 0.96);
    screenSpillState.intensity = 1.85 + pulse * 0.45;
  } else if (state.screenMode === 'ai') {
    ctx.fillStyle = '#04070f'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#10b981'; ctx.font = 'bold 18px monospace';
    ctx.fillText('LOCAL AI WORKSTATION — DUAL BLACKWELL 128GB VRAM', 22, 34);
    ctx.fillStyle = '#38bdf8'; ctx.font = '15px monospace';
    ctx.fillText('GPU 0: NVIDIA RTX PRO 6000 Blackwell Max-Q (96GB ECC) — [ACTIVE]', 22, 72);
    ctx.fillText('GPU 1: MSI RTX 5090 GAMING TRIO OC (32GB GDDR7)      — [ACTIVE]', 22, 98);
    ctx.fillStyle = '#1e293b'; ctx.fillRect(22, 120, 620, 22);
    ctx.fillStyle = '#a855f7'; ctx.fillRect(22, 120, 540, 22);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px monospace';
    ctx.fillText('VRAM: 112.6 GB / 128.0 GB  (DeepSeek-R1 / Llama-70B FP8)', 32, 136);
    ctx.fillStyle = '#94a3b8'; ctx.font = '14px monospace';
    [
      '> llama-server --tensor-split 3,1 --ctx-size 131072 --flash-attn',
      '> [MIG] Instance 0 (24GB): Whisper-Large-v3 Audio READY',
      `> Generating tokens... speed: ${(50 + Math.sin(t * 3) * 4).toFixed(1)} tokens/sec`,
      `> Power: ${WORKLOADS[state.workload].watt}W | CPU ${WORKLOADS[state.workload].cpuT}°C | GPU ${WORKLOADS[state.workload].gpuT}°C`,
    ].forEach((l, idx) => ctx.fillText(l, 22, 185 + idx * 32));

    const tokPulse = 0.5 + 0.5 * Math.sin(t * 5.2);
    screenSpillState.color.setRGB(0.24 + tokPulse * 0.14, 0.82, 0.64 + (1 - tokPulse) * 0.22);
    screenSpillState.intensity = 1.45 + tokPulse * 0.35;
  } else {
    const aura = ctx.createRadialGradient(W / 2, H * 0.48, 20, W / 2, H * 0.48, 460);
    aura.addColorStop(0, 'rgba(168,85,247,0.42)'); aura.addColorStop(0.5, 'rgba(88,28,135,0.16)'); aura.addColorStop(1, 'rgba(3,1,6,1)');
    ctx.fillStyle = aura; ctx.fillRect(0, 0, W, H);
    drawUGLogo(ctx, W / 2, H * 0.48, 1.15, 'front');
    ctx.fillStyle = '#ffffff'; ctx.font = '700 42px Inter, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('LG UltraGear OLED', 38, 62);
    ctx.font = '800 84px Inter, sans-serif'; ctx.textAlign = 'right';
    ctx.fillText('45"', W - 38, 86);
    ctx.textAlign = 'center'; ctx.font = '600 24px Inter, sans-serif';
    ctx.fillText('OLED   |   WUHD 5120×2160   |   165Hz ↔ 330Hz   |   DP 2.1', W / 2, H - 36);
    ctx.textAlign = 'left';

    screenSpillState.color.setHex(0xa855f7);
    screenSpillState.intensity = 1.65;
  }
  screenTexture.needsUpdate = true;
  screenTextureGltf.needsUpdate = true;
}

const aioCanvas = document.createElement('canvas');
aioCanvas.width = 256;
aioCanvas.height = 160;
const aioCtx = aioCanvas.getContext('2d');
export const aioTexture = makeTex(aioCanvas);

export function updateAIOLcd() {
  const w = WORKLOADS[state.workload];
  aioCtx.fillStyle = '#050811'; aioCtx.fillRect(0, 0, 256, 160);
  aioCtx.strokeStyle = state.workload === 'ai' ? '#f43f5e' : '#38bdf8';
  aioCtx.lineWidth = 4; aioCtx.strokeRect(4, 4, 248, 152);
  aioCtx.fillStyle = '#94a3b8'; aioCtx.font = 'bold 16px sans-serif'; aioCtx.fillText('MEG E15 360', 18, 30);
  aioCtx.fillStyle = state.workload === 'ai' ? '#fb7185' : '#38bdf8';
  aioCtx.font = 'bold 44px monospace'; aioCtx.fillText(`${w.cpuT}°C`, 18, 86);
  aioCtx.fillStyle = '#fbbf24'; aioCtx.font = 'bold 26px monospace'; aioCtx.fillText(`${w.watt}W`, 18, 134);
  aioTexture.needsUpdate = true;
  updateUps1Lcd();
}
