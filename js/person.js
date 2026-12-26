// 住在房子裡的小人，還有來玩的朋友。關節用角度控制：姿勢就是一組數字，換姿勢只要在兩組之間慢慢補。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { stamp } from './kit.js';

const PI = Math.PI, HIP = 0.8, geo = {}, G = (k, f) => { if (!geo[k]) { geo[k] = f(); geo[k].userData.cached = true; } return geo[k]; };
const pill = (r, l) => G(`p${r}|${l}`, () => new THREE.CapsuleGeometry(r, l, 4, 12)), ball = (r) => G(`b${r}`, () => new THREE.SphereGeometry(r, 20, 14)), block = (a, b, c) => G(`x${a}|${b}|${c}`, () => new THREE.BoxGeometry(a, b, c)), can = (a, b, h) => G(`c${a}|${b}|${h}`, () => new THREE.CylinderGeometry(a, b, h, 16));
const paint = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });
const puff = (k, list) => G(`f${k}`, () => mergeGeometries(list.map(([x, y, z, r, sx = 1, sy = 1, sz = 1]) => new THREE.SphereGeometry(r, 14, 10).scale(sx, sy, sz).translate(x, y, z)))); // 好幾顆球黏成一團
const CUT = { // 髮型，都蓋在同一頂短髮上面
  tuft: [[0.02, 0.3, -0.03, 0.075, 1.3, 0.62, 1.2]],
  curl: [...Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * PI * 2; return [Math.sin(a) * 0.125, 0.235 + 0.035 * Math.cos(a * 3) + (Math.cos(a) > 0.3 ? 0.03 : -0.015), Math.cos(a) * 0.12 - 0.02, 0.062]; }), ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * PI * 2 + 0.4; return [Math.sin(a) * 0.066, 0.315, Math.cos(a) * 0.066 - 0.02, 0.06]; }), [0, 0.345, -0.02, 0.055], ...[-0.13, 0, 0.13].map((x) => [x, 0.13, -0.11 + Math.abs(x) * 0.4, 0.06])],
  tail: [[0, 0.265, -0.165, 0.05], [0, 0.2, -0.22, 0.056, 0.95, 1.5, 0.95], [0, 0.09, -0.235, 0.046, 0.9, 1.6, 0.85], [0.03, 0.262, 0.105, 0.05, 1.7, 0.55, 0.8]],
  bob: [[-0.125, 0.1, -0.03, 0.062, 0.75, 1.75, 1.35], [0.125, 0.1, -0.03, 0.062, 0.75, 1.75, 1.35], [0, 0.085, -0.105, 0.09, 1.35, 1.2, 0.75], [0, 0.262, 0.1, 0.055, 2.1, 0.6, 0.75]],
};

// 衣服：上衣、袖子、下身、腳
const WEAR = {
  day: { top: '#ff5b3a', arm: '#ff5b3a', leg: '#24403f', foot: '#f4f6f4' },
  sleep: { top: '#bfe6e2', arm: '#bfe6e2', leg: '#9fd3ce', foot: '#e9b996' },
  swim: { top: '#0e4a55', arm: '#0e4a55', leg: '#0e4a55', foot: '#e9b996' },
  gym: { top: '#f2c14e', arm: '#e9b996', leg: '#22302f', foot: '#ff5b3a' },
  bath: { top: '#0e4a55', arm: '#e9b996', leg: '#0e4a55', foot: '#e9b996' },
  robe: { top: '#fdfefd', arm: '#fdfefd', leg: '#eef4f2', foot: '#e9b996' },
};

// ---------- 姿勢 ----------
// y 骨盆高度、p 整個人前後倒（躺下）、s 上半身前傾、w 左右晃、hx hy 低頭和轉頭、a 手臂往前舉（負的是往前）、z 手臂往外張、e 手肘、l 大腿、k 膝蓋、o 兩腿張開、dy 額外高低
const REST = { y: HIP, p: 0, s: 0, w: 0, hx: 0, hy: 0, aL: 0, zL: 0.13, eL: -0.18, aR: 0, zR: 0.13, eR: -0.18, lL: 0, kL: 0, lR: 0, kR: 0, o: 0.03, dy: 0 };
const sin = Math.sin, cos = Math.cos, low = { lL: -1.62, lR: -1.62, kL: 2.62, kR: 2.62, o: 0.78 }, sit = (h = 0.45, o = {}) => ({ y: h + 0.09, lL: -1.5, lR: -1.5, kL: 1.45, kR: 1.45, o: 0.09, aL: -0.45, aR: -0.45, eL: -0.75, eR: -0.75, ...(h < 0.06 ? low : null), ...o }), flat = (h = 0.5, o = {}) => ({ y: h + 0.12, p: -PI / 2, zL: 0.22, zR: 0.22, eL: -0.1, eR: -0.1, ...o });
export const POSES = {
  stand: (t) => ({ s: 0.012 * sin(t * 1.7), w: 0.012 * sin(t * 0.9), hy: 0.22 * sin(t * 0.7) }),
  walk: (t) => { const a = sin(t), b = cos(t); return { dy: 0.022 * Math.abs(b), s: 0.07, w: 0.03 * a, lL: -0.62 * a, lR: 0.62 * a, kL: 0.95 * Math.max(0, b), kR: 0.95 * Math.max(0, -b), aL: 0.6 * a, aR: -0.6 * a, eL: -0.45, eR: -0.45 }; },
  run: (t) => { const a = sin(t), b = cos(t); return { dy: 0.05 * Math.abs(b), s: 0.16, lL: -0.85 * a, lR: 0.85 * a, kL: 0.25 + 1.2 * Math.max(0, b), kR: 0.25 + 1.2 * Math.max(0, -b), aL: 0.85 * a, aR: -0.85 * a, eL: -1.5, eR: -1.5 }; },
  sit: (t, h) => sit(h, { hy: 0.18 * sin(t * 0.6) }),
  lounge: (t, h) => sit(h, { s: -0.24, lL: -1.32, lR: -1.32, kL: 1.05, kR: 1.05, aL: -0.35, aR: -0.35, zL: 0.4, zR: 0.4, hx: 0.12, hy: 0.1 * sin(t * 0.5) }),
  type: (t, h) => sit(h, { s: 0.08, aL: -0.95 + 0.05 * sin(t * 17), aR: -0.95 + 0.05 * sin(t * 19 + 1), eL: -0.65, eR: -0.65, zL: 0.02, zR: 0.02, hx: 0.05, hy: 0.35 * sin(t * 0.9) }),
  eat: (t, h) => { const q = Math.max(0, sin(t * 2.6)); return sit(h, { s: 0.1, aL: -0.7, eL: -0.9, aR: -0.85 - 0.35 * q, eR: -0.8 - 1.0 * q, hx: 0.12 * (1 - q) }); },
  sip: (t, h) => { const q = Math.max(0, sin(t * 1.5)); return sit(h, { aL: -0.4, aR: -0.7 - 0.5 * q, eR: -0.9 - 1.0 * q, hx: -0.14 * q, hy: 0.15 }); },
  read: (t, h) => sit(h, { s: -0.1, aL: -0.85, aR: -0.85, eL: -1.0, eR: -1.0, zL: -0.04, zR: -0.04, hx: 0.28 + 0.04 * sin(t) }),
  pad: (t, h) => sit(h, { s: 0.12 + 0.05 * sin(t * 3), w: 0.1 * sin(t * 2.1), aL: -0.85, aR: -0.85, eL: -0.95 + 0.06 * sin(t * 15), eR: -0.95 + 0.06 * sin(t * 13), zL: -0.05, zR: -0.05, hx: 0.05 }),
  piano: (t, h) => sit(h, { s: 0.1 + 0.05 * sin(t * 2), w: 0.06 * sin(t * 1.3), aL: -0.98 + 0.13 * sin(t * 9), aR: -0.98 + 0.13 * sin(t * 11 + 1), eL: -0.5, eR: -0.5, zL: 0.12 + 0.12 * sin(t * 1.7), zR: 0.12 + 0.12 * sin(t * 1.3), hx: 0.18 }),
  sleep: (t, h) => flat(h, { dy: 0.012 * sin(t * 1.6), aL: -0.12, aR: -0.12, zL: 0, zR: 0, hy: 0.35 }),
  sun: (t, h) => flat(h, { p: -1.02, s: 0.0, aL: -2.7, aR: -2.7, eL: -1.9, eR: -1.9, zL: 0.55, zR: 0.55, lL: -0.55, lR: -1.05, kR: 1.0, kL: 0 }),
  float: (t, h) => flat(h, { dy: 0.03 * sin(t * 1.7), zL: 1.3, zR: 1.3, lL: 0.1 * sin(t * 2), lR: -0.1 * sin(t * 2), o: 0.2 }),
  crawl: (t, h) => ({ y: h, p: PI / 2 - 0.05, dy: 0.02 * sin(t * 6), w: 0.22 * sin(t * 3), hx: -0.35, hy: 0.5 * Math.max(0, sin(t * 1.5)), aL: -t * 3, aR: -t * 3 - PI, zL: 0.12, zR: 0.12, eL: -0.25, eR: -0.25, lL: 0.24 * sin(t * 15), lR: -0.24 * sin(t * 15), kL: 0.12, kR: 0.12 }),
  soak: (t, h) => sit(h, { s: -0.42, dy: 0.01 * sin(t * 1.2), lL: -1.35, lR: -1.35, kL: 0.4, kR: 0.4, aL: -0.2, aR: -0.2, zL: 0.75, zR: 0.75, eL: -0.3, eR: -0.3, hx: 0.2 }),
  brush: (t) => ({ s: 0.08, aR: -1.05, eR: -2.05 + 0.13 * sin(t * 20), zR: 0.28, aL: -0.3, hx: -0.05 }),
  cook: (t) => ({ s: 0.13, aR: -0.95 + 0.12 * sin(t * 7), eR: -0.55, zR: 0.12 + 0.12 * cos(t * 7), aL: -0.8, eL: -0.6, hx: 0.28 }),
  toss: (t) => { const q = Math.max(0, sin(t * 3.2)); return { s: 0.1 - 0.1 * q, aR: -0.95 - 0.35 * q, eR: -0.6 - 0.3 * q, aL: -0.3, hx: 0.24 - 0.4 * q }; },
  use: (t) => ({ s: 0.08, aR: -1.15 + 0.08 * sin(t * 4), eR: -0.55, aL: -0.7, eL: -0.7, hx: 0.12, hy: 0.1 * sin(t) }),
  look: (t) => ({ s: 0.06, aL: 0.35, aR: 0.35, eL: -1.55, eR: -1.55, zL: 0.6, zR: 0.6, hx: -0.12 + 0.18 * sin(t * 1.1), hy: 0.3 * sin(t * 0.8) }),
  write: (t) => ({ s: 0.02, aR: -1.55 + 0.14 * sin(t * 5), zR: 0.05 + 0.2 * sin(t * 2.3), eR: -0.35, aL: 0.2, eL: -1.3, hx: -0.08 }),
  arcade: (t) => ({ s: 0.16 + 0.03 * sin(t * 4), w: 0.07 * sin(t * 3.1), aL: -0.95 + 0.07 * sin(t * 13), aR: -0.95 + 0.07 * sin(t * 17), eL: -0.62, eR: -0.62, hx: 0.06 }),
  press: (t) => { const q = 0.5 - 0.5 * cos(t * 2.4); return { aL: -1.5 - 1.5 * q, aR: -1.5 - 1.5 * q, eL: -1.5 + 1.42 * q, eR: -1.5 + 1.42 * q, zL: 0.2, zR: 0.2, o: 0.14, hx: -0.12 * q, lL: -0.12 * (1 - q), lR: -0.12 * (1 - q), kL: 0.24 * (1 - q), kR: 0.24 * (1 - q), dy: -0.02 * (1 - q) }; },
  curl: (t) => { const q = 0.5 - 0.5 * cos(t * 3), r = 1 - q; return { aL: -0.15, aR: -0.15, eL: -0.2 - 2.0 * q, eR: -0.2 - 2.0 * r, zL: 0.16, zR: 0.16, o: 0.1 }; },
  stretch: (t) => ({ s: -0.08, w: 0.24 * sin(t * 1.5), aL: -2.95, aR: -2.95, eL: -0.15, eR: -0.15, zL: 0.12, zR: 0.12, hx: -0.15 }),
  yoga: (t) => ({ dy: -0.17, lL: -1.0, kL: 1.0, lR: 0.62, kR: 0.05, aL: -1.57, aR: 1.57, eL: 0, eR: 0, zL: 0, zR: 0, w: 0.02 * sin(t) }),
  wave: (t) => ({ aR: -2.35 + 0.3 * sin(t * 9), zR: 0.12, eR: -0.15, hy: 0.1, w: -0.05 }),
  cheer: (t) => { const q = Math.abs(sin(t * 5)); return { dy: 0.09 * q, aL: -0.2, aR: -0.2, zL: 2.5 + 0.2 * q, zR: 2.5 + 0.2 * q, eL: -0.2, eR: -0.2, hx: -0.15 }; },
  dance: (t) => { const a = sin(t * 5), b = cos(t * 5); return { dy: 0.045 * Math.abs(b), w: 0.2 * a, lL: -0.35 * Math.max(0, a), lR: -0.35 * Math.max(0, -a), kL: 0.6 * Math.max(0, a), kR: 0.6 * Math.max(0, -a), aL: -1.3 - 0.8 * a, aR: -1.3 + 0.8 * a, eL: -1.1, eR: -1.1, zL: 0.35, zR: 0.35, hy: 0.3 * a }; },
  phone: (t) => ({ s: 0.05, aR: -0.75, eR: -1.55 + 0.03 * sin(t * 9), zR: 0.02, aL: 0.05, hx: 0.38 }),
  scroll: (t, h) => sit(h, { s: 0.1, aR: -0.8, eR: -1.45 + 0.03 * sin(t * 9), zR: 0.0, aL: -0.5, hx: 0.42 }),
  tap: (t) => ({ s: 0.05, aR: -1.35 + 0.1 * sin(t * 6), eR: -0.5, aL: 0.1, hx: 0.1 }),
  rinse: (t) => ({ s: 0.04, aL: -2.6 + 0.12 * sin(t * 8), aR: -2.6 + 0.12 * sin(t * 9), eL: -1.95, eR: -1.95, zL: 0.4, zR: 0.4, hx: 0.12 }),
  haul: (t) => ({ ...POSES.walk(t), aL: -0.75, aR: -0.75, eL: -0.95, eR: -0.95, zL: -0.02, zR: -0.02 }),
  dash: (t) => ({ ...POSES.run(t), aL: -0.85, aR: -0.85, eL: -0.85, eR: -0.85, zL: -0.02, zR: -0.02 }),
  throw: (t) => { const q = Math.abs(sin(t * 2.2)); return { s: 0.05 + 0.1 * q, aL: -1.5, aR: -2.7 + 1.3 * q, eL: -0.4, eR: -0.3, zL: 0.2, zR: 0.1, o: 0.14 }; },
  fan: (t) => ({ s: 0.12, o: 0.12, aL: -1.0, aR: -1.0, eL: -0.8 + 0.5 * sin(t * 9), eR: -0.8 + 0.5 * sin(t * 9), zL: 0.02, zR: 0.02, hx: 0.05 }),
  cling: (t) => ({ s: 0.18 + 0.12 * sin(t * 5), w: 0.34 + 0.14 * sin(t * 7), aL: -1.45, aR: -1.45, eL: -0.35, eR: -0.35, zL: -0.12, zR: -0.12, lL: 0.3, lR: -0.15, kL: 0.3, kR: 0.2, o: 0.12, hx: 0.1 }),
  carry: (t) => ({ aL: -0.75, aR: -0.75, eL: -0.95, eR: -0.95, zL: -0.02, zR: -0.02, s: -0.03, hy: 0.15 * sin(t) }),
  // 開趴用的
  snap: (t) => ({ s: 0.05, w: 0.05 * sin(t * 1.3), aL: -1.22, aR: -1.22, eL: -0.78, eR: -0.78, zL: -0.16, zR: -0.16, hx: 0.02, hy: 0.06 * sin(t * 1.3), o: 0.08, lL: -0.12, kL: 0.2 }),
  film: (t, h) => ({ ...sit(0.45), y: h + 0.09, s: 0.02, w: 0.05 * sin(t * 1.1), aL: -1.15, aR: -1.15, eL: -0.8, eR: -0.8, zL: -0.16, zR: -0.16, kL: 1.3 + 0.18 * sin(t * 2.6), kR: 1.3 - 0.18 * sin(t * 2.6) }),
  point: (t) => ({ s: 0.05, aR: -1.5 + 0.07 * sin(t * 5), eR: -0.06, zR: -0.02, aL: 0.25, eL: -1.4, zL: 0.5, hy: 0.05, o: 0.07 }),
  onehand: (t) => { const q = Math.max(0, sin(t * 2.1)); return { s: 0.1, w: 0.05 * sin(t * 3.1), aL: -1.0 + 0.09 * sin(t * 15), eL: -0.6, zL: 0.02, aR: -0.5 - 0.55 * q, eR: -1.25 - 0.75 * q, zR: 0.06, hx: 0.06 }; },
  clap: (t) => { const q = 0.5 + 0.5 * sin(t * 13); return { s: 0.04, w: 0.05 * sin(t * 3), dy: 0.012 * q, aL: -1.05, aR: -1.05, eL: -0.95, eR: -0.95, zL: -0.36 + 0.3 * q, zR: -0.36 + 0.3 * q, hx: -0.04 }; },
  gasp: (t) => ({ s: -0.06, w: 0.05 * sin(t * 6), aL: -2.62, aR: -2.62, eL: -2.05, eR: -2.05, zL: 0.62, zR: 0.62, hx: 0.1, hy: 0.24 * sin(t * 5), o: 0.08 }),
  munch: (t) => { const q = Math.max(0, sin(t * 2.4)); return { s: 0.05, w: 0.03 * sin(t), aL: -0.62, eL: -1.0, zL: 0.02, aR: -0.55 - 0.45 * q, eR: -1.15 - 0.85 * q, zR: 0.04, hx: 0.12 * (1 - q) }; },
  drink: (t) => { const q = Math.max(0, Math.min(1, 1.6 * sin(t * 1.3))); return { w: 0.03 * sin(t * 1.1), aR: -0.45 - 0.62 * q, eR: -1.2 - 0.85 * q, zR: 0.05, aL: 0.3, eL: -1.45, zL: 0.55, hx: -0.16 * q, hy: 0.2 * sin(t * 0.7) }; },
  groove: (t) => { const a = sin(t * 4.2); return { w: 0.09 * a, dy: 0.02 * Math.abs(cos(t * 4.2)), lL: -0.12 * Math.max(0, a), kL: 0.26 * Math.max(0, a), lR: -0.12 * Math.max(0, -a), kR: 0.26 * Math.max(0, -a), aL: -0.6 + 0.25 * a, aR: -0.6 - 0.25 * a, eL: -1.35, eR: -1.35, zL: 0.2, zR: 0.2, hx: 0.06 * a, o: 0.07 }; },
  shiver: (t) => ({ s: 0.14, w: 0.028 * sin(t * 34), aL: -0.72, aR: -0.72, eL: -1.95, eR: -1.95, zL: -0.42, zR: -0.42, hx: 0.16, hy: 0.06 * sin(t * 27), lL: -0.18, lR: -0.18, kL: 0.34, kR: 0.34, dy: -0.03, o: -0.02 }),
  tuck: () => ({ s: 0.42, lL: -2.05, lR: -2.05, kL: 2.05, kR: 2.05, aL: -1.35, aR: -1.35, eL: -1.0, eR: -1.0, zL: 0.1, zR: 0.1, hx: 0.1 }),
  splash: (t) => { const q = 0.5 + 0.5 * sin(t * 9); return { dy: 0.05 * q, aL: -1.1 - 0.9 * q, aR: -1.1 - 0.9 * q, zL: 0.95, zR: 0.95, eL: -0.25, eR: -0.25, hx: -0.12, o: 0.12 }; },
  tread: (t) => ({ dy: 0.02 * sin(t * 2.4), w: 0.05 * sin(t * 1.6), aL: -0.55 + 0.4 * sin(t * 2.6), aR: -0.55 - 0.4 * sin(t * 2.6), zL: 1.0, zR: 1.0, eL: -0.35, eR: -0.35, hy: 0.3 * sin(t * 0.8), o: 0.14 }),
  peace: (t) => ({ w: -0.09 + 0.02 * sin(t * 2), aR: -1.02, eR: -2.02, zR: 0.52, aL: 0.28, eL: -1.4, zL: 0.55, hx: -0.02, hy: 0.04, lL: -0.1, kL: 0.24, o: 0.07 }),
  sing: (t) => { const a = sin(t * 2.6), q = Math.max(0, sin(t * 1.3)); return { s: 0.1 * a - 0.1 * q, w: 0.09 * a, dy: 0.018 * Math.abs(a), aR: -0.82, eR: -2.0, zR: 0.02, aL: -1.1 - 0.9 * q, zL: 0.75, eL: -0.35, hx: -0.18 * q, lR: -0.12 * Math.max(0, a), kR: 0.26 * Math.max(0, a), o: 0.1 }; },
  stuff: (t) => { const q = 0.5 + 0.5 * sin(t * 7); return { s: 0.26 + 0.09 * q, aL: -1.32 - 0.12 * q, aR: -1.32 - 0.12 * q, eL: -0.55 + 0.4 * q, eR: -0.55 + 0.4 * q, zL: 0.02, zR: 0.02, lL: 0.28, kL: 0.12, lR: -0.32, kR: 0.4, dy: -0.03, hx: 0.05, hy: 0.12 * sin(t * 2) }; },
  hang: (t) => ({ dy: 0.05 + 0.012 * sin(t * 5), s: -0.07, w: 0.06 * sin(t * 1.7), aL: -2.72 + 0.1 * sin(t * 6), aR: -2.72 - 0.1 * sin(t * 6), eL: -0.35, eR: -0.35, zL: 0.12, zR: 0.12, hx: -0.34 }),
  stoop: (t) => { const q = 0.5 - 0.5 * cos(t * 3); return { s: 0.22 + 0.85 * q, lL: -0.5 * q, lR: -0.5 * q, kL: 0.85 * q, kR: 0.85 * q, dy: -0.1 * q, aL: -0.45 - 0.85 * q, eL: -0.1, aR: -0.35, eR: -0.5, zR: 0.2, hx: 0.12, o: 0.1 }; },
  // 新玩具用的
  cue: (t) => { const q = sin(t * 2.7); return { s: 0.74, w: 0.04, hx: -0.52, aL: -1.92, eL: -0.12, zL: 0.0, aR: 0.62 + 0.24 * q, eR: -1.42 - 0.2 * q, zR: 0.16, lL: -0.42, kL: 0.3, lR: 0.34, kR: 0.12, dy: -0.04, o: 0.09 }; },
  paddle: (t) => { const a = sin(t * 5.2); return { dy: -0.07 + 0.02 * Math.abs(cos(t * 5.2)), s: 0.3, w: 0.12 * a, lL: -0.42, lR: -0.42, kL: 0.72, kR: 0.72, o: 0.17, aL: -0.75, eL: -1.0, zL: 0.4, aR: -1.05 + 0.5 * a, eR: -0.75 - 0.3 * a, zR: 0.5 - 0.62 * a, hx: -0.1, hy: 0.2 * sin(t * 2.6) }; },
  drum: (t, h) => { const a = sin(t * 9), b = sin(t * 9 + 2.2); return sit(h, { s: 0.12 + 0.03 * sin(t * 4.5), w: 0.05 * sin(t * 2.2), aL: -0.88 - 0.3 * a, aR: -0.88 - 0.3 * b, eL: -0.95 + 0.25 * a, eR: -0.95 + 0.25 * b, zL: 0.26, zR: 0.26 + 0.2 * sin(t * 1.1), hx: 0.1 + 0.06 * sin(t * 9), kR: 1.35 + 0.1 * a }); },
  strum: (t) => ({ w: 0.05 * sin(t * 2.1), s: 0.05, dy: 0.01 * sin(t * 4.2), aL: -0.95, eL: -0.95 + 0.05 * sin(t * 1.4), zL: 0.72, aR: -0.42, eR: -1.5 + 0.2 * sin(t * 8.4), zR: 0.3, hx: 0.16, hy: -0.22, o: 0.08, lL: -0.1, kL: 0.2 }),
  dj: (t) => { const a = sin(t * 4.6), q = Math.max(0, Math.min(1, 2.4 * sin(t * 0.9))); return { w: 0.07 * a, dy: 0.02 * Math.abs(cos(t * 4.6)), s: 0.08, aL: -0.95 + 0.06 * sin(t * 11), eL: -0.6, zL: 0.16 + 0.1 * sin(t * 1.7), aR: -0.95 - 1.95 * q, eR: -0.6 + 0.3 * q, zR: 0.12, hx: 0.12 * (1 - q) + 0.08 * a, kL: 0.2 * Math.max(0, a), lL: -0.1 * Math.max(0, a), kR: 0.2 * Math.max(0, -a), lR: -0.1 * Math.max(0, -a), o: 0.08 }; },
  punch: (t) => { const v = sin(t * 5.6), a = Math.max(0, v) ** 2, b = Math.max(0, -v) ** 2; return { s: 0.12, w: 0.06 * v, dy: -0.03 + 0.015 * Math.abs(cos(t * 5.6)), aL: -0.95 - 0.62 * a, eL: -2.15 + 2.0 * a, zL: 0.06, aR: -0.95 - 0.62 * b, eR: -2.15 + 2.0 * b, zR: 0.06, lL: -0.32, kL: 0.42, lR: 0.2, kR: 0.32, o: 0.11, hx: 0.05 }; },
  cycle: (t, h) => { const a = t * 7.5; return { y: h + 0.09, s: 0.5, w: 0.03 * sin(a), hx: -0.28, aL: -1.5, aR: -1.5, eL: -0.28, eR: -0.28, zL: 0.08, zR: 0.08, lL: -1.02 + 0.36 * sin(a), lR: -1.02 - 0.36 * sin(a), kL: 1.05 - 0.42 * cos(a), kR: 1.05 + 0.42 * cos(a), o: 0.04 }; },
  climb: (t) => { const a = sin(t * 1.5); return { s: 0.04, w: 0.1 * a, dy: 0.05 * a, aL: -2.72 + 0.32 * a, aR: -2.72 - 0.32 * a, eL: -0.42 - 0.3 * a, eR: -0.42 + 0.3 * a, zL: 0.32, zR: 0.32, lL: -1.05 - 0.36 * a, lR: -1.05 + 0.36 * a, kL: 1.45 + 0.4 * a, kR: 1.45 - 0.4 * a, o: 0.36, hx: -0.34, hy: 0.2 * a }; },
  bounce: (t) => { const q = Math.abs(sin(t * 3.1)), k = q * q; return { dy: 0.62 * q, s: 0.02, aL: -0.4 - 2.2 * k, aR: -0.4 - 2.2 * k, zL: 0.5, zR: 0.5, eL: -0.3, eR: -0.3, lL: -0.35 * (1 - q) - 0.5 * k, lR: -0.35 * (1 - q) - 0.5 * k, kL: 0.6 * (1 - q) + 0.9 * k, kR: 0.6 * (1 - q) + 0.9 * k, o: 0.12, hx: -0.1 }; },
  pray: (t) => { const q = Math.max(0, sin(t * 1.4)); return { s: 0.06 + 0.36 * q, aL: -1.02, aR: -1.02, eL: -1.32, eR: -1.32, zL: -0.34, zR: -0.34, hx: 0.16 + 0.2 * q }; },
  steam: (t, h) => sit(h, { s: 0.32 + 0.02 * sin(t * 1.3), aL: -0.72, aR: -0.72, eL: -0.38, eR: -0.38, zL: 0.12, zR: 0.12, o: 0.22, hx: 0.3 + 0.06 * sin(t * 0.8) }),
  sway: (t, h) => { const a = sin(t * 2.1); return sit(h, { s: 0.16 * a - 0.04, dy: 0.02 * Math.abs(a), aL: -0.5, aR: -0.5, eL: -1.7, eR: -1.7, zL: 0.5, zR: 0.5, lL: -1.42 - 0.12 * a, lR: -1.42 - 0.12 * a, kL: 1.15 + 0.5 * a, kR: 1.15 + 0.5 * a }); },
  glide: (t) => ({ y: 0.1, s: -0.16, lL: -1.46, lR: -1.46, kL: 0.12, kR: 0.12, aL: -2.7 + 0.1 * sin(t * 7), aR: -2.7 - 0.1 * sin(t * 7), eL: -0.2, eR: -0.2, zL: 0.34, zR: 0.34, hx: -0.06, o: 0.12 }),
  peer: (t) => ({ s: 0.36, aR: -1.35 + 0.04 * sin(t * 2), eR: -1.0, zR: 0.02, aL: 0.32, eL: -1.4, zL: 0.5, hx: 0.08 + 0.03 * sin(t), hy: 0.05, lL: -0.12, kL: 0.16 }),
  hide: () => ({}),
};
const full = (name, t, h) => ({ ...REST, ...POSES[name]?.(t, h) });
export const headOf = ({ name, t, h }) => { const a = full(name, t, h); return Math.abs(a.p) > 0.8 ? null : a.y + a.dy + 0.73 * cos(a.s); }; // 這個姿勢，臉離地多高。躺著的不算

export class Person {
  constructor({ shirt, robe, hair = '#2b2320', skin = '#e9b996', cut = 'tuft', guest = false } = {}) { // guest：來玩的朋友，不用畫隔牆的剪影
    this.own = shirt && { day: { top: shirt, arm: shirt }, robe: { top: robe, arm: robe, leg: robe }, swim: { top: shirt, arm: shirt, leg: shirt }, bath: { top: shirt, leg: shirt } }; const m = this.m = { top: paint('#ff5b3a'), arm: paint('#ff5b3a'), leg: paint('#24403f'), foot: paint('#f4f6f4'), skin: paint(skin), hair: paint(hair, { roughness: 0.9 }), dark: paint('#1d2527'), cap: paint(shirt || '#ff5b3a', { roughness: 0.4 }), quilt: paint('#fdfefd', { roughness: 0.95 }) };
    const mesh = (g, mat, x = 0, y = 0, z = 0, to) => { const o = new THREE.Mesh(g, mat); o.position.set(x, y, z); o.receiveShadow = true; to?.add(o); return o; }, node = (x, y, z, to) => { const o = new THREE.Group(); o.position.set(x, y, z); to?.add(o); return o; };
    this.root = new THREE.Group(); const hips = this.hips = node(0, HIP, 0, this.root), spine = this.spine = node(0, 0, 0, hips);
    mesh(pill(0.142, 0.26), m.top, 0, 0.27, 0, spine).scale.z = 0.82; mesh(pill(0.132, 0.05), m.leg, 0, 0.03, 0, spine).scale.z = 0.85; mesh(can(0.05, 0.055, 0.1), m.skin, 0, 0.55, 0, spine);
    const head = this.head = node(0, 0.58, 0, spine); mesh(ball(0.155), m.skin, 0, 0.15, 0.005, head).scale.set(0.96, 1.04, 0.98); mesh(ball(0.03), m.skin, 0, 0.12, 0.158, head); for (const s of [-1, 1]) { (this.eyes ||= []).push(mesh(ball(0.019), m.dark, s * 0.058, 0.155, 0.143, head)); mesh(ball(0.032), m.skin, s * 0.15, 0.135, 0, head); }
    this.hair = node(0, 0, 0, head); mesh(G('hair', () => new THREE.SphereGeometry(0.17, 22, 14, 0, PI * 2, 0, PI * 0.56)), m.hair, 0, 0.158, -0.012, this.hair).rotation.x = -0.42; mesh(puff(cut, CUT[cut]), m.hair, 0, 0, 0, this.hair);
    this.cap = node(0, 0, 0, head); mesh(G('cap', () => new THREE.SphereGeometry(0.171, 22, 14, 0, PI * 2, 0, PI * 0.5)), m.cap, 0, 0.16, -0.008, this.cap).rotation.x = -0.3; for (const s of [-1, 1]) mesh(ball(0.036), m.dark, s * 0.06, 0.158, 0.13, this.cap).scale.set(1, 0.8, 0.7);
    this.arms = [-1, 1].map((s) => { const a = node(s * 0.178, 0.46, 0, spine); mesh(pill(0.05, 0.16), m.arm, 0, -0.11, 0, a); const e = node(0, -0.25, 0, a); mesh(pill(0.042, 0.15), m.skin, 0, -0.1, 0, e); mesh(ball(0.052), m.skin, 0, -0.225, 0, e); return { a, e, s }; });
    this.legs = [-1, 1].map((s) => { const a = node(s * 0.078, 0, 0, hips); mesh(pill(0.07, 0.24), m.leg, 0, -0.18, 0, a); const e = node(0, -0.37, 0, a); mesh(pill(0.058, 0.24), m.leg, 0, -0.17, 0, e); mesh(pill(0.052, 0.1), m.foot, 0, -0.375, 0.045, e).rotation.x = PI / 2; return { a, e, s }; });
    this.hand = node(0, -0.25, 0.03, this.arms[1].e); this.props = {}; const P = (k, ...o) => { const g = this.props[k] = node(0, 0, 0, this.hand); g.add(...o); g.visible = false; return g; }, glow = (c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false }), white = paint('#f7faf9'), grey = paint('#3c4948', { roughness: 0.4 }), steel = paint('#c9d2d0', { roughness: 0.25, metalness: 0.4 });
    P('cup', mesh(can(0.045, 0.036, 0.1), white)).rotation.x = PI * 0.62; P('phone', mesh(block(0.075, 0.15, 0.012), m.dark), mesh(block(0.064, 0.13, 0.004), glow('#9ff3ea'), 0, 0, -0.008)).rotation.x = 0.5; P('pan', mesh(can(0.13, 0.1, 0.045), grey, 0, -0.06, 0.24), mesh(block(0.025, 0.02, 0.2), grey, 0, -0.05, 0.07), mesh(can(0.075, 0.07, 0.014), white, 0.01, -0.034, 0.24), mesh(ball(0.03), paint('#ffb92e'), 0.02, -0.03, 0.25)).rotation.x = 1.35; P('tongs', mesh(block(0.018, 0.26, 0.03), steel, 0, -0.12, 0.02)); P('pen', mesh(can(0.012, 0.012, 0.13), glow('#ff5b3a'), 0, -0.04, 0.03)); P('fork', mesh(block(0.012, 0.15, 0.02), steel, 0, -0.04, 0.03)); P('brush', mesh(block(0.014, 0.15, 0.014), glow('#7fe6da'), -0.06, 0.02, 0.06)).rotation.z = 1.2;
    P('pad', mesh(block(0.17, 0.05, 0.09), m.dark, -0.15, 0, 0.03)).rotation.x = 0.6; P('book', mesh(block(0.27, 0.02, 0.19), m.cap, -0.16, 0, 0.05), mesh(block(0.25, 0.024, 0.17), white, -0.16, 0.004, 0.05)).rotation.x = 1.0; P('box', mesh(block(0.34, 0.2, 0.26), paint('#d9a86c'), -0.16, 0.02, 0.1), mesh(block(0.05, 0.204, 0.264), paint('#f4e6cf'), -0.16, 0.02, 0.1)).rotation.x = 1.6; P('bar', mesh(can(0.014, 0.014, 1.5), steel, -0.2, 0, 0.02), ...[-0.88, 0.48].flatMap((x) => [mesh(can(0.19, 0.19, 0.06), m.dark, x, 0, 0.02), mesh(can(0.12, 0.12, 0.075), m.cap, x, 0, 0.02)])); for (const o of this.props.bar.children) o.rotation.z = PI / 2;
    P('sack', mesh(ball(0.19), m.leg, -0.16, -0.08, 0.12)); const bag = paint('#6db3dc', { roughness: 0.5 }), ears = [-1, 1].map((k) => { const e = mesh(can(0.045, 0.012, 0.11), bag, k * 0.04, -0.03, 0.03); e.rotation.z = -k * 0.7; return e; }); P('bag', mesh(ball(0.18), bag, 0, -0.25, 0.03), ...ears); P('card', mesh(block(0.42, 0.012, 0.32), paint('#d9a86c'), -0.16, -0.02, 0.18)); P('pillow', mesh(pill(0.12, 0.3), white, -0.16, 0.02, 0.1)); this.props.pillow.children[0].rotation.z = PI / 2; const yolk = paint('#ffd23c'); P('duck', mesh(ball(0.13), yolk, -0.16, 0, 0.08), mesh(ball(0.085), yolk, -0.16, 0.14, 0.14), mesh(ball(0.03), paint('#ff8a2a'), -0.16, 0.13, 0.23)); this.props.duck.rotation.x = 1.4; P('bell', mesh(can(0.02, 0.02, 0.16), grey), ...[-0.09, 0.09].map((y) => mesh(can(0.055, 0.055, 0.06), m.dark, 0, y, 0))).rotation.z = PI / 2; const twin = this.twin = this.props.bell.clone(); twin.position.set(0, -0.25, 0.03); this.arms[0].e.add(twin);
    P('snack', mesh(block(0.13, 0.19, 0.06), paint('#f0533c'), -0.03, -0.02, 0.05), mesh(block(0.134, 0.07, 0.064), paint('#ffd66b'), -0.03, -0.02, 0.05)).rotation.x = 1.9; P('tea', mesh(can(0.05, 0.038, 0.13), paint('#d9a679', { roughness: 0.4 })), mesh(can(0.041, 0.038, 0.03), m.dark, 0, -0.049, 0), mesh(can(0.053, 0.053, 0.012), white, 0, 0.068, 0), mesh(can(0.009, 0.009, 0.12), paint('#ff5b3a'), 0.012, 0.115, 0)).rotation.x = PI * 0.62; P('mic', mesh(can(0.017, 0.013, 0.13), m.dark, 0, -0.015, 0.03), mesh(ball(0.034), steel, 0, 0.065, 0.03)).rotation.x = 2.5; const stick = () => mesh(can(0.009, 0.013, 0.4), paint('#d9a86c'), 0, -0.05, 0.14); P('stick', stick()).rotation.x = 0.9; const other = this.stick = this.props.stick.clone(); other.position.set(0, -0.25, 0.03); this.arms[0].e.add(other); P('cue', mesh(can(0.007, 0.014, 1.3), paint('#c98a4a'), -0.01, -0.02, 0.3)); this.props.cue.children[0].rotation.x = PI / 2; P('bat', mesh(can(0.085, 0.085, 0.014), m.cap, 0, -0.12, 0.05), mesh(block(0.026, 0.1, 0.022), paint('#c98a4a'), 0, -0.01, 0.05)); this.props.bat.children[0].rotation.x = PI / 2;
    const vee = [-1, 1].map((k) => { const f = mesh(can(0.012, 0.012, 0.085), m.skin, k * 0.02, -0.06, -0.02); f.rotation.z = k * 0.3; return f; }); P('vee', ...vee);
    const left = (r, ...o) => { const g = node(0, -0.27, 0.05, this.arms[0].e); g.rotation.x = r; g.add(...o); g.visible = false; return g; }; // 左手拿的：碗和鍋子
    this.bowl = left(1.5, mesh(can(0.085, 0.05, 0.075), white, 0, 0.03, 0.03), mesh(can(0.072, 0.072, 0.01), paint('#f2b84b'), 0, 0.064, 0.03)); this.pot = left(1.27, mesh(can(0.12, 0.11, 0.12), grey, 0, 0, 0.2), mesh(can(0.105, 0.105, 0.01), paint('#ff8a4a'), 0, 0.058, 0.2), mesh(block(0.03, 0.02, 0.12), grey, 0, 0.04, 0.05));
    this.guitar = node(0.03, 0.17, 0.16, spine); this.guitar.rotation.set(0, 0, -1.02); this.guitar.visible = false; const wood = paint('#c4702e', { roughness: 0.45 }), body = mesh(G('guitar', () => mergeGeometries([[0, -0.1, 0.135, 0.9], [0, 0.09, 0.105, 0.95]].map(([x, y, r, k]) => new THREE.CylinderGeometry(r, r, 0.08, 20).rotateX(PI / 2).scale(1, k, 1).translate(x, y, 0)))), wood, 0, 0, 0, this.guitar), neck = mesh(block(0.036, 0.46, 0.024), paint('#5a3a24'), 0, 0.4, 0.03, this.guitar); mesh(can(0.04, 0.04, 0.004), m.dark, 0, 0.04, 0.043, this.guitar).rotation.x = PI / 2; mesh(block(0.055, 0.1, 0.024), paint('#5a3a24'), 0, 0.66, 0.025, this.guitar);
    this.towel = mesh(G('towel', () => new THREE.TorusGeometry(0.1, 0.034, 8, 20, PI * 1.5)), white, 0, 0.5, 0.01, spine); this.towel.rotation.set(PI / 2, 0, PI * 0.75);
    this.quilt = mesh(G('quilt', () => new THREE.CapsuleGeometry(0.3, 0.72, 6, 18)), m.quilt, 0, -0.22, 0.02, hips); this.quilt.scale.set(1.1, 1.06, 0.72);
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(6,30,34,.5)'); r.addColorStop(1, 'rgba(6,30,34,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); // 腳下的影子用一張貼圖，不用每一格都重算整棟的影子
    this.shade = new THREE.Mesh(G('shade', () => new THREE.PlaneGeometry(0.95, 0.95).rotateX(-PI / 2)), new THREE.MeshBasicMaterial({ map: stamp(g, 64), transparent: true, depthWrite: false })); this.shade.position.y = 0.014; this.shade.renderOrder = 1; this.root.add(this.shade);
    const x = this.xray = new THREE.MeshBasicMaterial({ color: '#ff5b3a', toneMapped: false, opacity: 0.55, depthFunc: THREE.GreaterDepth, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), all = []; x.visible = false; this.root.traverse((o) => { if (o.isMesh && o !== this.shade) all.push(o); }); for (const o of guest ? [] : all) { const g = new THREE.Mesh(o.geometry, x); g.raycast = () => {}; o.renderOrder = 2; g.renderOrder = 1; o.add(g); } // 真的被牆擋住的時候才打開：隔著牆看得到一個淡淡的剪影
    this.wear('day'); this.pose({ name: 'stand', t: 0 });
  }
  wear(k) { if (this.look === k) return; this.look = k; const w = { ...(WEAR[k] || WEAR.day), ...this.own?.[k] }; for (const n of ['top', 'arm', 'leg', 'foot']) this.m[n].color.set(w[n]); this.cap.visible = k === 'swim'; this.hair.visible = k !== 'swim'; }
  // now：現在的姿勢 {name, t, h}；was：上一個姿勢；q：0 還是上一個，1 已經換好
  pose(now, was, q = 1) {
    const a = full(now.name, now.t, now.h); if (was && q < 1) { const b = full(was.name, was.t, was.h), k = q * q * (3 - 2 * q); for (const n in a) { let d = a[n] - b[n]; if (n[0] === 'a') d -= Math.round(d / (2 * PI)) * 2 * PI; a[n] = b[n] + d * k; } } // 手臂轉圈的時候走最近的路
    this.hips.position.y = a.y + a.dy; this.hips.rotation.set(a.p, 0, 0); this.spine.rotation.set(a.s, 0, a.w); this.head.rotation.set(a.hx, a.hy, 0);
    for (const { a: n, e, s } of this.arms) { const k = s < 0 ? 'L' : 'R'; n.rotation.set(a['a' + k], 0, s * a['z' + k]); e.rotation.set(a['e' + k], 0, 0); }
    for (const { a: n, e, s } of this.legs) { const k = s < 0 ? 'L' : 'R'; n.rotation.set(a['l' + k], 0, s * a.o); e.rotation.set(a['k' + k], 0, 0); }
    for (const e of this.eyes) e.scale.set(this.shut ? 1.5 : 1, this.shut ? 0.3 : 1, 1); this.lying = Math.abs(a.p) > 0.8; this.top = a.y + a.dy + (Math.abs(a.p) > 0.8 ? 0.35 : 0.9 * cos(a.s)); // 頭頂高度，放對話泡泡用
  }
  shine(v) { if (this.shone === v + this.look) return; this.shone = v + this.look; for (const m of Object.values(this.m)) { m.emissive.copy(m.color); m.emissiveIntensity = v; } } // 晚上讓小人自己亮一點，背光也看得清楚
  hold(k, both = false) { for (const [n, g] of Object.entries(this.props)) g.visible = n === k || (k === 'pot' && n === 'tongs'); this.twin.visible = k === 'bell'; this.stick.visible = k === 'stick'; this.guitar.visible = k === 'guitar'; this.bowl.visible = k === 'fork'; this.pot.visible = k === 'pot'; this.towel.visible = both; }
}
