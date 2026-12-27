// 每件家具的 3D 造型。名稱、尺寸、價格在 catalog.js。
// 正面一律朝 +z；原點在底面中心。
import { SHAPES as TECH } from './shapes-tech.js';
import { SHAPES as DECO } from './shapes-deco.js';
import { SHAPES as FUN } from './shapes-fun.js';
import { SHAPES as REST } from './shapes-rest.js';
import { SHAPES as HOME } from './shapes-home.js';
import { SHAPES as UTIL } from './shapes-util.js';
import { SHAPES as GREEN } from './shapes-green.js';
import { SHAPES as PATIO } from './shapes-patio.js';
import { SHAPES as PARK } from './shapes-park.js';
import { SHAPES as YARD } from './shapes-yard.js';
import { Pen } from './kit.js';
import { dye } from './paint.js';
import { legs, plant, chair, screen } from './parts.js';

export const SHAPES = {
  ...HOME, ...REST, ...FUN, ...DECO, ...TECH, ...UTIL, ...GREEN, ...PATIO, ...PARK, ...YARD,
  // ---- 客廳 ----
  sofa(p, S) {
    p.soft(2.7, 0.26, 0.98, 0, 0.1, 0, S.fabric, 0.07); p.soft(2.7, 0.5, 0.24, 0, 0.3, -0.37, S.fabric, 0.09);
    for (const i of [-1, 1]) p.soft(0.2, 0.46, 0.98, i * 1.25, 0.14, 0, S.fabric, 0.07);
    for (const i of [-1, 0, 1]) p.soft(0.74, 0.16, 0.7, i * 0.76, 0.33, 0.1, S.cushion, 0.06);
    p.soft(0.42, 0.42, 0.13, -0.9, 0.46, -0.16, S.accent, 0.06, { rx: -0.25 }); p.soft(0.42, 0.42, 0.13, 0.86, 0.46, -0.16, S.fabric2, 0.06, { rx: -0.25 });
    legs(p, 2.6, 0.9, 0.1, S.wood, 0.025); },
  armchair(p, S) {
    p.soft(0.78, 0.2, 0.74, 0, 0.24, 0.02, S.fabric2, 0.08); p.soft(0.78, 0.5, 0.16, 0, 0.36, -0.32, S.fabric2, 0.07, { rx: -0.15 });
    for (const i of [-1, 1]) p.soft(0.1, 0.24, 0.7, i * 0.36, 0.36, 0, S.fabric2, 0.04); legs(p, 0.76, 0.74, 0.26, S.wood); },
  coffee(p, S) {
    p.soft(1.1, 0.05, 0.6, 0, 0.33, 0, S.stone, 0.02); p.box(0.08, 0.33, 0.5, -0.36, 0, 0, S.wood); p.box(0.08, 0.33, 0.5, 0.36, 0, 0, S.wood);
    p.box(0.26, 0.03, 0.2, 0.2, 0.38, 0.02, S.accent); p.cyl(0.05, 0.04, 0.1, -0.25, 0.38, 0.05, S.white); },
  tv(p, S) {
    p.box(2.4, 0.34, 0.4, 0, 0.12, 0, S.wood); p.box(2.36, 0.02, 0.36, 0, 0.46, 0, S.stone); screen(p, 1.9, 1.08, 0, 0.78, -0.16, '#5fc4d6');
    p.box(1.0, 0.09, 0.1, 0, 0.48, 0.02, '#1b2224'); for (const i of [-1, 1]) p.soft(0.2, 0.36, 0.2, i * 1.08, 0.48, 0, '#262d2f', 0.03); },
  lamp(p, S) {
    p.cyl(0.15, 0.16, 0.03, 0, 0, 0, S.metal); p.rod(0.014, 1.35, 0, 0.7, 0, S.metal); p.cyl(0.13, 0.19, 0.26, 0, 1.32, 0, '#ffe2b0', { layer: 'glow' }); },
  shelf(p, S) {
    p.box(1.6, 2.2, 0.03, 0, 0, -0.165, S.dark); for (const x of [-0.785, -0.27, 0.27, 0.785]) p.box(0.03, 2.2, 0.34, x, 0, 0, S.wood);
    for (let i = 0; i <= 5; i++) p.box(1.6, 0.03, 0.34, 0, i * 0.434, 0, S.wood);
    const cols = [S.white, S.accent, S.fabric, S.dark, S.stone, S.leaf];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) { let x = -0.74 + c * 0.525; const k = (r * 5 + c * 3) % 4; if (k === 3) { p.ball(0.08, x + 0.22, r * 0.434 + 0.11, 0.02, S.accent); continue; }
      for (let i = 0; i < 6 - k; i++) { const w = 0.035 + ((i * 7 + r + c) % 3) * 0.012, h = 0.22 + ((i * 5 + r * 3 + c) % 4) * 0.035; p.box(w, h, 0.2, x + w / 2, r * 0.434 + 0.03, 0.02, cols[(i + r + c * 2) % cols.length]); x += w + 0.006; } } },
  plant(p) { plant(p, 0, 0, 1); },
  rug(p, S) { p.box(3, 0.018, 2.1, 0, 0, 0, S.rug); p.box(2.8, 0.021, 1.9, 0, 0, 0, S.rug2); },

  // ---- 餐廚 ----
  outdining(p, S) {
    p.soft(1.7, 0.05, 0.9, 0, 0.71, 0, S.wood, 0.02); for (const i of [-1, 1]) p.box(0.08, 0.71, 0.6, i * 0.55, 0, 0, S.dark);
    for (const i of [-0.42, 0.42]) { chair(p, i, 0.62, Math.PI, S); chair(p, i, -0.62, 0, S); }
    p.cyl(0.16, 0.1, 0.08, 0, 0.76, 0, S.accent); },
  dining(p, S) { this.outdining(p, S); if (!S.sky) for (const i of [-0.4, 0, 0.4]) { p.rod(0.006, 1.2, i, 2.55, 0, S.metal); p.ball(0.1, i, 1.9, 0, '#ffe2b0', { layer: 'glow' }); } }, // 室內多三盞吊燈，擺在屋頂（sky）就沒有
  island(p, S) {
    p.box(2.1, 0.86, 0.72, 0, 0, -0.28, S.dark); p.soft(2.2, 0.05, 0.95, 0, 0.87, -0.2, S.stone, 0.015);
    for (const i of [-0.65, 0, 0.65]) { p.cyl(0.17, 0.17, 0.05, i, 0.66, 0.48, S.fabric2); p.rod(0.02, 0.66, i, 0.33, 0.48, S.metal); p.cyl(0.15, 0.17, 0.02, i, 0, 0.48, S.metal); }
    p.box(0.5, 0.02, 0.36, -0.6, 0.925, -0.3, '#9fb0b0', { layer: 'shiny' }); p.rod(0.014, 0.3, -0.6, 1.07, -0.52, '#cfd6d4', { layer: 'shiny' }); p.rod(0.012, 0.2, -0.6, 1.22, -0.43, '#cfd6d4', { layer: 'shiny', rx: Math.PI / 2 });
    p.cyl(0.15, 0.09, 0.09, 0.55, 0.92, -0.2, S.white); p.ball(0.05, 0.52, 1.03, -0.2, '#ff8a4c'); p.ball(0.05, 0.6, 1.03, -0.17, '#f2c14e'); },
  kitchen(p, S) {
    p.box(2.8, 0.1, 0.56, 0, 0, -0.02, '#22302f'); p.box(2.8, 0.76, 0.62, 0, 0.1, 0, S.wood); p.box(2.8, 0.04, 0.66, 0, 0.86, 0, S.stone);
    p.box(2.8, 0.52, 0.02, 0, 0.9, -0.32, S.white); p.box(1.9, 0.72, 0.34, -0.45, 1.5, -0.16, S.white); p.box(0.88, 0.5, 0.46, 0.96, 1.62, -0.1, S.metal);
    for (let i = 0; i < 4; i++) { p.box(0.012, 0.74, 0.01, -1.05 + i * 0.7, 0.11, 0.312, '#1d2a29'); } for (let i = 0; i < 3; i++) p.box(0.01, 0.7, 0.01, -0.92 + i * 0.47, 1.51, 0.012, '#c9cfcb');
    p.box(0.62, 0.012, 0.46, 0.96, 0.902, 0, '#161c1d', { layer: 'shiny' }); for (const [x, z] of [[0.82, 0.08], [1.1, -0.08]]) p.cyl(0.08, 0.08, 0.004, x, 0.915, z, '#ff6a3c', { layer: 'glow' });
    p.box(1.86, 0.02, 0.04, -0.45, 1.49, -0.02, '#fff0cf', { layer: 'glow' }); p.cyl(0.05, 0.05, 0.2, -0.5, 0.9, -0.1, S.accent); },
  fridge(p) {
    p.soft(0.9, 1.8, 0.7, 0, 0.01, 0, '#c9d0ce', 0.02, { layer: 'shiny' }); p.box(0.008, 1.78, 0.01, 0, 0.02, 0.352, '#49524f'); for (const i of [-1, 1]) p.box(0.02, 0.8, 0.03, i * 0.05, 0.6, 0.37, '#6b7471', { layer: 'shiny' }); },
  bar(p, S) { p.kx = 0.93;
    p.box(1.4, 0.92, 0.48, 0, 0, 0, S.dark); p.box(1.44, 0.04, 0.5, 0, 0.92, 0, S.stone); p.box(1.4, 0.03, 0.24, 0, 1.45, -0.12, S.wood); p.box(1.4, 0.03, 0.24, 0, 1.85, -0.12, S.wood);
    p.box(0.6, 0.7, 0.01, -0.32, 0.12, 0.245, '#f7b35c', { layer: 'glow' }); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) p.cyl(0.035, 0.035, 0.03, -0.53 + i * 0.14, 0.2 + j * 0.16, 0.25, '#3a1620', { rx: Math.PI / 2, seg: 10 });
    for (let i = 0; i < 9; i++) p.cyl(0.03, 0.035, 0.2 + (i % 3) * 0.05, -0.58 + i * 0.145, 1.48, -0.12, ['#3b7f6c', '#8a4b2a', '#c9b36a'][i % 3], { layer: 'shiny', seg: 10 }); p.cyl(0.09, 0.07, 0.24, 0.45, 0.96, 0, S.accent); },

  // ---- 臥室 ----
  bed(p, S) {
    p.box(1.96, 0.18, 2.05, 0, 0.08, 0.03, S.wood); p.soft(2.3, 1.0, 0.1, 0, 0.05, -1.02, S.fabric, 0.045); p.soft(1.84, 0.26, 2.0, 0, 0.26, 0.05, S.white, 0.09);
    p.soft(1.92, 0.2, 1.3, 0, 0.38, 0.42, S.cushion, 0.09); p.soft(1.94, 0.08, 0.5, 0, 0.53, 0.78, S.accent, 0.035);
    for (const i of [-1, 1]) { p.soft(0.72, 0.16, 0.42, i * 0.44, 0.5, -0.68, S.white, 0.07, { rx: -0.3 }); p.box(0.45, 0.4, 0.4, i * 1.25, 0.05, -0.82, S.wood); p.cyl(0.05, 0.07, 0.12, i * 1.25, 0.45, -0.82, S.metal); p.cyl(0.08, 0.13, 0.18, i * 1.25, 0.57, -0.82, '#ffd9a0', { layer: 'glow' }); } },
  wardrobe(p, S) {
    p.box(1.6, 2.4, 0.02, 0, 0, -0.29, S.dark); p.box(1.6, 0.04, 0.58, 0, 2.36, 0, S.wood); p.box(1.6, 0.08, 0.58, 0, 0, 0, S.wood); for (const x of [-0.78, 0, 0.78]) p.box(0.03, 2.4, 0.58, x, 0, 0, S.wood);
    p.box(1.54, 0.03, 0.5, 0, 0.62, 0, S.wood); p.box(1.54, 0.03, 0.5, 0, 1.95, 0, S.wood); p.box(1.5, 0.012, 0.012, 0, 1.94, 0.2, '#fff0cf', { layer: 'glow' });
    for (const k of [-0.39, 0.39]) { p.rod(0.012, 0.74, k, 1.82, 0, S.metal, { rz: Math.PI / 2 }); for (let i = 0; i < 9; i++) p.box(0.045, 0.72 + (i % 3) * 0.14, 0.4, k - 0.32 + i * 0.08, 1.06 - (i % 3) * 0.14 + 0.02, 0, [S.white, S.dark, S.fabric, S.accent, S.stone, S.fabric2][(i * (k > 0 ? 5 : 1) + (k > 0 ? 2 : 0)) % 6]); }
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) p.box(0.72, 0.24, 0.52, -0.39 + i * 0.78, 0.1 + j * 0.26, 0.02, i ? S.white : S.wood); for (let i = 0; i < 3; i++) p.soft(0.4, 0.22, 0.3, -0.5 + i * 0.5, 1.99, 0, [S.fabric, S.accent, S.white][i], 0.05); },
  dresser(p, S) {
    p.box(1.1, 0.05, 0.45, 0, 0.7, -0.22, S.wood); p.box(1.06, 0.14, 0.42, 0, 0.56, -0.22, S.white); for (const i of [-1, 1]) p.box(0.03, 0.56, 0.4, i * 0.52, 0, -0.22, S.metal);
    p.cyl(0.32, 0.32, 0.03, 0, 1.08, -0.41, '#d9ecea', { rx: Math.PI / 2, layer: 'shiny', seg: 32 }); p.cyl(0.2, 0.18, 0.08, 0, 0.4, 0.24, S.fabric2); p.rod(0.02, 0.4, 0, 0.2, 0.24, S.metal); },
  islandCloset(p, S) {
    p.box(1.16, 0.86, 0.56, 0, 0, 0, S.white); p.soft(1.2, 0.04, 0.6, 0, 0.86, 0, S.stone, 0.012); for (let i = 0; i < 3; i++) p.box(1.1, 0.008, 0.01, 0, 0.24 + i * 0.22, 0.285, S.dark); p.box(0.3, 0.05, 0.2, -0.3, 0.9, 0, S.accent); p.cyl(0.06, 0.05, 0.14, 0.35, 0.9, 0, S.leaf); },

  // ---- 衛浴（固定） ----
  tub(p, S) {
    p.soft(1.6, 0.56, 0.82, -0.05, 0.02, 0, S.ceramic, 0.26); p.soft(1.36, 0.03, 0.58, -0.05, 0.56, 0, '#7fd9d2', 0.014, { layer: 'shiny' }); p.rod(0.018, 0.9, 0.83, 0.45, 0, S.metal, { layer: 'shiny' }); p.rod(0.015, 0.24, 0.72, 0.9, 0, S.metal, { rz: Math.PI / 2, layer: 'shiny' }); },
  vanity(p, S) {
    p.box(1.6, 0.42, 0.5, 0, 0.38, 0, S.wood); p.box(1.6, 0.05, 0.54, 0, 0.8, 0, S.stone); p.box(1.5, 0.8, 0.02, 0, 1.1, -0.26, '#cfe6e3', { layer: 'shiny' }); p.box(1.5, 0.02, 0.03, 0, 1.92, -0.25, '#fff0cf', { layer: 'glow' });
    for (const i of [-0.4, 0.4]) { p.cyl(0.2, 0.15, 0.12, i, 0.85, 0.02, S.ceramic); p.rod(0.012, 0.2, i, 0.98, -0.18, S.metal, { layer: 'shiny' }); } },
  shower(p, S) {
    p.box(1.1, 0.03, 1.0, 0, 0, 0, S.stone); p.box(0.02, 2.0, 1.0, -0.54, 0.03, 0, '#fff', { layer: 'glass' }); p.box(0.6, 2.0, 0.02, -0.25, 0.03, 0.49, '#fff', { layer: 'glass' });
    p.rod(0.014, 1.2, 0.45, 1.5, -0.4, S.metal, { layer: 'shiny' }); p.cyl(0.13, 0.13, 0.02, 0.3, 2.08, -0.3, S.metal, { layer: 'shiny' }); },
  toilet(p, S) {
    p.soft(0.38, 0.4, 0.5, 0, 0, 0.08, S.ceramic, 0.14); p.soft(0.42, 0.06, 0.52, 0, 0.39, 0.08, S.ceramic, 0.028); p.soft(0.4, 0.5, 0.18, 0, 0.25, -0.24, S.ceramic, 0.05); },
  basin(p, S) {
    p.box(0.7, 0.36, 0.42, 0, 0.42, -0.02, S.wood); p.box(0.7, 0.05, 0.46, 0, 0.78, 0, S.ceramic); p.cyl(0.17, 0.12, 0.1, 0, 0.83, 0.03, S.ceramic); p.cyl(0.28, 0.28, 0.02, 0, 1.38, -0.22, '#cfe6e3', { rx: Math.PI / 2, layer: 'shiny', seg: 32 }); },
  washer(p) {
    for (const y of [0, 0.88]) { p.soft(0.62, 0.86, 0.62, 0, y, 0, '#eef1ef', 0.02); p.cyl(0.21, 0.21, 0.04, 0, y + 0.4, 0.3, '#2a3436', { rx: Math.PI / 2, layer: 'shiny', seg: 28 }); p.box(0.2, 0.04, 0.01, 0.14, y + 0.74, 0.312, '#7fe0d4', { layer: 'glow' }); } },

  // ---- 工作 ----
  desk(p, S) {
    p.soft(2.4, 0.045, 0.82, 0, 0.71, -0.38, S.wood, 0.018); for (const i of [-1, 1]) { p.box(0.07, 0.7, 0.09, i * 1.0, 0, -0.42, S.metal); p.box(0.08, 0.03, 0.7, i * 1.0, 0, -0.42, S.metal); }
    for (const [x, r] of [[-0.74, 0.32], [0, 0], [0.74, -0.32]]) { const z = -0.62 + Math.abs(x) * 0.12; p.box(0.7, 0.41, 0.03, x, 0.92, z, '#14191b', { ry: r }); p.box(0.67, 0.38, 0.012, x + Math.sin(r) * 0.018, 0.935, z + Math.cos(r) * 0.018, x ? '#2f7f86' : '#7fe6da', { layer: 'glow', ry: r }); p.rod(0.02, 0.22, x, 0.86, z - 0.03, '#2b3335'); }
    p.box(0.44, 0.02, 0.14, 0, 0.757, -0.2, '#20282a'); p.box(0.07, 0.025, 0.11, 0.36, 0.757, -0.2, S.white); p.box(0.22, 0.46, 0.46, 1.0, 0.09, -0.36, '#1b2224');
    p.soft(0.5, 0.09, 0.48, 0, 0.44, 0.36, S.dark, 0.04); p.soft(0.48, 0.62, 0.08, 0, 0.56, 0.6, S.dark, 0.035, { rx: 0.14 }); p.rod(0.03, 0.36, 0, 0.26, 0.36, S.metal); for (let i = 0; i < 5; i++) p.rod(0.016, 0.3, Math.cos(i * 1.257) * 0.14, 0.06, 0.36 + Math.sin(i * 1.257) * 0.14, S.metal, { rz: Math.PI / 2, ry: -i * 1.257 }); },
  board(p, S) {
    p.box(1.8, 1.05, 0.03, 0, 0.8, 0, '#f6faf9'); p.box(1.84, 0.03, 0.05, 0, 0.78, 0, S.metal); p.box(1.84, 0.03, 0.05, 0, 1.85, 0, S.metal); for (const i of [-1, 1]) { p.box(0.04, 1.86, 0.04, i * 0.9, 0.04, 0, S.metal); p.box(0.05, 0.04, 0.5, i * 0.9, 0.02, 0, S.metal); }
    for (const [x, y, w, c] of [[-0.55, 1.55, 0.4, '#1f8f88'], [-0.5, 1.42, 0.5, '#22302f'], [-0.6, 1.3, 0.3, '#22302f'], [0.4, 1.5, 0.5, '#ff5b3a'], [0.4, 1.12, 0.6, '#22302f']]) p.box(w, 0.022, 0.006, x, y, 0.018, c); p.box(0.34, 0.24, 0.005, 0.35, 1.2, 0.017, '#bfe9e4'); },
  bench(p, S) {
    p.box(1.6, 0.05, 0.7, 0, 0.85, 0, S.wood); legs(p, 1.56, 0.66, 0.85, S.metal, 0.025); p.box(1.6, 0.55, 0.03, 0, 0.95, -0.33, '#5b6a69'); for (let i = 0; i < 6; i++) p.box(0.05, 0.2 + (i % 2) * 0.08, 0.02, -0.6 + i * 0.24, 1.08, -0.3, ['#ff5b3a', '#d8dedc', '#22302f'][i % 3]);
    p.box(0.44, 0.09, 0.6, -0.3, 0.9, 0, '#20282a'); for (let i = 0; i < 4; i++) p.box(0.06, 0.03, 0.3, -0.42 + i * 0.09, 0.985, 0, '#2f8f7f'); p.box(1.5, 0.3, 0.5, 0, 0.12, 0, '#3c4948'); },
  printer(p, S) {
    p.box(0.56, 0.7, 0.54, 0, 0, 0, S.wood); p.box(0.46, 0.5, 0.44, 0, 0.72, 0, '#fff', { layer: 'glass' }); for (const i of [-1, 1]) for (const j of [-1, 1]) p.box(0.03, 0.54, 0.03, i * 0.22, 0.7, j * 0.21, '#1b2224'); p.box(0.48, 0.05, 0.46, 0, 1.22, 0, '#1b2224'); p.cyl(0.06, 0.09, 0.14, 0, 0.78, 0, S.accent); p.box(0.3, 0.01, 0.3, 0, 0.76, 0, '#41504f'); },
  meet(p, S) {
    p.cyl(0.46, 0.46, 0.04, 0, 0.7, 0, S.wood, { seg: 36 }); p.cyl(0.04, 0.05, 0.7, 0, 0, 0, S.metal); p.cyl(0.26, 0.28, 0.03, 0, 0, 0, S.metal); chair(p, 0, 0.62, Math.PI, S); chair(p, -0.55, -0.32, Math.PI / 3, S); chair(p, 0.55, -0.32, -Math.PI / 3, S); p.cyl(0.05, 0.04, 0.09, 0.15, 0.74, 0.05, S.white); },
  coffeebar(p, S) { p.kx = 0.866;
    p.box(1.5, 0.86, 0.52, 0, 0, 0, S.dark); p.box(1.54, 0.04, 0.55, 0, 0.86, 0, S.stone); p.box(1.5, 0.03, 0.22, 0, 1.5, -0.15, S.wood); p.soft(0.36, 0.36, 0.36, -0.42, 0.9, 0, '#c9d0ce', 0.04, { layer: 'shiny' }); p.cyl(0.07, 0.07, 0.3, 0, 0.9, -0.05, '#22302f');
    for (let i = 0; i < 6; i++) p.cyl(0.04, 0.032, 0.08, 0.1 + (i % 3) * 0.12, 1.53, -0.15 + (i > 2 ? 0.08 : 0), i % 2 ? S.white : S.accent); p.cyl(0.05, 0.05, 0.14, 0.52, 0.9, 0, S.leaf); },

  // ---- 機房（機櫃在 shapes-tech.js） ----
  crac(p) {
    p.box(0.6, 2.05, 1.06, 0, 0.03, 0, '#dfe5e3'); for (let i = 0; i < 26; i++) p.box(0.5, 0.02, 0.012, 0, 0.16 + i * 0.058, 0.537, '#8a9896'); p.box(0.26, 0.14, 0.012, 0, 1.78, 0.538, '#6fe3ff', { layer: 'glow' }); },
  cdu(p) { // 冷水（藍）進去、熱水（珊瑚色）出來
    p.box(0.6, 2.0, 1.06, 0, 0.03, 0, '#22323a'); p.box(0.5, 0.62, 0.012, 0, 1.2, 0.537, '#101a1f', { layer: 'shiny' }); for (let i = 0; i < 5; i++) p.box(0.06, 0.12 + (i % 3) * 0.09, 0.014, -0.16 + i * 0.08, 1.3, 0.545, i % 2 ? '#29f0c0' : '#6fe3ff', { layer: 'glow' }); p.box(0.4, 0.03, 0.014, 0, 1.7, 0.545, '#ffd98a', { layer: 'glow' });
    for (const [x, c] of [[-0.15, '#3aa9e0'], [0.15, '#ff5b3a']]) { p.cyl(0.055, 0.055, 0.95, x, 0.12, 0.58, c); p.ball(0.075, x, 1.09, 0.56, c); p.ball(0.075, x, 0.12, 0.56, c); p.cyl(0.05, 0.05, 0.34, x, 2.02, -0.2, c); p.cyl(0.07, 0.07, 0.03, x, 0.62, 0.6, '#e6ebe9', { rx: Math.PI / 2, seg: 20 }); } },
  ups(p) {
    for (const [x, c] of [[-0.33, '#2a3436'], [0.33, '#33403f']]) { p.box(0.62, 1.86, 0.76, x, 0.02, 0, c); for (let i = 0; i < 9; i++) p.box(0.46, 0.02, 0.012, x, 0.18 + i * 0.09, 0.385, '#566463'); p.box(0.2, 0.12, 0.012, x, 1.42, 0.386, x < 0 ? '#29f0c0' : '#6fe3ff', { layer: 'glow' }); } },
  gas(p) { p.cyl(0.15, 0.15, 1.25, 0, 0.02, 0, '#d8402b'); p.ball(0.15, 0, 1.27, 0, '#d8402b'); p.cyl(0.04, 0.05, 0.16, 0, 1.36, 0, '#c9b36a', { layer: 'shiny' }); },
  panel(p) { p.box(0.78, 1.5, 0.22, 0, 0.35, 0, '#aeb9b6'); p.box(0.72, 1.44, 0.01, 0, 0.38, 0.112, '#c6cfcc'); for (let i = 0; i < 3; i++) p.box(0.04, 0.04, 0.02, -0.2 + i * 0.12, 1.6, 0.12, ['#ff5b3a', '#f2c14e', '#29f0c0'][i], { layer: 'glow' }); },

  // ---- 影音 ----
  cinema(p) {
    p.box(2.7, 1.52, 0.04, 0, 0.72, -0.18, '#14191b'); p.box(2.6, 1.42, 0.01, 0, 0.77, -0.155, '#3f8fb0', { layer: 'glow' }); p.box(2.6, 0.5, 0.012, 0, 0.77, -0.152, '#f39a5b', { layer: 'glow' }); p.cyl(0.2, 0.2, 0.012, 0.4, 1.42, -0.15, '#ffe9b8', { layer: 'glow', rx: Math.PI / 2, seg: 30 });
    for (const i of [-1, 1]) { p.soft(0.3, 1.15, 0.36, i * 1.54, 0, 0, '#20282a', 0.03); for (const y of [0.35, 0.7]) p.cyl(0.1, 0.1, 0.03, i * 1.54, y, 0.18, '#46545a', { rx: Math.PI / 2 }); p.cyl(0.04, 0.04, 0.03, i * 1.54, 0.95, 0.18, '#7c8a90', { rx: Math.PI / 2 }); } p.soft(0.5, 0.5, 0.42, 0, 0, 0, '#20282a', 0.03); },
  recliner(p, S) {
    p.box(0.6, 0.13, 0.62, 0, 0, -0.02, '#22302f'); p.soft(0.92, 0.3, 0.8, 0, 0.12, 0, S.leather, 0.08); p.soft(0.62, 0.8, 0.2, 0, 0.32, -0.34, S.leather, 0.09, { rx: -0.22 }); for (const i of [-1, 1]) p.soft(0.17, 0.5, 0.86, i * 0.385, 0.1, 0, S.leather, 0.07); p.soft(0.6, 0.12, 0.42, 0, 0.3, 0.38, S.leather, 0.055, { rx: 0.22 }); },
  sofabed(p, S) {
    p.soft(2.0, 0.26, 0.92, 0, 0.1, 0, S.fabric2, 0.06); p.soft(2.0, 0.44, 0.2, 0, 0.34, -0.34, S.fabric2, 0.08); p.soft(0.5, 0.34, 0.12, -0.65, 0.4, -0.18, S.white, 0.05, { rx: -0.25 }); p.soft(0.5, 0.34, 0.12, 0.65, 0.4, -0.18, S.accent, 0.05, { rx: -0.25 }); legs(p, 1.9, 0.85, 0.1, S.wood); },
  piano(p, S) {
    p.box(1.4, 0.16, 0.38, 0, 0.66, -0.24, '#1d2527', { layer: 'shiny' }); p.box(1.3, 0.02, 0.15, 0, 0.805, -0.13, '#f7f7f2'); for (let i = 0; i < 24; i++) if (i % 7 !== 2 && i % 7 !== 6) p.box(0.018, 0.015, 0.09, -0.62 + i * 0.054, 0.825, -0.16, '#101516'); p.box(1.36, 0.6, 0.03, 0, 0.06, -0.38, '#1d2527'); for (const i of [-1, 1]) p.box(0.05, 0.66, 0.34, i * 0.66, 0, -0.24, '#1d2527'); p.soft(0.7, 0.08, 0.32, 0, 0.44, 0.28, S.leather, 0.03); legs(p, 0.68, 0.34, 0.44, '#1d2527'); },
  arcade(p, S) {
    p.prism([[-0.38, 0], [0.34, 0], [0.34, 0.86], [0.38, 0.95], [0.02, 1.08], [-0.06, 1.55], [0.2, 1.66], [0.2, 1.8], [-0.38, 1.8]], 0.64, S.accent); p.box(0.54, 0.44, 0.02, 0, 1.1, 0.02, '#7fe6da', { layer: 'glow', rx: -0.18 }); p.box(0.58, 0.1, 0.02, 0, 1.68, 0.21, '#ffe9b8', { layer: 'glow' }); p.rod(0.012, 0.1, -0.14, 1.08, 0.2, '#101516'); p.ball(0.03, -0.14, 1.14, 0.2, '#101516'); for (let i = 0; i < 3; i++) p.cyl(0.025, 0.025, 0.02, 0.04 + i * 0.08, 1.03, 0.2, ['#f2c14e', '#ffffff', '#29f0c0'][i]); },

  // ---- 健身 ----
  treadmill(p) {
    p.box(0.8, 0.16, 1.7, 0, 0.02, -0.05, '#2a3436'); p.box(0.52, 0.02, 1.5, 0, 0.18, -0.08, '#0f1415'); for (const i of [-1, 1]) p.box(0.06, 1.15, 0.08, i * 0.38, 0.12, 0.66, '#3c4948', { rx: 0.1 }); p.box(0.8, 0.3, 0.05, 0, 1.12, 0.76, '#1b2224', { rx: -0.35 }); p.box(0.5, 0.2, 0.01, 0, 1.17, 0.725, '#7fe6da', { layer: 'glow', rx: -0.35 }); for (const i of [-1, 1]) p.box(0.04, 0.04, 0.5, i * 0.38, 0.98, 0.45, '#3c4948'); },
  powerrack(p, S) {
    for (const i of [-1, 1]) for (const j of [-1, 1]) p.box(0.07, 2.2, 0.07, i * 0.58, 0, j * 0.6 - 0.12, '#2a3436'); for (const j of [-1, 1]) p.box(1.23, 0.07, 0.07, 0, 2.13, j * 0.6 - 0.12, '#2a3436'); for (const i of [-1, 1]) { p.box(0.07, 0.07, 1.2, i * 0.58, 2.13, -0.12, '#2a3436'); p.box(0.07, 0.07, 1.2, i * 0.58, 0, -0.12, '#2a3436'); }
    p.rod(0.014, 1.5, 0, 1.12, 0.54, '#d8dedc', { rz: Math.PI / 2, layer: 'shiny' }); for (const i of [-1, 1]) { p.cyl(0.21, 0.21, 0.05, i * 0.68, 1.095, 0.54, '#1b2224', { rz: Math.PI / 2, seg: 28 }); p.cyl(0.16, 0.16, 0.04, i * 0.72, 1.1, 0.54, S.accent, { rz: Math.PI / 2, seg: 28 }); } p.soft(0.3, 0.09, 1.15, 0, 0.42, -0.12, '#22302f', 0.035); p.box(0.08, 0.42, 0.8, 0, 0, -0.12, '#3c4948'); },
  dumbbell(p, S) {
    for (const i of [-1, 1]) p.box(0.06, 0.86, 0.44, i * 0.6, 0, 0, '#3c4948'); for (const [k, y] of [[0, 0.24], [1, 0.62]]) { p.box(1.2, 0.05, 0.3, 0, y, 0, '#3c4948'); for (let i = 0; i < 5; i++) { const x = -0.46 + i * 0.23, r = 0.06 + k * 0.012; for (const j of [-1, 1]) p.cyl(r, r, 0.09, x, y + 0.06, j * 0.1, i === 2 ? S.accent : '#1b2224', { rx: Math.PI / 2, seg: 8 }); p.rod(0.014, 0.2, x, y + 0.1, 0, '#cfd6d4', { rx: Math.PI / 2 }); } } },
  mat(p, S) { p.box(0.66, 0.02, 1.76, 0, 0, 0, S.accent); },

  // ---- 車庫玄關 ----
  car(p, S) {
    p.prism([[-2.1, 0.3], [2.08, 0.3], [2.14, 0.62], [1.95, 0.82], [1.1, 0.95], [-1.95, 1.0], [-2.12, 0.8]], 1.72, S.car, { bevel: 0.05, layer: 'shiny' }); p.prism([[-1.85, 0.98], [1.12, 0.93], [0.42, 1.44], [-1.05, 1.47]], 1.42, '#1d2a2d', { bevel: 0.05, layer: 'shiny' }); p.prism([[-0.98, 1.46], [0.34, 1.44], [0.28, 1.535], [-0.93, 1.56]], 1.36, S.car, { layer: 'shiny' });
    for (const x of [-0.84, 0.84]) for (const z of [-1.28, 1.32]) { p.cyl(0.33, 0.33, 0.2, x, 0.23, z, '#12181a', { rz: Math.PI / 2, seg: 28 }); p.cyl(0.2, 0.2, 0.215, x, 0.225, z, '#b9c3c0', { rz: Math.PI / 2, seg: 20, layer: 'shiny' }); }
    p.box(1.5, 0.05, 0.03, 0, 0.7, 2.13, '#f4fffd', { layer: 'glow' }); p.box(1.5, 0.05, 0.03, 0, 0.82, -2.16, '#ff4a38', { layer: 'glow' }); },
  charger(p) { p.soft(0.28, 0.42, 0.12, 0, 0.95, 0, '#f3f6f5', 0.03); p.box(0.16, 0.03, 0.01, 0, 1.24, 0.062, '#29f0c0', { layer: 'glow' }); p.rod(0.014, 0.6, 0.08, 0.66, 0.04, '#1b2224'); },
  toolcab(p, S) { p.box(1.5, 0.9, 0.44, 0, 0, 0, '#3c4948'); p.box(1.5, 0.04, 0.45, 0, 0.9, 0, S.wood); p.box(1.5, 0.9, 0.03, 0, 1.0, -0.2, '#5b6a69'); for (let i = 0; i < 7; i++) p.box(0.05, 0.24 + (i % 3) * 0.1, 0.02, -0.6 + i * 0.2, 1.2, -0.17, [S.accent, '#d8dedc', '#22302f'][i % 3]); for (let i = 0; i < 4; i++) p.box(0.35, 0.02, 0.01, -0.56 + i * 0.37, 0.7, 0.225, '#cfd6d4', { layer: 'shiny' }); },
  bike(p, S) {
    for (const z of [-0.5, 0.5]) { for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; p.rod(0.014, 0.115, 0, 0.35 + Math.sin(a) * 0.34, z + Math.cos(a) * 0.34, '#161c1d', { rx: -a }); } p.rod(0.03, 0.08, 0, 0.35, z, '#b9c3c0', { rz: Math.PI / 2 }); }
    for (const [y1, z1, y2, z2] of [[0.35, -0.5, 0.32, -0.08], [0.32, -0.08, 0.86, -0.22], [0.8, -0.2, 0.84, 0.32], [0.32, -0.08, 0.76, 0.36], [0.35, 0.5, 0.92, 0.32], [0.35, -0.5, 0.78, -0.2]]) { const dy = y2 - y1, dz = z2 - z1; p.rod(0.018, Math.hypot(dy, dz), 0, (y1 + y2) / 2, (z1 + z2) / 2, S.accent, { rx: Math.atan2(dz, dy) }); } p.box(0.12, 0.05, 0.24, 0, 0.9, -0.24, '#161c1d'); p.rod(0.014, 0.42, 0, 0.96, 0.36, '#161c1d', { rz: Math.PI / 2 }); },
  shoes(p, S) { p.kx = 0.75; p.box(1.6, 0.9, 0.38, 0, 0.12, 0, S.wood); p.box(1.6, 0.92, 0.38, 0, 1.36, 0, S.wood); p.box(1.6, 0.02, 0.36, 0, 1.345, 0, '#fff0cf', { layer: 'glow' }); p.box(1.6, 0.34, 0.02, 0, 1.02, -0.18, S.stone); for (let i = 1; i < 4; i++) for (const y of [0.13, 1.37]) p.box(0.01, 0.88, 0.01, -0.8 + i * 0.4, y, 0.192, S.dark); p.cyl(0.07, 0.05, 0.05, 0.4, 1.02, 0, S.accent); p.cyl(0.05, 0.06, 0.18, -0.4, 1.02, 0, S.leaf); },
  stool(p, S) { p.soft(0.9, 0.1, 0.38, 0, 0.35, 0, S.fabric2, 0.04); for (const i of [-1, 1]) p.box(0.04, 0.36, 0.32, i * 0.38, 0, 0, S.wood); },

  // ---- 屋頂 ----
  lounger(p, S) { p.box(0.68, 0.05, 1.25, 0, 0.28, 0.28, S.wood); p.soft(0.64, 0.08, 1.22, 0, 0.33, 0.28, S.white, 0.035); p.soft(0.64, 0.08, 0.72, 0, 0.5, -0.6, S.white, 0.035, { rx: 0.62 }); p.soft(0.4, 0.09, 0.2, 0, 0.7, -0.76, S.accent, 0.04, { rx: 0.62 }); legs(p, 0.68, 1.7, 0.3, S.metal); },
  umbrella(p, S) { p.cyl(0.26, 0.28, 0.08, 0, 0, 0, S.stone); p.rod(0.025, 2.4, 0, 1.2, 0, S.metal); p.cyl(0.04, 1.35, 0.42, 0, 2.08, 0, S.accent, { seg: 8 }); },
  hottub(p, S) { p.soft(2.1, 0.86, 2.1, 0, 0, 0, S.wood, 0.08); p.soft(2.12, 0.08, 2.12, 0, 0.84, 0, '#e9efed', 0.04); p.soft(1.62, 0.03, 1.62, 0, 0.9, 0, '#5fd3cb', 0.3, { layer: 'glow' }); for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) p.soft(0.4, 0.07, 0.16, x, 0.92, z * 1.52, '#33413f', 0.03, { ry: 0 }); },
  bbq(p, S) { p.box(1.5, 0.86, 0.62, 0, 0, 0, S.dark); p.box(1.52, 0.05, 0.65, 0, 0.86, 0, S.stone); p.soft(0.66, 0.26, 0.5, -0.3, 0.9, 0, '#2a3436', 0.1, { layer: 'shiny' }); p.rod(0.014, 0.5, -0.3, 1.05, 0.28, '#d8dedc', { rz: Math.PI / 2, layer: 'shiny' }); p.cyl(0.14, 0.09, 0.07, 0.42, 0.91, 0, S.white); },
  outsofa(p, S) { legs(p, 1.88, 0.84, 0.09, S.wood, 0.03); p.box(1.9, 0.22, 0.86, 0, 0.08, 0, S.wood); p.soft(1.8, 0.16, 0.76, 0, 0.3, 0.03, S.white, 0.06); p.soft(1.8, 0.4, 0.18, 0, 0.36, -0.33, S.white, 0.07); p.soft(0.42, 0.36, 0.12, -0.6, 0.44, -0.16, S.accent, 0.05, { rx: -0.2 }); },
  planter(p, S) { p.box(1.6, 0.42, 0.42, 0, 0, 0, S.pot); for (let i = 0; i < 9; i++) p.ball(0.16 + (i % 3) * 0.03, -0.6 + i * 0.15, 0.54 + (i % 2) * 0.09, ((i % 3) - 1) * 0.03, i % 2 ? S.leaf : S.leaf2, { rough: 1, sy: 1.25 }); },
  outshower(p, S) { p.box(0.9, 0.04, 0.9, 0, 0, 0, S.stone); p.rod(0.025, 2.1, 0, 1.05, -0.36, S.metal, { layer: 'shiny' }); p.cyl(0.13, 0.13, 0.03, 0, 2.05, -0.12, S.metal, { layer: 'shiny' }); p.rod(0.014, 0.3, 0, 2.08, -0.24, S.metal, { rx: Math.PI / 2, layer: 'shiny' }); },
  pump(p) { p.box(2.0, 0.08, 1.0, 0, 0, 0, '#aeb9b6'); p.cyl(0.32, 0.32, 0.8, -0.6, 0.12, 0, '#2f7f86'); p.ball(0.32, -0.6, 0.92, 0, '#2f7f86', { sy: 0.5 }); p.box(0.8, 1.0, 0.7, 0.45, 0.1, 0, '#e6ebe9'); p.cyl(0.27, 0.27, 0.02, 0.45, 0.32, 0.36, '#566463', { rx: Math.PI / 2, seg: 28 }); p.rod(0.045, 0.7, -0.1, 0.3, 0.25, '#ff5b3a', { rz: Math.PI / 2 }); p.rod(0.045, 0.7, -0.1, 0.2, -0.2, '#7fd9d2', { rz: Math.PI / 2 }); },
};

const geo = new Map(), KEEP = 260; // KEEP：最多留幾份。一直試顏色的時候，最久沒用到的先丟掉
export function build(type, S, i = {}) { // 同款同風格同顏色只算一次
  const key = `${type}|${S.id}|${i.c || ''}|${i.c2 || ''}|${S.sky ? 1 : ''}`;
  if (!geo.has(key)) { const T = i.c || i.c2 ? dye({ ...i, t: type }, S) : S, p = new Pen(T); SHAPES[type](p, T); const g = p.done(); g.traverse((m) => { if (m.geometry) m.geometry.userData.cached = true; }); geo.set(key, g); if (geo.size > KEEP) { const [old, o] = geo.entries().next().value; geo.delete(old); o.traverse((m) => m.geometry?.dispose()); } }
  const g = geo.get(key); geo.delete(key); geo.set(key, g); return g.clone();
}
