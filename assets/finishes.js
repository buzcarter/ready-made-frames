// Procedural, tileable finish textures (wood grain, stone, metal leaf, paint).
// Every texture tiles in u/v ∈ [0,1); wood grain runs along u.

export const FINISH_GROUPS = ['Wood', 'Painted', 'Metal', 'Stone'];

export const FINISHES = [
  // Wood
  { key: 'walnut', name: 'Walnut', group: 'Wood', kind: 'wood', light: '#6f4f37', dark: '#2c1b10', figure: 0.62, rings: 6, warp: 1.5, pores: 0.35, roughness: 0.5, clearcoat: 0.22, seed: 11 },
  { key: 'teak', name: 'Teak', group: 'Wood', kind: 'wood', light: '#b67f47', dark: '#6b4220', figure: 0.5, rings: 9, warp: 1.0, pores: 0.3, roughness: 0.46, clearcoat: 0.25, seed: 23 },
  { key: 'maple', name: 'Light Maple', group: 'Wood', kind: 'wood', light: '#efdcb8', dark: '#cfae7c', figure: 0.38, rings: 5, warp: 1.8, pores: 0.1, roughness: 0.42, clearcoat: 0.3, seed: 37 },
  { key: 'oak', name: 'White Oak', group: 'Wood', kind: 'wood', light: '#dcbf92', dark: '#9b7748', figure: 0.55, rings: 8, warp: 1.1, pores: 0.55, roughness: 0.55, clearcoat: 0.15, seed: 41 },
  { key: 'cherry', name: 'Cherry', group: 'Wood', kind: 'wood', light: '#ab633e', dark: '#6b3220', figure: 0.45, rings: 6, warp: 1.5, pores: 0.15, roughness: 0.38, clearcoat: 0.4, seed: 53 },
  { key: 'mahogany', name: 'Mahogany', group: 'Wood', kind: 'wood', light: '#7e3a25', dark: '#3f1a10', figure: 0.5, rings: 10, warp: 0.8, pores: 0.3, roughness: 0.36, clearcoat: 0.45, seed: 67 },
  { key: 'ebonized', name: 'Ebonized Oak', group: 'Wood', kind: 'wood', light: '#3b342f', dark: '#141110', figure: 0.55, rings: 8, warp: 1.1, pores: 0.45, roughness: 0.55, clearcoat: 0.2, seed: 71 },
  { key: 'limed', name: 'Limed Oak', group: 'Wood', kind: 'wood', light: '#d9cdb9', dark: '#ae9c80', poreColor: '#f8f5ef', figure: 0.4, rings: 8, warp: 1.1, pores: 0.7, roughness: 0.65, clearcoat: 0, seed: 83 },
  // Painted
  { key: 'gallery-white', name: 'Gallery White', group: 'Painted', kind: 'paint', light: '#f3f0ea', roughness: 0.62, seed: 101 },
  { key: 'matte-black', name: 'Matte Black', group: 'Painted', kind: 'paint', light: '#1f1e1d', roughness: 0.68, seed: 103 },
  { key: 'sage', name: 'Sage', group: 'Painted', kind: 'paint', light: '#9aa68c', roughness: 0.6, seed: 107 },
  { key: 'oxblood', name: 'Oxblood', group: 'Painted', kind: 'paint', light: '#6c2422', roughness: 0.45, clearcoat: 0.3, seed: 109 },
  { key: 'navy', name: 'Ink Blue', group: 'Painted', kind: 'paint', light: '#22304a', roughness: 0.5, clearcoat: 0.2, seed: 113 },
  // Metal
  { key: 'gilt', name: 'Gilt', group: 'Metal', kind: 'metal', light: '#e6bf68', dark: '#a07628', roughness: 0.3, seed: 97 },
  { key: 'brass', name: 'Brushed Brass', group: 'Metal', kind: 'metal', light: '#d0ad6a', dark: '#9a7b40', brushed: true, roughness: 0.38, seed: 127 },
  { key: 'silver', name: 'Silver Leaf', group: 'Metal', kind: 'metal', light: '#e4e4e2', dark: '#a9a9a6', roughness: 0.26, seed: 131 },
  { key: 'bronze', name: 'Antique Bronze', group: 'Metal', kind: 'metal', light: '#8a6a48', dark: '#3e2d1f', roughness: 0.48, seed: 137 },
  // Stone
  { key: 'travertine', name: 'Travertine', group: 'Stone', kind: 'travertine', light: '#e9dcc6', dark: '#c4ab88', roughness: 0.6, seed: 139 },
  { key: 'marble', name: 'Carrara Marble', group: 'Stone', kind: 'marble', light: '#f2f1ee', dark: '#8d8f94', roughness: 0.22, clearcoat: 0.5, seed: 149 },
  { key: 'nero', name: 'Nero Marquina', group: 'Stone', kind: 'marble', light: '#1c1c1d', dark: '#e9e7e2', roughness: 0.2, clearcoat: 0.6, seed: 151 },
];

export const FINISH_BY_KEY = Object.fromEntries(FINISHES.map((f) => [f.key, f]));
export const DEFAULT_FINISH = 'walnut';

// ---------- noise ----------
function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeNoise(seed) {
  const rng = mulberry32(seed);
  const vals = new Float32Array(256);
  const perm = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    vals[i] = rng();
    perm[i] = i;
  }
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  const lat = (ix, iy) => vals[perm[(perm[ix & 255] + iy) & 255]];
  const mod = (a, n) => ((a % n) + n) % n;
  // Periodic value noise: x wraps every px lattice cells, y every py.
  const p = (x, y, px, py) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const x0 = mod(xi, px), x1 = mod(xi + 1, px);
    const y0 = mod(yi, py), y1 = mod(yi + 1, py);
    const sx = xf * xf * (3 - 2 * xf);
    const sy = yf * yf * (3 - 2 * yf);
    const a = lat(x0, y0) + (lat(x1, y0) - lat(x0, y0)) * sx;
    const b = lat(x0, y1) + (lat(x1, y1) - lat(x0, y1)) * sx;
    return a + (b - a) * sy;
  };
  const fbm = (u, v, fx, fy, oct) => {
    let sum = 0, amp = 0.5, norm = 0;
    for (let o = 0; o < oct; o++) {
      const k = 1 << o;
      sum += amp * p(u * fx * k, v * fy * k, fx * k, fy * k);
      norm += amp;
      amp *= 0.5;
    }
    return sum / norm;
  };
  return { p, fbm };
}

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Returns [0..1] blend between light (0) and dark (1), plus an optional third colour weight.
function sampler(f, N) {
  switch (f.kind) {
    case 'wood':
      return (u, v) => {
        const warp = N.fbm(u, v, 2, 3, 3) - 0.5;
        const fine = N.p(u * 4, v * 24, 4, 24) - 0.5;
        const t = v * f.rings + warp * f.warp + fine * 0.15;
        const ring = t - Math.floor(t);
        const late = ring * ring * ring * Math.sqrt(ring);
        const pore = clamp01((N.p(u * 6, v * 220, 6, 220) - 0.55) / 0.45);
        const tone = (N.fbm(u, v, 3, 2, 2) - 0.5) * 0.28;
        return [clamp01(late * f.figure + tone + 0.08), pore * f.pores];
      };
    case 'metal':
      return (u, v) => {
        const mottle = N.fbm(u, v, 4, 4, 4);
        const streak = f.brushed ? N.p(u * 3, v * 256, 3, 256) - 0.5 : 0;
        return [clamp01(0.35 + (mottle - 0.5) * 1.1 + streak * 0.5), 0];
      };
    case 'paint':
      return (u, v) => [clamp01(0.5 + (N.fbm(u, v, 16, 16, 2) - 0.5) * 0.6), 0];
    case 'travertine':
      return (u, v) => {
        const band = N.fbm(u, v, 1, 6, 4);
        const pits = smooth(0.72, 0.8, N.p(u * 64, v * 128, 64, 128)) * smooth(0.55, 0.7, N.fbm(u, v, 4, 8, 2));
        return [clamp01((band - 0.35) * 1.2 + pits * 0.9), 0];
      };
    case 'marble':
      return (u, v) => {
        const turb = N.fbm(u, v, 3, 3, 5);
        const vein = Math.abs(Math.sin((u * 2 + v + turb * 2.6) * Math.PI * 2));
        const fine = 1 - smooth(0.0, 0.06, vein);
        const soft = 1 - smooth(0.0, 0.35, vein);
        return [clamp01(fine * 0.85 + soft * 0.18 + (N.fbm(u, v, 6, 6, 2) - 0.5) * 0.08), 0];
      };
    default:
      return () => [0, 0];
  }
}

export function paintFinish(f, w, h, span = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const N = makeNoise(f.seed);
  const L = hex(f.light);
  const D = hex(f.dark || shade(f.light, f.kind === 'paint' ? 0.9 : 0.6));
  const P = hex(f.poreColor || f.dark || f.light);
  const sample = sampler(f, N);
  let i = 0;
  for (let y = 0; y < h; y++) {
    const v = (y / h) * span;
    for (let x = 0; x < w; x++) {
      const u = (x / w) * span;
      const [m, pore] = sample(u, v);
      for (let c = 0; c < 3; c++) {
        let col = L[c] + (D[c] - L[c]) * m;
        col += (P[c] - col) * pore;
        d[i + c] = col;
      }
      d[i + 3] = 255;
      i += 4;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function shade(h, k) {
  return '#' + hex(h).map((c) => Math.round(c * k).toString(16).padStart(2, '0')).join('');
}

const swatchCache = new Map();
export function swatchURL(key) {
  if (!swatchCache.has(key)) {
    const f = FINISH_BY_KEY[key];
    swatchCache.set(key, paintFinish(f, 72, 72, f.kind === 'wood' ? 0.28 : 0.45).toDataURL());
  }
  return swatchCache.get(key);
}
