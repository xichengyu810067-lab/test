// 把平面資料變成 3D：地坪、牆、樓梯、電梯、泳池、基地與施工場景。
import * as THREE from 'three';
import { Pen, mats, surface, floorPatch, wallPatch, wall, clad, climb, panes } from './kit.js';
import { build } from './furniture.js';
import { GROUND, wallOf } from './paint.js';
import { scenery } from './scenery.js';
import { groundView, fenceView, LAWN } from './yardview.js';
import { Pipes, gearView } from './utilview.js';
import { ITEMS } from './catalog.js';
import { roomAt, spotsOf, lay } from './rooms.js';
import { FH, SLAB, TANK, TOP, frame, hasCar, partitions, skin, finishes, poolBox, aloft, doorKey, sashes } from './plan.js';

const CONC = '#c3c9c6', WALL_H = FH - SLAB, CUT = 1.15, LAP = 0.006, SHAFT = 1.9; // LAP：外牆各塊互相多疊一點，夜裡才不會從接縫漏光
const PH = 2.75, LH = 4.65; // 屋頂的樓梯間和電梯塔高度。電梯停到屋頂，上方要留 4.5 m
const rows = (fr) => [0.2, fr.nook - 0.2, fr.lift - 0.1, fr.d - 0.2]; // 柱子示意位置
export const DECK_Y = 5 * FH + TANK;

// ---------- 水 ----------
const waterShader = (side) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { t: { value: 0 }, night: { value: 0 }, h: { value: 1.2 }, w: { value: 0 }, tone: { value: new THREE.Color('#4fc3bd') }, dyed: { value: 0 } }, // w：多熱，-1 是冰的，1 是溫泉。tone：自己挑的池子顏色，dyed 是有沒有挑
  vertexShader: `varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `varying vec3 p;uniform float t,night,h,w,dyed;uniform vec3 tone;
    vec3 pick(vec3 c){float l=dot(c,vec3(.3,.59,.11));return mix(c,tone*(.42+l*.95)+vec3(max(0.,l-.72)*.9),dyed*.86);}
    vec3 warm(vec3 c){return mix(mix(c,vec3(.33,.60,.88),max(0.,-w)*.6),vec3(.60,.88,.76),max(0.,w)*.55);}
    float net(vec2 q){float v=0.,a=1.;mat2 m=mat2(.8,.6,-.6,.8);for(int i=0;i<4;i++){q=m*q*1.32+vec2(t*.16,-t*.13);v+=a*(1.-abs(sin(q.x+1.3*sin(q.y*.8+t*.35))));a*=.62;}return v;}
    void main(){
      ${side
    ? `float d=clamp((${DECK_Y.toFixed(2)}-p.y)/h,0.,1.);float c=pow(net(vec2((p.x+p.z)*1.5,p.y*.9-t*.1))*.44,5.);
      vec3 col=mix(vec3(.16,.74,.74),vec3(.02,.36,.44),d);col+=vec3(.5,.9,.85)*c*(1.-d)*.8;col=warm(pick(col))*mix(1.,1.45,night);gl_FragColor=vec4(col,.74);`
    : `float c=pow(net(p.xz*1.55)*.44,5.);vec3 col=mix(vec3(.05,.56,.62),vec3(.20,.80,.78),smoothstep(.2,1.5,net(p.xz*.5)*.6));
      col+=vec3(.75,1.,.95)*c*mix(.85,.6,night);col=warm(pick(col))*mix(1.,1.4,night);gl_FragColor=vec4(col,.84);`}
      #include <colorspace_fragment>
    }`,
});
export const water = { top: waterShader(false), side: waterShader(true) };
// 水夠熱就冒煙。一團一團往上飄、變大、變淡，全部交給顯示卡算。k：多濃
const steamShader = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { t: water.top.uniforms.t, night: water.top.uniforms.night, k: { value: 0 }, H: { value: 800 } },
  vertexShader: `attribute float seed;uniform float t,k,H;varying float a;void main(){float c=fract(t*.09+seed*7.31);vec3 p=position;p.y+=c*1.7;p.x+=sin(t*.5+seed*40.)*.2*c+c*.22;p.z+=cos(t*.4+seed*23.)*.2*c;
    vec4 m=modelViewMatrix*vec4(p,1.);a=k*smoothstep(0.,.18,c)*(1.-c)*(1.-c);gl_PointSize=projectionMatrix[1][1]*H*.5*(.6+1.3*c)/-m.z;gl_Position=projectionMatrix*m;}`,
  fragmentShader: 'varying float a;uniform float night;void main(){float s=max(0.,1.-length(gl_PointCoord-.5)*2.);gl_FragColor=vec4(mix(vec3(1.),vec3(.78,.88,.9),night),min(1.,a*s*s*1.35));\n#include <colorspace_fragment>\n}',
});
const steam = { pool: steamShader(), tub: steamShader() }, V2 = new THREE.Vector2();
function mist(w, d, n, mat) {
  const g = new THREE.BufferGeometry(), P = [], s = []; for (let i = 0; i < n; i++) { const a = (i * 0.618034) % 1, b = (i * 0.754878 + 0.37) % 1; P.push((a - 0.5) * w, 0, (b - 0.5) * d); s.push((i * 0.41421 + 0.13) % 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('seed', new THREE.Float32BufferAttribute(s, 1)); const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = 4; m.onBeforeRender = (r) => { mat.uniforms.H.value = r.getDrawingBufferSize(V2).y; }; return m;
}

export function wipe(o) { o.traverse((m) => { if (m.geometry && !m.geometry.userData.cached) m.geometry.dispose(); if (m.isLight) m.dispose?.(); }); o.removeFromParent(); }

function finishMat(S, kind) {
  if (kind === 'epoxy') return surface('noise', '#8d9a98', 0.45);
  if (kind === 'raised') return surface('tile', '#c9d2d0', 0.5);
  if (kind === 'rubber') return surface('noise', '#3b4746', 0.95);
  const [k, c, r] = { main: S.main, wet: S.wet, stone: S.stoneFloor, carpet: S.carpet }[kind];
  return surface(k, c, r ?? (k === 'wood' ? 0.6 : 0.8));
}

// 一段直梯：踏板、立板、兩側斜梁，side 那側加玻璃欄杆。dir 是往後（1）或往前（-1）走
function flight(p, S, { x, w, z, y, n, dy, go, dir, side = [] }) {
  const run = n * go, L = Math.hypot(run, n * dy), a = Math.atan2(n * dy, run) * -dir, zm = z + (dir * run) / 2, ym = y + (n * dy) / 2;
  for (let i = 0; i < n; i++) { const c = z + dir * (i + 0.5) * go; p.box(w, 0.05, go + 0.03, x, y + (i + 1) * dy - 0.05, c, S.stair); p.box(w, dy, 0.02, x, y + i * dy, c - (dir * go) / 2, S.white); }
  for (const s of [-1, 1]) p.box(0.03, 0.26, L, x + (s * w) / 2, ym - 0.22, zm, S.metal, { rx: a });
  for (const e of side) { p.box(0.012, 0.78, L, e, ym + 0.12, zm, '#fff', { rx: a, layer: 'glass' }); p.box(0.04, 0.04, L, e, ym + 0.86, zm, S.stair, { rx: a }); }
}
// 單層俯看時的樓梯口和電梯口：往下走的那段一階比一階暗，看得出是洞不是地板
function well(p, fr, S) {
  const w = 1.02, n = 10, go = 0.218, z0 = fr.nook + 0.02, xb = fr.f + 0.13 + w * 1.5 + 0.1, run = n * go, dark = '#24403f', mix = (t) => '#' + new THREE.Color(S.stair).lerp(new THREE.Color(dark), t).getHexString();
  p.box(fr.w - fr.f, 0.02, fr.stair - fr.nook, (fr.f + fr.w) / 2, -0.24, (fr.nook + fr.stair) / 2, dark); p.box(SHAFT, 0.02, SHAFT, fr.f + SHAFT / 2, -0.24, (fr.stair + fr.lift) / 2, dark); p.box(0.02, 0.24, fr.stair - fr.nook, fr.w - 0.01, -0.24, (fr.nook + fr.stair) / 2, dark);
  for (let i = 0; i < n; i++) p.box(w, 0.02, go - 0.03, xb, -0.04 - i * 0.018, z0 + (i + 0.5) * go, mix(0.12 + i * 0.075)); p.box(w * 2 + 0.1, 0.02, 0.94, xb - w / 2 - 0.05, -0.21, z0 + run + 0.49, mix(0.86));
}
// 每層樓的折返梯：往後走 10 階、轉身、往前走 10 階。cut 是單層俯看時切低的版本；hole 為 false 時（一樓）下面是地板，不畫往下的洞
function stairs(p, fr, S, cut = 0, hole = true) {
  const w = 1.02, xa = fr.f + 0.13 + w / 2, xb = xa + w + 0.1, z0 = fr.nook + 0.02, n = 10, go = 0.218, run = n * go, dy = FH / 20;
  if (cut) { for (let i = 0; (i + 1) * dy < cut; i++) p.box(w, (i + 1) * dy, go, xa, 0, z0 + (i + 0.5) * go, S.stair); if (hole) well(p, fr, S); return; }
  flight(p, S, { x: xa, w, z: z0, y: 0, n, dy, go, dir: 1, side: [xa + w / 2 - 0.02] }); flight(p, S, { x: xb, w, z: z0 + run, y: FH / 2, n, dy, go, dir: -1, side: [xb - w / 2 + 0.02] });
  p.box(w * 2 + 0.1, 0.12, 0.98, (xa + xb) / 2, FH / 2 - 0.12, z0 + run + 0.49, S.stair);
}
// 五樓上屋頂：17 階往後、平台、8 階往前，走到和泳池甲板同高的小平台，門在左手邊
function stairsTop(p, fr, S, cut = 0, half = false) { // half：單看屋頂時只畫上半段，下面墊一片深色
  const w = TOP.w, xa = fr.f + 0.1 + w / 2, xb = fr.w - 0.14 - w / 2, H = FH + TANK, dy = H / TOP.n, go = TOP.go, a = TOP.first - 1, b = TOP.n - TOP.first - 1, z0 = fr.nook - TOP.front, zm = z0 + a * go, y1 = TOP.first * dy, z2 = fr.nook + TOP.arrive, mid = (fr.f + fr.w) / 2, W = fr.w - fr.f - 0.16;
  if (cut) { for (let i = 0; (i + 1) * dy < cut; i++) p.box(w, (i + 1) * dy, go, xa, 0, z0 + (i + 0.5) * go, S.stair); well(p, fr, S); return; }
  if (half) p.box(fr.w - fr.f, 0.02, fr.stair - fr.nook, mid, FH - 0.24, (fr.nook + fr.stair) / 2, '#24403f'); else flight(p, S, { x: xa, w, z: z0, y: 0, n: a, dy, go, dir: 1, side: [xa + w / 2 - 0.02, xa - w / 2 + 0.02] }); p.box(W, 0.12, fr.stair - zm, mid, y1 - 0.12, (zm + fr.stair) / 2, S.stair);
  flight(p, S, { x: xb, w, z: zm, y: y1, n: b, dy, go, dir: -1, side: [xb - w / 2 + 0.02, xb + w / 2 - 0.02] }); p.box(W, 0.14, TOP.arrive - 0.02, mid, H - 0.14, fr.nook + TOP.arrive / 2 + 0.01, S.stair);
  const g0 = fr.f + 0.08, g1 = xb - w / 2; p.box(g1 - g0, 1.06, 0.014, (g0 + g1) / 2, H + 0.02, z2 - 0.03, '#fff', { layer: 'glass' }); p.box(g1 - g0, 0.04, 0.05, (g0 + g1) / 2, H + 1.08, z2 - 0.03, S.stair); // 平台邊的護欄
}

// 電梯井：淨空 1.6 m 見方，靠牆那側是管道間
function shaft(p, fr, S, h, y = 0, hc = h) { // hc：管道間那面牆的高度
  const x0 = fr.f + 0.1, x1 = fr.f + SHAFT - 0.1, z0 = fr.stair + 0.1, z1 = fr.lift - 0.1, m = (z0 + z1) / 2;
  for (const x of [x0, x1]) for (const z of [z0, z1]) p.box(0.07, h, 0.07, x, y, z, S.metal);
  for (const z of [z0, z1]) p.box(x1 - x0, h, 0.02, (x0 + x1) / 2, y, z, '#fff', { layer: 'glass' });
  p.box(0.02, h, z1 - z0, x1, y, m, '#fff', { layer: 'glass' });
  if (h > 2.5) { p.box(0.02, h - 2.2, z1 - z0, x0, y + 2.2, m, '#fff', { layer: 'glass' }); p.box(0.08, 0.06, z1 - z0, x0, y + 2.16, m, S.metal); for (const s of [-1, 1]) p.box(0.02, 2.14, 0.38, x0 - 0.01, y, m + s * 0.64, S.metal); p.box(0.02, 0.1, 0.06, x0 - 0.05, y + 1.2, z1 - 0.02, S.accent, { layer: 'glow' }); }
  if (hc) p.box(fr.w - fr.f - SHAFT - 0.04, hc, 0.05, (fr.f + SHAFT + fr.w - 0.04) / 2, y, z0, S.wall); // 管道間。離外牆面縮 4 公分，不然會露出一條白線
}

function slabs(p, fr, S, y1, t, holes, color, under) {
  const { w, d, f, nook, stair, lift } = fr, put = (x0, z0, x1, z1) => p.box(x1 - x0, t, z1 - z0, (x0 + x1) / 2, y1 - t, (z0 + z1) / 2, color, under ? { skin: { n: [0, -1, 0], color: under } } : {});
  if (!holes) return put(0, 0, w, d);
  put(0, 0, f, d); put(f, 0, w, nook); put(f, lift, w, d); put(f + SHAFT, stair, w, lift);
}

function treeAt(x, z, k, S, seed = 0) {
  const p = new Pen(S), g = ['#4b8a56', '#6aa864', '#3f7a4e', '#86b86a'];
  p.cyl(0.07 * k, 0.12 * k, 1.9 * k, x, 0, z, '#7a5a40');
  [[0, 2.7, 0, 1.0], [0.62, 2.3, 0.2, 0.7], [-0.55, 2.4, -0.25, 0.75], [0.1, 2.2, 0.62, 0.62], [-0.1, 3.35, -0.1, 0.66]].forEach(([a, b, c, r], i) => p.ball(r * k, x + a * k, b * k, z + c * k, g[(i + seed) % 4], { rough: 1, ry: i + seed }));
  return p.done();
}

// ---------- 一層樓 ----------
// 有人會走過去的門，門板另外掛在轉軸上，才打得開
function hang(g, S, { axis, at, open }, cut) {
  for (const o of open) if (o.swing) {
    const { end, to } = o.swing, L = o.b - o.a - 0.04, H = cut ? Math.min(2.3, cut) : 2.3, p = new Pen(S); p.box(L, H, 0.05, L / 2, 0, 0, o.color || S.door); if (H > 1.1) p.box(0.04, 0.15, 0.14, L - 0.08, 0.95, 0, '#d8d8d4', { layer: 'shiny' });
    const m = p.done(), u = end === 'b' ? o.b - 0.03 : o.a + 0.03, back = end === 'b' ? -1 : 1, shut = axis === 'x' ? (back < 0 ? Math.PI : 0) : (-back * Math.PI) / 2; if (axis === 'x') m.position.set(u, 0, at); else m.position.set(at, 0, u);
    m.rotation.y = shut; m.userData.door = { key: doorKey(axis, at, o), shut, turn: ((axis === 'x' ? -1 : 1) * back * to * Math.PI) / 2 }; g.add(m);
  }
  for (const o of open) if (o.slide) sashes(o).forEach((q, i) => { // 落地窗：一片一片，拉開的時候往隔壁那片後面推
    const w = q.b - q.a, s = o.sill, H = (cut ? Math.min(o.head, cut) : o.head) - s - 0.01, p = new Pen(S), c = S.frame || '#22302f', m0 = 0.05; p.box(w - 0.02, H, 0.014, 0, s, 0, '#ffffff', { layer: 'pane' }); for (const k of [-1, 1]) p.box(m0, H, 0.036, (k * (w - m0)) / 2, s, 0, c); p.box(w, m0, 0.034, 0, s, 0, c); if (!cut) p.box(w, m0, 0.034, 0, s + H - m0, 0, c); p.box(0.02, 0.34, 0.07, (Math.sign(q.to) * -(w - 0.16)) / 2, 0.75, 0, '#d8d8d4', { layer: 'shiny' });
    const m = p.done(), x = (q.a + q.b) / 2; m.position.set(x, 0, at + (i % 2 ? 0.022 : -0.022)); m.userData.door = { key: doorKey(axis, at, q), x, slide: q.to * 0.95 }; g.add(m);
  });
  return g;
}
// 一面牆朝 n 的那一側：哪一段屬於哪一間，貼上那一間挑的顏色
function coat({ axis, at, a, b, t = 0.14, ...c }, n, h, cut, lo, look) {
  const face = at + n * (t / 2 + 0.005), near = at + n * (t / 2 + 0.04), k = axis === 'x' ? 0 : 1, cuts = [a, b, ...[0, lo.size[k]].concat(lo.all.flatMap((r) => r.cells.flatMap((q) => [q[k], q[k + 2]]))).filter((v) => v > a && v < b)].sort((p, q) => p - q), runs = [], out = [];
  for (let i = 1; i < cuts.length; i++) { const u = cuts[i - 1], v = cuts[i]; if (v - u < 0.01) continue; const m = (u + v) / 2, p = m > 0 && m < lo.size[k] && look(axis === 'x' ? roomAt(lo, m, near) : roomAt(lo, near, m)); if (p) runs.push([u, v, p]); }
  if (runs.length) for (const [p, q, y0, y1] of panes({ a, b, h, open: c.open, cut })) for (const [u, v, paint] of runs) { const x = Math.max(p, u), z = Math.min(q, v); if (z - x > 0.004) out.push([axis, face, n, x, z, y0, y1, paint]); }
  return out;
}
const TONE = ['garage', 'ai', 'play', 'bed', 'live', 'pool'], lampOf = (S, floor, plain) => (S.lamps ? S.lamps[TONE.indexOf(floor) % S.lamps.length] : plain);
function bulbs(p, S, axis, at, a, b, y) { // 一串小燈泡，兩個鉤子之間垂一點下來
  const L = b - a, n = Math.max(2, Math.round(L / 0.24)), hook = Math.max(1, Math.round(L / 1.4)); for (let i = 0; i <= n; i++) { const u = i / n, s = (u * hook) % 1, v = a + u * L, dip = 0.17 * 4 * s * (1 - s), c = S.bulbs[i % S.bulbs.length]; p.ball(0.042, axis === 'x' ? v : at, y - dip, axis === 'x' ? at : v, c, { rough: 1, layer: 'glow' }); }
}
// 陽台上的東西。欄杆在 z = -1.38
function balcony(p, S, f) {
  const k = S.balcony, leaf = (x, y, z, r, i) => p.ball(r, x, y, z, i % 2 ? S.leaf : S.leaf2, { rough: 1, sy: 1.2 }), pot = (x, z, r, h, i) => { p.cyl(r, r * 0.75, h, x, 0, z, [S.pot, S.accent, S.white][i % 3]); leaf(x, h + r * 0.9, z, r * 1.25, i); if (i % 3 === 1) leaf(x + 0.05, h + r * 2.2, z, r * 0.9, i + 1); };
  if (!k) { p.box(f * 0.52, 0.4, 0.34, f * 0.28, 0, -1.16, S.pot); for (let i = 0; i < 11; i++) p.ball(0.17 + (i % 3) * 0.04, 0.16 + i * f * 0.049, 0.52 + (i % 2) * 0.1, -1.16 + ((i % 3) - 1) * 0.05, i % 2 ? S.leaf : S.leaf2, { rough: 1, sy: 1.2 }); }
  if (k === 'cafe') { const x = f * 0.42; p.cyl(0.32, 0.32, 0.03, x, 0.7, -0.85, S.white, { seg: 28 }); p.rod(0.025, 0.7, x, 0.35, -0.85, S.metal); p.cyl(0.18, 0.2, 0.03, x, 0, -0.85, S.metal); p.cyl(0.04, 0.03, 0.08, x - 0.1, 0.73, -0.8, S.accent); p.cyl(0.04, 0.03, 0.08, x + 0.12, 0.73, -0.92, S.accent); for (const s of [-1, 1]) { p.soft(0.4, 0.07, 0.4, x + s * 0.68, 0.42, -0.85, S.fabric2, 0.03); p.soft(0.07, 0.42, 0.38, x + s * 0.86, 0.48, -0.85, S.fabric2, 0.03, { rz: -s * 0.14 }); for (const [a, b] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) p.rod(0.014, 0.42, x + s * 0.68 + a, 0.21, -0.85 + b, S.metal); } pot(0.3, -1.1, 0.16, 0.32, 0); pot(f - 0.4, -1.1, 0.18, 0.36, 1); }
  if (k === 'wash') { for (const x of [0.25, f - 0.25]) p.rod(0.018, 1.75, x, 0.88, -0.95, S.metal); p.rod(0.01, f - 0.5, f / 2, 1.72, -0.95, '#f4f6f4', { rz: Math.PI / 2 }); const cs = ['#f4f6f4', S.accent, '#7fb6c9', S.fabric2, '#ffd23c', '#f4f6f4', '#2f7f86', S.cushion], n = Math.floor((f - 0.9) / 0.42); for (let i = 0; i < n; i++) { const x = 0.55 + i * 0.42, h = [0.62, 0.5, 0.86, 0.34, 0.5][i % 5], w = [0.34, 0.36, 0.38, 0.22, 0.36][i % 5]; p.box(w, h, 0.02, x, 1.71 - h, -0.95, cs[i % 8], { ry: ((i % 3) - 1) * 0.07 }); if (i % 5 === 1 || i % 5 === 4) for (const s of [-1, 1]) p.box(0.14, 0.14, 0.02, x + s * 0.22, 1.5, -0.95, cs[i % 8], { rz: s * 0.5 }); } p.soft(0.5, 0.26, 0.36, f * 0.7, 0, -0.55, S.pot, 0.05); }
  if (k === 'herb') for (let i = 0, n = Math.floor((f - 0.4) / 0.33); i < n; i++) { const x = 0.35 + i * 0.33; pot(x, -1.16, 0.12 + (i % 3) * 0.03, 0.24 + (i % 4) * 0.1, i); if (i % 2) pot(x + 0.1, -0.82, 0.1 + (i % 2) * 0.03, 0.2, i + 2); }
  if (k === 'duck') for (let i = 0, n = Math.floor((f - 0.3) / 0.44); i < n; i++) { const x = 0.36 + i * 0.44, z = -1.38, y = 1.07; p.ball(0.15, x, y + 0.1, z, '#ffd23c', { sy: 0.78, sx: 0.9, sz: 1.15 }); p.ball(0.095, x, y + 0.27, z - 0.07, '#ffd23c'); p.box(0.07, 0.025, 0.07, x, y + 0.24, z - 0.18, '#ff8a2e'); for (const s of [-1, 1]) p.ball(0.014, x + s * 0.045, y + 0.3, z - 0.145, '#22302f'); }
}
function makeLevel(floor, fr, S, items, side, paint = {}) {
  const L = { floor, group: new THREE.Group(), side: {}, y: 0, fr }, { w, d, f } = fr, sk = skin(floor, fr, side), lo = { ...lay(floor, fr), size: [w, d] }, own = {}; L.raw = lo.raw && !Object.keys(paint).length; // raw：還空著的樓層，只有水泥地
  for (const r of spotsOf(lo)) own[r.id] = wallOf(paint[r.id]?.w); // own：每間自己挑的牆
  const look = (r) => own[r ? r.id : 'hall'] || S.wrap, bare = !S.wrap && !Object.values(own).some(Boolean), coats = (c, ns, h, cut) => (bare ? [] : ns.flatMap((n) => coat(c, n, h, cut, lo, look))), stick = (g, list) => { if (list.length) g.add(clad(list)); return g; };
  const base = (c, ns) => { const t = (c.t || 0.14) / 2 + 0.04, x = c.axis === 'x', l = []; for (const n of ns) for (let i = 0; i < 9; i++) { const u = Math.max(0.05, c.a) + ((Math.min(lo.size[x ? 0 : 1], c.b) - Math.max(0.05, c.a)) * (i + 0.5)) / 9, v = c.at + n * t; l.push(look(x ? roomAt(lo, u, v) : roomAt(lo, v, u))?.color); } return (l.every((v) => v === l[0]) && l[0]) || S.wall; }; // 這道牆看得到的地方都刷同一色，端面和門洞也跟著
  let p = new Pen(S); slabs(p, fr, S, 0, SLAB, floor !== 'garage', CONC, S.white);
  L.slab = p.done(); if (!L.raw) for (const [r, k] of finishes(floor, fr)) L.slab.add(floorPatch(r, 0.006, finishMat(S, k), k === 'main'));
  for (const r of spotsOf(lo)) { const v = GROUND[paint[r.id]?.f]; if (v) for (const q of r.cells) L.slab.add(floorPatch(q, 0.0115, surface(v[1], v[2], v[3]), true)); } // 自己挑的地板，鋪在原本的上面
  L.finish = L.slab.children.filter((m) => m.geometry.type === 'PlaneGeometry');
  L.strings = []; L.skins = []; const string = (g, draw) => { if (!S.bulbs) return; const q = new Pen(S); draw(q); const m = q.done(); L.strings.push(m); g.add(m); }, tile = (g, list) => { if (!S.clad || !list.length) return g; const m = clad(list.map((q) => [...q, S.clad])); L.skins.push(m); g.add(m); return g; }; // strings：燈串，完工才掛。skins：外牆的磚
  // 外牆：各面各有「完整」與「切低」兩種
  const face = { front: { axis: 'x', at: -0.09, a: -0.18, b: w + 0.18, n: [0, 0, -1] }, back: { axis: 'x', at: d + 0.09, a: -0.18, b: w + 0.18, n: [0, 0, 1] }, left: { axis: 'z', at: -0.09, a: -LAP, b: d + LAP, n: [-1, 0, 0] }, right: { axis: 'z', at: w + 0.09, a: -LAP, b: d + LAP, n: [1, 0, 0] } };
  for (const [k, c] of Object.entries(face)) {
    const mk = (cut) => { const q = new Pen(S); const sh = { n: c.n, color: S.facade, corner: c.axis === 'x' && [0, w], ends: c.axis === 'z' }; wall(q, { ...c, h: WALL_H + LAP, t: 0.18, open: sk[k], color: base(c, [-c.n[0] - c.n[2]]), cut, skin: sh });
      if (!cut) { // 樓板邊
        wall(q, { ...c, y: -SLAB, h: SLAB + LAP, t: 0.18, color: S.facade, skin: sh });
        if (k === 'front') { // 右側格柵與車庫捲門
          if (floor !== 'garage') for (let i = 0; i < 15; i++) q.box(0.05, WALL_H + SLAB, 0.16, f + 0.32 + i * 0.125, -SLAB, -0.3, S.louver);
          else { if (hasCar(fr)) q.box(f - 1.44, 0.34, 0.12, (f - 1.2) / 2, 2.42, -0.2, S.louver); q.box(1.5, 0.08, 1.1, f + 0.95, 2.62, -0.65, S.louver); }
        }
      }
      const n = c.n[0] + c.n[2], out = S.clad ? { ...c, ...(c.axis === 'z' && { a: -0.18, b: d + 0.18 }), open: sk[k] } : null, face = c.at + n * 0.096; // 外牆的磚貼到轉角，連樓板那一條一起
      return tile(stick(hang(q.done(), S, { ...c, open: sk[k] }, cut), coats({ ...c, t: 0.18, open: sk[k] }, [-n], WALL_H, cut)), out ? [...panes({ ...out, h: WALL_H + LAP, cut }), ...(cut ? [] : [[out.a, out.b, -SLAB, 0]])].map(([a, b, y0, y1]) => [c.axis, face, n, a, b, y0, y1]) : []); };
    L.side[k] = { full: mk(0), cut: mk(CUT) };
  }
  const parts = partitions(floor, fr), inner = (cut) => { const q = new Pen(S); for (const c of parts) wall(q, { h: c.low || WALL_H, ...c, color: base(c, [-1, 1]), cut }); const g = q.done(), H = look(null); for (const c of parts) hang(g, S, c, cut); return stick(g, [...parts.flatMap((c) => coats(c, [-1, 1], c.low || WALL_H, cut)), ...(H ? [['x', fr.stair + 0.068, -1, f + SHAFT, w, 0, cut || WALL_H, H]] : [])]); }; // 最後那一片是電梯旁邊、管道間的牆
  L.inner = { full: inner(0), cut: inner(CUT) }; L.hinges = [L.inner, L.side.front, L.side.back].flatMap((g) => [...g.full.children, ...g.cut.children]).filter((m) => m.userData.door);
  // 樓梯與電梯井
  p = new Pen(S); stairs(p, fr, S); shaft(p, fr, S, WALL_H + SLAB); L.core = p.done();
  p = new Pen(S); stairs(p, fr, S, CUT, floor !== 'garage'); shaft(p, fr, S, CUT); L.coreCut = p.done();
  // 陽台
  p = new Pen(S);
  if (floor !== 'garage') {
    p.box(f, 0.18, 1.25, f / 2, -0.2, -0.8, S.facade); p.box(f - 0.04, 0.95, 0.02, f / 2, 0.06, -1.38, '#fff', { layer: 'glass' }); p.box(f, 0.05, 0.05, f / 2, 1.02, -1.38, S.rail); for (const x of [0.03, f - 0.03]) { p.box(0.02, 0.95, 1.15, x, 0.06, -0.82, '#fff', { layer: 'glass' }); p.box(0.05, 0.05, 1.2, x, 1.02, -0.8, S.rail); }
  }
  string(L.side.front.full, (q) => bulbs(q, S, 'x', -0.24, 0.1, w - 0.1, WALL_H + (floor === 'garage' ? -0.12 : 0.06))); if (floor !== 'garage') { string(L.group, (q) => bulbs(q, S, 'x', -1.43, 0.02, f - 0.02, 1.0)); tile(L.group, [['x', -1.431, -1, 0, f, -0.2, -0.02]]); } // 牆頂那一串跟著前面的牆：牆收起來，燈也收
  L.balcony = p.done(); p = new Pen(S); // 花台和植栽：住進去才有，毛胚和施工中不畫
  if (floor !== 'garage') balcony(p, S, f);
  L.plants = p.done();
  // 設備與家具
  L.units = new THREE.Group(); L.loose = new THREE.Group();
  // 夜間燈光
  L.lamp = new THREE.PointLight('#ffcf96', 0, 11, 1.7); L.lamp.position.set(f * 0.45, 2.95, d * 0.36); L.lamp2 = new THREE.PointLight('#ffd6a5', 0, 9, 1.7); L.lamp2.position.set(f * 0.5, 2.95, d * 0.8);
  // 結構柱梁（施工階段）
  p = new Pen(S); const conc = '#b9bfbc';
  for (const x of [0.2, f + 0.05, w - 0.2]) for (const z of rows(fr)) p.box(0.4, WALL_H, 0.4, x, 0, z, conc);
  for (const x of [0.2, f + 0.05, w - 0.2]) p.box(0.36, 0.42, d, x, WALL_H - 0.42, d / 2, conc); for (const z of rows(fr)) p.box(w, 0.42, 0.34, w / 2, WALL_H - 0.42, z, conc);
  L.frame = p.done(); L.frame.visible = false;
  // 鷹架與防塵網
  p = new Pen(S); const m0 = 1.0, mz = 1.7; for (let i = 0; i <= 7; i++) { const z = -mz + i * (d + 2 * mz) / 7; for (const x of [-m0, w + m0]) p.rod(0.03, FH, x, FH / 2, z, '#8b9694'); } for (let i = 0; i <= 4; i++) { const x = -m0 + i * (w + 2 * m0) / 4; for (const z of [-mz, d + mz]) p.rod(0.03, FH, x, FH / 2, z, '#8b9694'); }
  for (const y of [0.1, 1.8]) { for (const x of [-m0, w + m0]) { p.box(0.05, 0.05, d + 2 * mz, x, y, d / 2, '#8b9694'); p.box(0.6, 0.04, d + 2 * mz, x + (x < 0 ? 0.3 : -0.3), y, d / 2, S.wood); } for (const z of [-mz, d + mz]) p.box(w + 2 * m0, 0.05, 0.05, w / 2, y, z, '#8b9694'); }
  L.scaffold = p.done(); const net = new THREE.MeshBasicMaterial({ color: '#d7efec', transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }); L.scaffold.add(wallPatch('z', w + m0 + 0.05, -mz, d + mz, 0, FH, net), wallPatch('x', d + mz + 0.05, -m0, w + m0, 0, FH, net)); L.scaffold.visible = false;
  L.group.add(L.slab, L.inner.full, L.inner.cut, L.core, L.coreCut, L.balcony, L.plants, L.units, L.loose, L.lamp, L.lamp2, L.frame, L.scaffold); for (const s of Object.values(L.side)) L.group.add(s.full, s.cut);
  setLoose(L, items, S); return L;
}
// 後側設備陽台：有幾台機房空調，外面就掛幾台室外機。第五台開始疊第二層
function units(L, S) {
  const n = Math.min(8, L.cracs), { d, f } = L.fr; wipe(L.units); L.units = new THREE.Group(); L.group.add(L.units); if (!n) return; const p = new Pen(S), row = Math.min(4, Math.floor((f - 0.3) / 1.2)), gap = Math.min(1.35, (f - 0.3) / row);
  p.box(f, 0.18, 1.1, f / 2, -0.2, d + 0.72, S.facade); for (let i = 0; i < Math.min(n, row * 2); i++) { const x = 0.15 + gap * ((i % row) + 0.5), y = i < row ? 0 : 1.14; p.box(1.1, 1.05, 0.42, x, 0.04 + y, d + 0.62, '#e6ebe9'); p.cyl(0.36, 0.36, 0.03, x, 0.34 + y + 0.17, d + 0.84, '#46545a', { rx: Math.PI / 2, seg: 30 }); if (y) p.box(1.16, 0.05, 0.46, x, 1.11, d + 0.62, S.metal); }
  const h = n > row ? 2.6 : 1.5; for (let i = 0; i < 26; i++) p.box(0.05, h, 0.05, 0.05 + (i * (f - 0.1)) / 25, -0.02, d + 1.24, S.louver); L.units.add(...p.done().children);
}

export function spawn(i, S) {
  const g = build(i.t, S, i); g.position.set(i.x, 0, i.z); g.rotation.y = (i.r * Math.PI) / 180; g.userData.item = i; if (i.t === 'hottub') { const m = mist(1.3, 1.3, 14, steam.tub); m.position.y = 0.95; g.add(m); } return g;
}
const unload = (g) => { for (const n of g.children) for (const m of n.children) if (m.isPoints) m.geometry.dispose(); g.clear(); };
export function setLoose(L, items, S) {
  unload(L.loose); for (const i of items) L.loose.add(spawn(i, S)); const cracs = items.filter((i) => ITEMS[i.t].cool).length, hot = items.some((i) => ITEMS[i.t].kw != null); if (cracs !== L.cracs) { L.cracs = cracs; units(L, S); }
  L.hot = hot; L.lamp.color.set(lampOf(S, L.floor, hot ? '#c4fff4' : '#ffcf96')); L.lamp2.color.set(lampOf(S, L.floor, hot ? '#7df5e4' : '#ffd6a5')); // 有機櫃的樓層，燈是冷的
}

// ---------- 泳池層與屋頂 ----------
function makeRoof(fr, S, pool, items) {
  const R = { floor: 'pool', group: new THREE.Group(), side: {}, y: 5 * FH }, { w, d, f, nook, stair, lift } = fr, q = poolBox(fr, pool), wet = !!q;
  const { x0, x1, z0, z1, len, depth: dep } = q || { ...poolBox(fr, { kind: 'jet' }), z1: 0.12 }, bot = TANK - 0.12 - dep; R.pool = q; R.strings = []; R.skins = []; const tile = (g, list) => { if (S.clad) { const m = clad(list.map((q) => [...q, S.clad])); R.skins.push(m); g.add(m); } };
  let p = new Pen(S); slabs(p, fr, S, 0, SLAB, true, CONC, S.white); const conc = CONC, glaze = surface('mosaic', S.tile, 0.3), deckMat = surface('deck', S.deck, 0.75), bricks = []; for (const m of [water.top, water.side]) { m.uniforms.tone.value.set(S.tile); m.uniforms.dyed.value = S.dyed ? 1 : 0; }
  // 池體
  if (wet) p.box(x1 - x0 + 0.36, bot, len + 0.3, (x0 + x1) / 2, 0, (z0 + z1) / 2, conc);
  R.slab = p.done(); p = new Pen(S); if (wet) { p.box(0.18, TANK - 0.05, len + 0.3, x1 + 0.09, 0, (z0 + z1) / 2, conc); p.box(x1 - x0, TANK - 0.05, 0.18, (x0 + x1) / 2, 0, z1 + 0.09, conc); } R.tub = p.done();
  R.tiles = new THREE.Group();
  if (wet) {
    R.tiles.add(floorPatch([x0, z0, x1, z1], bot + 0.01, glaze), wallPatch('z', x1 - 0.005, z0, z1, bot, TANK - 0.05, glaze, true), wallPatch('x', z1 - 0.005, x0, x1, bot, TANK - 0.05, glaze, true));
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(0.16, len - 1.6), new THREE.MeshStandardMaterial({ color: '#0e4a55', roughness: 0.5 })); lane.rotation.x = -Math.PI / 2; lane.position.set((x0 + x1) / 2, bot + 0.02, (z0 + z1) / 2); lane.visible = pool.kind === 'lane'; R.tiles.add(lane);
  }
  // 甲板
  const top = TANK, deck = wet ? [[x1, 0, f, d], [x0, z1, x1, d], [f, 0, w, nook], [f, lift, w, d]] : [[x0, 0, f, d], [f, 0, w, nook], [f, lift, w, d]];
  p = new Pen(S); for (const [a, b, c, e] of deck) p.box(c - a, 0.1, e - b, (a + c) / 2, top - 0.1, (b + e) / 2, S.deck); R.deck = p.done(); for (const r of deck) R.deck.add(floorPatch(r, top + 0.004, deckMat, true));
  p = new Pen(S); p.box(x0 + 0.02, 0.1, d, x0 / 2, top - 0.1, d / 2, S.deck); if (wet) p.box(0.2, TANK - 0.1, len + 0.3, x0 - 0.1, 0, (z0 + z1) / 2, conc); R.ledge = p.done(); R.ledge.add(floorPatch([0, 0, x0, d], top + 0.004, deckMat, true));
  // 水
  const body = R.water = new THREE.Group(); p = new Pen(S);
  if (wet) {
    const surf = floorPatch([x0, z0, x1, z1], top - 0.1, water.top); surf.receiveShadow = false; surf.renderOrder = 2;
    const sideL = wallPatch('z', x0 + 0.01, z0, z1, bot, top - 0.1, water.side), sideF = wallPatch('x', z0 - 0.02, x0, x1, bot, top - 0.1, water.side, true); for (const m of [sideL, sideF]) { m.receiveShadow = false; m.renderOrder = 1; } water.side.uniforms.h.value = dep; body.add(surf, sideL, sideF);
    if (pool.kind === 'jet') { p.soft(x1 - x0 - 0.5, 0.42, 0.3, (x0 + x1) / 2, top - 0.42, z1 - 0.2, '#e9efed', 0.08); for (const s of [-1, 0, 1]) p.cyl(0.09, 0.09, 0.04, (x0 + x1) / 2 + s * 0.42, top - 0.28, z1 - 0.37, '#d9fffa', { rx: Math.PI / 2, layer: 'glow' }); }
    for (let i = 0; i < 4; i++) p.cyl(0.09, 0.09, 0.02, x1 - 0.02, bot + dep * 0.45, z0 + len * (i + 0.5) / 4, '#d9fffa', { rz: Math.PI / 2, layer: 'glow' }); for (const s of [-1, 1]) { p.rod(0.02, 0.9, x1 + 0.02, top + 0.2, z1 - 0.9 + s * 0.22, '#dfe6e4', { layer: 'shiny' }); p.rod(0.02, 0.34, x1 + 0.16, top + 0.64, z1 - 0.9 + s * 0.22, '#dfe6e4', { rz: Math.PI / 2, layer: 'shiny' }); }
  }
  if (wet) { // 熱的時候冒煙，冰的時候漂冰塊
    R.mist = mist(x1 - x0 - 0.3, len - 0.3, Math.round(16 + (x1 - x0) * len * 1.6), steam.pool); R.mist.position.set((x0 + x1) / 2, top - 0.08, (z0 + z1) / 2); const q = new Pen(S), rnd = (n) => { const v = Math.sin(n * 91.7 + 7.3) * 43758.5453; return v - Math.floor(v); };
    for (let i = 0, n = Math.round(5 + len); i < n; i++) { const s = 0.2 + rnd(i) * 0.24; q.soft(s, 0.2, s * (0.75 + rnd(i + 9) * 0.4), x0 + 0.3 + rnd(i + 3) * (x1 - x0 - 0.6), top - 0.2, z0 + 0.3 + ((i + 0.2 + rnd(i + 5) * 0.6) / n) * (len - 0.6), i % 3 ? '#eefaff' : '#d5effb', 0.05, { ry: rnd(i + 7) * 3, layer: i % 2 ? 'shiny' : 'matte' }); } R.ice = q.done(); body.add(R.mist, R.ice);
  }
  // 泳池旁的機電層：砂濾缸、泵浦、熱交換器、平衡水箱
  if (wet) { const ez = z1 + 0.55, eq = Math.max(1.2, d - z1 - 0.9); p.cyl(0.34, 0.34, 0.72, 0.75, 0.12, ez + 0.35, '#2f7f86'); p.ball(0.34, 0.75, 0.84, ez + 0.35, '#2f7f86', { sy: 0.5 }); p.box(0.55, 0.42, 0.5, 1.6, 0.08, ez + 0.3, '#3c4948'); p.cyl(0.13, 0.13, 0.42, 1.6, 0.58, ez + 0.3, '#ff5b3a', { rz: Math.PI / 2 });
  p.box(1.0, 0.95, Math.min(1.5, eq - 0.9), 0.85, 0.05, ez + 1.05 + Math.min(1.5, eq - 0.9) / 2, '#e6ebe9'); for (const [y, c] of [[0.35, '#ff5b3a'], [0.7, '#7fd9d2']]) { p.rod(0.05, 1.3, 1.15, y, z1 + 0.4, c, { rz: Math.PI / 2 }); p.rod(0.05, 0.5, 0.75, y, z1 + 0.35, c, { rx: Math.PI / 2 }); }
  p.box(0.62, 0.8, 0.34, 2.75, 0.06, ez + 0.4, '#c9d0ce', { layer: 'shiny' }); for (let i = 0; i < 9; i++) p.box(0.5, 0.012, 0.01, 2.75, 0.14 + i * 0.075, ez + 0.575, '#566463'); p.box(0.16, 0.08, 0.01, 2.75, 0.74, ez + 0.576, '#29f0c0', { layer: 'glow' }); }
  R.trim = p.done();
  // 泳池層外圍
  const face = { front: { axis: 'x', at: -0.09, a: -0.18, b: w + 0.18, n: [0, 0, -1], open: wet ? [{ a: x0, b: x1, sill: bot - 0.05, head: TANK - 0.06, kind: 'gap' }] : [] }, back: { axis: 'x', at: d + 0.09, a: -0.18, b: w + 0.18, n: [0, 0, 1] }, left: { axis: 'z', at: -0.09, a: -LAP, b: d + LAP, n: [-1, 0, 0] }, right: { axis: 'z', at: w + 0.09, a: -LAP, b: d + LAP, n: [1, 0, 0] } };
  for (const [k, c] of Object.entries(face)) { const o = new Pen(S), sh = { n: c.n, color: S.facade, corner: c.axis === 'x' && [0, w], ends: c.axis === 'z' }; wall(o, { ...c, h: TANK, t: 0.18, color: CONC, skin: { ...sh, cap: true } }); wall(o, { ...c, open: [], y: -SLAB, h: SLAB + LAP, t: 0.18, color: S.facade, skin: sh }); const g = o.done(), n = c.n[0] + c.n[2], q = c.axis === 'z' ? { a: -0.18, b: d + 0.18 } : { a: c.a, b: c.b }; tile(g, [...panes({ ...c, ...q, h: TANK }), [q.a, q.b, -SLAB, 0]].map(([a, b, y0, y1]) => [c.axis, c.at + n * 0.096, n, a, b, y0, y1])); R.side[k] = { full: g, cut: new THREE.Group() }; }
  // 欄杆：玻璃 1.2 m
  p = new Pen(S); const rail = (axis, at, a, b) => { const L = b - a, m = (a + b) / 2; if (axis === 'x') { p.box(L, 1.16, 0.02, m, top + 0.02, at, '#fff', { layer: 'glass' }); p.box(L, 0.04, 0.05, m, top + 1.18, at, S.rail); } else { p.box(0.02, 1.16, L, at, top + 0.02, m, '#fff', { layer: 'glass' }); p.box(0.05, 0.04, L, at, top + 1.18, m, S.rail); } };
  rail('x', 0, x1 + 0.1, w); rail('x', d, 0, w); rail('z', 0.02, 0, d); rail('z', w, 0, nook); rail('z', w, lift, d); rail('x', -0.02, 0, x1 + 0.1); R.rail = p.done(); if (S.bulbs) { p = new Pen(S); bulbs(p, S, 'x', -0.07, 0.05, w - 0.05, top + 1.16); bulbs(p, S, 'z', -0.03, 0.05, d - 0.05, top + 1.16); bulbs(p, S, 'x', d + 0.05, 0.05, w - 0.05, top + 1.16); R.strings.push(p.done()); R.rail.add(R.strings[0]); }
  // 屋突：矮的是樓梯間，高的是電梯塔，都只蓋到剛好夠用。泳池加它們不能超過建築面積三成
  p = new Pen(S); const wl = (c, ...n) => { const k = n[0] + n[2], y = c.y ?? top, o = c.axis === 'z' ? 0.07 : 0; wall(p, { h: PH, t: 0.14, color: S.facade, y: top, ...c, skin: { n, color: S.facade, ends: c.axis === 'z' } }); for (const [a, b, y0, y1] of panes({ h: PH, ...c, a: c.a - o, b: c.b + o })) bricks.push([c.axis, c.at + k * 0.076, k, a, b, y + y0, y + y1]); }, sx = f + SHAFT, sash = { sill: 0.1, head: 2.4, kind: 'glass' };
  wl({ axis: 'x', at: nook, a: f - 0.07, b: w + 0.02 }, 0, 0, -1); wl({ axis: 'x', at: stair, a: f, b: w }, 0, 0, 1); wl({ axis: 'z', at: w - 0.05, a: nook, b: stair, open: [{ a: nook + 0.6, b: nook + 2.4, sill: 1, head: 2.3, kind: 'block' }] }, 1, 0, 0);
  wl({ axis: 'z', at: f, a: nook, b: stair, open: [{ a: nook + 0.08, b: nook + TOP.arrive, kind: 'door', color: S.louver, head: 2.2 }, { a: nook + 1, b: stair - 0.2, ...sash }] }, -1, 0, 0); p.box(w - f + 0.3, 0.16, stair - nook + 0.15, (f + w) / 2, top + PH, (nook + stair) / 2 - 0.075, S.facade);
  wl({ axis: 'z', at: f, a: stair, b: lift, h: LH, open: [{ a: stair + 0.45, b: lift - 0.45, kind: 'gap', head: 2.2 }] }, -1, 0, 0); wl({ axis: 'z', at: sx, a: stair, b: lift, h: LH }, 1, 0, 0); wl({ axis: 'x', at: lift, a: f - 0.07, b: sx + 0.07, h: LH }, 0, 0, 1); wl({ axis: 'x', at: stair, a: f - 0.07, b: sx + 0.07, h: LH - PH, y: top + PH }, 0, 0, -1);
  p.box(SHAFT + 0.34, 0.16, SHAFT + 0.34, f + SHAFT / 2, top + LH, (stair + lift) / 2, S.facade); p.box(0.7, 0.07, 1.5, f - 0.35, top + 2.42, (stair + lift) / 2, S.louver); p.box(0.1, 0.02, 1.1, f - 0.42, top + 2.4, (stair + lift) / 2, '#ffe7c2', { layer: 'glow' }); // 電梯門口的雨遮和燈
  p.box(w - sx, 1.0, lift - stair, (sx + w) / 2, top - 0.1, (stair + lift) / 2, S.facade); p.box(w - sx + 0.08, 0.08, lift - stair, (sx + w) / 2, top + 0.98, (stair + lift) / 2, S.metal); bricks.push(['z', w + 0.006, 1, stair, lift, top - 0.1, top + 0.9], ['x', lift + 0.006, 1, sx, w, top - 0.1, top + 0.9]); R.house = p.done(); tile(R.house, bricks); // 管道間出口，只到腰高
  p = new Pen(S); p.box(0.05, 2.2, lift - stair - 0.9, f, top, (stair + lift) / 2, '#c7d0cd'); p.box(0.14, 0.15, 0.04, f, top + 0.95, lift - 0.55, '#d8d8d4', { layer: 'shiny' }); R.leaf = p.done(); R.house.add(R.leaf); // 屋頂的電梯門：過一天的時候開著
  p = new Pen(S); shaft(p, fr, S, TANK); shaft(p, fr, S, LH - 0.05, TANK, 0); R.core = p.done(); p = new Pen(S); stairsTop(p, fr, S, 0, true); R.stair = p.done(); R.stair.position.y = -FH; R.stair.visible = false;
  R.fixed = new THREE.Group(); const at = (i) => { const g = spawn(i, S); g.position.y = top; R.fixed.add(g); }; if (wet) at({ t: 'pump', x: (f + w) / 2, z: lift + 0.75, r: 0 });
  R.loose = new THREE.Group(); R.fr = fr; setRoofLoose(R, items, S);
  R.lamp = new THREE.PointLight(lampOf(S, 'pool', wet ? '#c9f4ee' : '#ffcf96'), 0, 13, 1.6); R.lamp.position.set((x0 + x1) / 2 + 0.3, top + (wet ? 0.5 : 1.8), wet ? (z0 + z1) / 2 : d * 0.4); R.lamp2 = new THREE.PointLight(lampOf(S, 'pool', '#ffcf96'), 0, 9, 1.8); R.lamp2.position.set(f - 1.2, top + 2.3, (stair + lift) / 2);
  // 施工時的柱梁
  p = new Pen(S); for (const x of [0.2, w - 0.2]) for (const z of rows(fr)) p.box(0.4, TANK, 0.4, x, 0, z, '#b9bfbc'); R.frame = p.done(); R.frame.visible = false; R.scaffold = new THREE.Group();
  p = new Pen(S); if (wet) { p.box(0.2, TANK - 0.05, len + 0.3, x0 - 0.1, 0, (z0 + z1) / 2, conc); const X = (x0 + x1) / 2; p.box(x1 - x0, TANK - 0.13 - bot, 0.05, X, bot, z0 - 0.07, '#fff', { layer: 'glass' }); p.box(x1 - x0, 0.08, 0.1, X, TANK - 0.13, z0 - 0.07, S.metal); } R.rim = p.done(); // 靠外側的混凝土池壁和臨街的玻璃，外牆蓋好以後就看不到了
  R.group.add(R.slab, R.tub, R.rim, R.tiles, R.deck, R.ledge, R.water, R.trim, R.rail, R.house, R.core, R.stair, R.fixed, R.loose, R.lamp, R.lamp2, R.frame, R.scaffold); for (const s of Object.values(R.side)) R.group.add(s.full, s.cut);
  R.group.position.y = R.y; return R;
}
const perch = (i, fr) => [TANK, TANK + PH + 0.16, TANK + LH + 0.16][aloft(i, fr)]; // 屋頂的東西放在多高
export function setRoofLoose(R, items, S) { unload(R.loose); const T = { ...S, sky: 1 }; for (const i of items) { const g = spawn(i, T); g.position.y = perch(i, R.fr); R.loose.add(g); } } // 太陽能板和水塔可以裝在樓梯間的屋頂上，水塔還能再往上，放到電梯塔頂

export function setYardLoose(site, items, S) { unload(site.loose); const T = { ...S, sky: 1 }; for (const i of items) site.loose.add(spawn(i, T)); }

// ---------- 基地 ----------
function makeSite(fr, S, { lot: lot0, area, yard: Y, items, out }) { // lot0 = {w, d, front}：右邊貼近地界，多出來的寬度都留在左邊當側院。Y：院子鋪什麼、圍什麼、什麼門。out：外牆上的電表、熱水器
  const g = new THREE.Group(), { w, d } = fr, lotW = lot0.w, lotD = lot0.d, x1 = w + 0.2, x0 = x1 - lotW, z0 = -lot0.front, z1 = z0 + lotD, y = -0.05;
  const base = (a, b, c, e, h, col, top = 0) => { const p = new Pen(S); p.box(c - a, h, e - b, (a + c) / 2, top - h, (b + e) / 2, col); return p.done(); };
  const X0 = x0 - 5.5, X1 = x1 + 5.5; g.add(base(X0, z0 - 9, X1, z1 + 2.5, 0.7, '#cfd6cf', y - 0.22));
  const grass = surface('noise', '#86ad6d', 0.95), road = surface('noise', '#68757a', 0.95), walk = surface('tile', '#c7cdc9', 0.9);
  const lane = new THREE.Group(); for (const [a, b] of [[X0 - 45, X0], [X1, X1 + 45]]) lane.add(base(a, z0 - 9, b, z0, 0.7, '#cfd6cf', y - 0.22), floorPatch([a, z0 - 2, b, z0], y - 0.17, walk), floorPatch([a, z0 - 9, b, z0 - 2], y - 0.2, road)); lane.visible = false; g.userData.lane = lane; g.add(lane); // 過一天的時候馬路往兩頭接長，垃圾車才有路可以走
  g.add(floorPatch([X0, z0, x0, z1 + 2.5], y - 0.2, grass), floorPatch([x1, z0, X1, z1 + 2.5], y - 0.2, grass), floorPatch([x0, z1, x1, z1 + 2.5], y - 0.2, grass), floorPatch([X0, z0 - 2, X1, z0], y - 0.17, walk), floorPatch([X0, z0 - 9, X1, z0 - 2], y - 0.2, road));
  g.add(groundView(fr, S, Y));
  let p = new Pen(S); for (let i = 0; i < 6; i++) p.box(1.5, 0.01, 0.12, X0 + 1.6 + i * 3.2, y - 0.2, z0 - 5.5, '#eef2ef'); p.box(X1 - X0, 0.12, 0.15, (X0 + X1) / 2, y - 0.2, z0 - 2.05, '#e3e8e5');
  g.add(p.done());
  // 庭院：成屋後才出現
  const yard = new THREE.Group(), loose = new THREE.Group(); loose.position.y = LAWN + 0.004; const fence = fenceView(fr, S, Y); yard.add(fence, gearView(out, S), loose); g.add(yard); setYardLoose({ loose }, items.yard, S);
  const lamps = [[fr.f + 0.9, 2.3, -1.3], [w / 2, 2.4, d + 1.2]].map(([a, b, c]) => { const l = new THREE.PointLight('#ffcf96', 0, 14, 1.6); l.position.set(a, b, c); l.visible = false; g.add(l); return l; }); // 只有晚上在設計院子的時候才亮
  const near = g.userData.near = new THREE.Group(), trees = new THREE.Group(); near.add(treeAt(X0 + 1.6, z0 - 1.1, 1.0, S, 0), treeAt(X0 + 2.0, z1 - 1.5, 1.5, S, 3)); trees.add(treeAt(X1 - 1.6, z0 - 1.1, 1.1, S, 2), treeAt(X1 - 1.8, z1 - 2, 1.4, S, 1), treeAt(X1 - 2.6, 5, 1.15, S, 0)); g.add(near, trees);
  // 量地的界樁與紅線
  const stake = new THREE.Group(), RED = '#e8351f'; p = new Pen(S); for (const a of [x0, x1]) for (const b of [z0, z1]) { p.box(0.09, 1.1, 0.09, a, y - 0.1, b, '#c9986a'); p.box(0.12, 0.2, 0.12, a, y + 0.84, b, RED); } for (const b of [z0, z1]) p.box(lotW, 0.08, 0.08, (x0 + x1) / 2, y + 0.7, b, RED, { layer: 'glow' }); for (const a of [x0, x1]) p.box(0.08, 0.08, lotD, a, y + 0.7, (z0 + z1) / 2, RED, { layer: 'glow' }); stake.add(p.done()); g.add(stake);
  // 施工：基礎坑、泵浦車
  const dig = new THREE.Group(); p = new Pen(S); p.box(w + 1.2, 0.04, d + 1.2, w / 2, y - 0.02, d / 2, '#9a7b5c'); dig.add(p.done()); p = new Pen(S); for (let i = 0; i < 9; i++) for (const b of [0.6, d - 0.6]) p.rod(0.015, 0.8, 0.4 + i * (w - 0.8) / 8, 0.36, b, '#8a4b32'); for (const b of rows(fr)) p.box(w, 0.35, 0.5, w / 2, y, b, '#b9bfbc'); const footing = p.done(); dig.add(footing);
  const truck = new THREE.Group(); p = new Pen(S); p.box(1.9, 0.35, 6.4, 0, 0.55, 0, '#3c4948'); p.soft(2.0, 1.7, 1.7, 0, 0.75, -2.5, '#ff6a45', 0.14); p.box(1.9, 0.6, 0.04, 0, 1.55, -3.36, '#1d2a2d'); p.soft(1.7, 1.0, 1.9, 0, 0.9, 2.1, '#f4f6f4', 0.08); for (const a of [-0.86, 0.86]) for (const b of [-2.4, 1.0, 2.1]) p.cyl(0.46, 0.46, 0.3, a, 0.2, b, '#161c1d', { rz: Math.PI / 2, seg: 26 });
  truck.add(p.done()); const arm = new THREE.Group(); p = new Pen(S); truck.add(arm);
  const boom = [[0, 1.6, -0.6], [0, 9, -2.6], [0, 17.5, 0.6], [0, 23.4, 4.6], [0, 21.4, 7.6]]; for (let i = 0; i < 4; i++) { const [, y1, a] = boom[i], [, y2, b] = boom[i + 1], dy = y2 - y1, dz = b - a; p.box(0.26 - i * 0.04, Math.hypot(dy, dz), 0.26 - i * 0.04, 0, (y1 + y2) / 2 - Math.hypot(dy, dz) / 2, (a + b) / 2, '#ff6a45', { rx: Math.atan2(dz, dy) }); } p.rod(0.06, 2.6, 0, 20.1, 7.6, '#2a3436'); arm.add(p.done()); truck.position.set(w * 0.42, y - 0.2, -7.8); dig.add(truck); g.add(dig);
  const far = area && scenery(area, S, { X0, X1, z0, z1 }); if (far) { near.visible = false; g.add(far); }
  return { group: g, yard, loose, fences: fence.userData.sides, tall: Y.W.h, lamps, stake, dig, footing, truck, arm, far, aside: { right: [trees, far?.userData.sides.right], back: [far?.userData.sides.back] }, bounds: { x0, x1, z0, z1, X0, X1 } };
}

// ---------- 整棟 ----------
export class House {
  constructor() { this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.focus = null; this.stage = 'dream'; this.progress = 1; this.cut = true; this.night = 0; this.explode = 0; this.goal = 0; this.util = new Pipes(); this.root.add(this.util.root); } // explode：格局那一步樓層現在拉開多少；goal：最後要拉到多少
  rebuild(st, S) {
    for (const o of [this.site?.group, this.roof?.group, this.car, this.pipe, ...(this.levels || []).map((l) => l.group)]) if (o) wipe(o);
    const fr = this.fr = frame(st.size, st.plans); this.S = S; this.st = st;
    this.order = ['garage', ...st.order]; this.site = makeSite(fr, S, st); this.levels = this.order.map((k) => makeLevel(k, fr, S, st.items[k], st.side, st.paint?.[k])); this.roof = makeRoof(fr, S, st.pool, st.items.pool);
    // 上屋頂的樓梯跟著「最高那一層」走，換樓層順序時整組搬過去
    let p = new Pen(S); stairsTop(p, fr, S); shaft(p, fr, S, WALL_H + SLAB); this.up = p.done(); p = new Pen(S); stairsTop(p, fr, S, CUT); shaft(p, fr, S, CUT); this.upCut = p.done();
    // 電梯車廂
    p = new Pen(S); const cx = 0; p.box(1.16, 0.06, 1.2, cx, 0, 0, S.lid); p.box(1.16, 0.06, 1.2, cx, 2.14, 0, S.lid); p.box(0.03, 2.1, 1.16, 0.56, 0.04, 0, S.cabin); p.box(1.1, 0.02, 1.1, cx, 2.11, 0, '#fff3d6', { layer: 'glow' }); for (const z of [-0.58, 0.58]) p.box(1.14, 2.08, 0.015, cx, 0.05, z, '#fff', { layer: 'glass' });
    this.car = p.done(); this.car.position.set(fr.f + SHAFT / 2, 0, (fr.stair + fr.lift) / 2);
    this.pipe = new THREE.Group(); this.makePipe(); this.root.add(this.site.group); this.body.add(this.roof.group, this.car, this.pipe, ...this.levels.map((l) => l.group)); this.climb(); this.settle(); this.show(); this.temper();
  }
  replan(floors, st) { // 改了隔間：只重蓋那幾層
    this.fr = frame(st.size, st.plans); this.st = st;
    for (const k of floors) { const i = this.order.indexOf(k), old = this.levels[i], l = makeLevel(k, this.fr, this.S, st.items[k], st.side, st.paint?.[k]); if (this.up.parent === old.group) old.group.remove(this.up, this.upCut); l.lift = old.lift; wipe(old.group); this.levels[i] = l; this.body.add(l.group); }
    this.climb(); this.settle(); this.show(); this.lights(this.night);
  }
  climb() { [...this.levels, this.roof].forEach((l, i) => { for (const g of l.skins) climb(g, i * FH); }); } // 外牆的磚一層接一層
  reorder(order) { const was = new Map(this.levels.map((l) => [l.floor, l.group.position.y])); this.order = ['garage', ...order]; this.levels = this.order.map((k) => this.levels.find((l) => l.floor === k)); this.levels.forEach((l, i) => { l.lift = was.get(l.floor) - this.baseY(i); }); this.climb(); this.settle(); this.show(); }
  setSite(st) { this.st = st; this.site.group.parent && wipe(this.site.group); this.site = makeSite(this.fr, this.S, st); this.root.add(this.site.group); this.show(); this.lights(this.night); }
  temper(w, tub) { // 水溫：顏色、煙和冰塊跟著變
    if (w != null) this.heat = [w, tub]; const [a, b] = this.heat || [28, 41], c = (v) => Math.min(1, Math.max(0, v)); water.top.uniforms.w.value = water.side.uniforms.w.value = a > 28 ? c((a - 28) / 12) : -c((22 - a) / 10); steam.pool.uniforms.k.value = c((a - 30) / 9); steam.tub.uniforms.k.value = c((b - 32) / 9); if (this.roof?.mist) { this.roof.mist.visible = a > 30; this.roof.ice.visible = a <= 12; }
  }
  setPool(pool, items) { wipe(this.roof.group); this.roof = makeRoof(this.fr, this.S, pool, items); this.body.add(this.roof.group); this.climb(); this.settle(); this.show(); this.temper(); this.lights(this.night); }
  setItems(floor, items) { if (floor === 'pool') setRoofLoose(this.roof, items, this.S); else if (floor === 'yard') setYardLoose(this.site, items, this.S); else { setLoose(this.levels.find((l) => l.floor === floor), items, this.S); this.layoutPipe(); } }
  place(id, x, z, r) { const n = this.itemNode(id); if (!n) return; n.position.x = x; n.position.z = z; n.rotation.y = (r * Math.PI) / 180; if (this.focus === 5) n.position.y = perch({ ...n.userData.item, x, z, r }, this.fr); } // 拖著走：從電梯塔頂拖下來，就跟著落到甲板上
  itemNode(id) { const l = this.level(this.focus ?? 0); return l.loose.children.find((g) => g.userData.item.id === id); }
  // 樓層一層一層落下來；q 從 0 到 1
  drop(q) { [...this.levels, this.roof].forEach((l, i) => { const t = Math.min(1, Math.max(0, q * 1.95 - i * 0.17)), e = 1 - Math.pow(1 - t, 3); l.lift = (1 - e) * (9 + i * 2); l.group.visible = l.group.visible && t > 0; }); this.settle(); }
  // 抽出某一層時，上面的樓層往上讓開
  get solo() { return this.focus === 6 ? 0 : this.focus; } // 設計院子（6）的時候，房子只留一樓那一層
  part(i, q) { if (i === 6) i = 0; [...this.levels, this.roof].forEach((l, j) => { l.lift = j > i ? q * (10 + (j - i) * 3) : 0; }); this.settle(); }
  levelOf(floor) { return floor === 'pool' ? 5 : floor === 'yard' ? 6 : this.order.indexOf(floor); }
  level(i) { return i === 6 ? this.site : i === 5 ? this.roof : this.levels[i]; }
  baseY(i) { return i * FH + i * this.explode; }
  floorY(i) { return i === 6 ? LAWN : i === 5 ? this.baseY(5) + TANK : this.baseY(i); }
  settle() { this.levels.forEach((l, i) => { l.group.position.y = this.baseY(i) + (l.lift || 0); }); this.roof.group.position.y = this.baseY(5) + (this.roof.lift || 0); this.carTo(this.carF || 0); this.layoutPipe(); }
  carTo(f) { this.carF = f; const a = Math.floor(f), y = this.floorY(a); this.car.position.y = y + (this.floorY(Math.min(5, a + 1)) - y) * (f - a); this.onCar?.(); } // 車廂記的是「幾樓」，樓層拉開時才會跟著走
  // 機房廢熱往上接到泳池：每一層有機房空調的都接上同一根立管
  makePipe() { this.tubes = []; this.balls = []; this.dots = []; this.kit = { tube: new THREE.CylinderGeometry(0.055, 0.055, 1, 12), ball: new THREE.SphereGeometry(0.06, 12, 8), dot: new THREE.SphereGeometry(0.105, 14, 10), red: new THREE.MeshStandardMaterial({ color: '#ff5b3a', roughness: 0.4, emissive: '#ff3a1a', emissiveIntensity: 0.35 }), light: new THREE.MeshBasicMaterial({ color: '#ffe1b8', toneMapped: false }) }; }
  part3(list, i, geo, mat) { return (list[i] ||= (() => { const m = new THREE.Mesh(geo, mat); this.pipe.add(m); return m; })()); }
  layoutPipe() {
    const fr = this.fr, V = (...p) => new THREE.Vector3(...p), hot = this.levels.map((l, i) => ({ y: this.baseY(i), c: l.loose.children.find((g) => ITEMS[g.userData.item.t].cool)?.position })).filter((q) => q.c); for (const l of [this.tubes, this.balls, this.dots]) for (const m of l) m.visible = false; if (!hot.length) { this.pipePath = null; return; } // 沒有機房空調就沒有管子
    const y1 = this.baseY(5) + 0.5, x = fr.f - 0.12, z2 = (this.roof.pool?.z1 ?? 6) + 0.95, rz = hot[0].c.z, K = this.kit; let t = 0, b = 0, d = 0; const list = hot.map(({ y, c }, n) => {
      const pts = [V(c.x, y + 2.06, c.z), V(c.x, y + 2.75, c.z), V(x, y + 2.75, c.z), V(x, y + 2.75, rz), V(x, y1, rz), V(x, y1, z2), V(3.06, y1, z2)], at = [0];
      for (let k = 1; k < pts.length; k++) { const D = V().subVectors(pts[k], pts[k - 1]), L = D.length(); at.push(at[k - 1] + L); if (L < 0.01 || (n && k > 3)) continue; const m = this.part3(this.tubes, t++, K.tube, K.red); m.visible = true; m.position.copy(pts[k - 1]).addScaledVector(D, 0.5); m.scale.y = L; m.quaternion.setFromUnitVectors(V(0, 1, 0), D.normalize()); const j = this.part3(this.balls, b++, K.ball, K.red); j.visible = true; j.position.copy(pts[k]); }
      const q = { pts, at, dots: [] }; for (let k = 0; k < (n ? 4 : 7); k++) { const m = this.part3(this.dots, d++, K.dot, K.light); m.visible = true; q.dots.push(m); } return q;
    });
    this.pipePath = { list, tag: [x, y1 - 1.1 - this.explode * 0.5, rz] }; this.flow(this.now || 0);
  }
  flow(t) { if (!this.pipePath) return; this.run = (this.run || 0) + Math.min(0.1, Math.max(0, t - (this.now || 0))) * 1.1 * (this.boost || 1); this.now = t; for (const { pts, at, dots } of this.pipePath.list) { const T = at[at.length - 1]; dots.forEach((m, i) => { const s = (this.run + (i * T) / dots.length) % T; let k = 1; while (k < at.length - 1 && at[k] < s) k++; m.position.lerpVectors(pts[k - 1], pts[k], (s - at[k - 1]) / (at[k] - at[k - 1] || 1)); }); } }
  // 哪些東西看得到
  show() {
    const { stage, solo: focus, progress: k } = this, bld = stage === 'build', solo = focus != null, site = this.site;
    site.group.visible = !solo || this.focus === 6 || !!this.sliding; site.stake.visible = stage === 'land'; site.group.userData.lane.visible = stage === 'live'; site.yard.visible = !bld || k > 1; site.yard.scale.y = bld ? Math.min(1, Math.max(0.02, k - 1)) : 1; site.dig.visible = bld && k < 0.96; site.footing.visible = k < 0.1; site.truck.visible = bld && k > 0.06 && k < 0.7; site.arm.scale.y = Math.min(1, Math.max(0.16, Math.floor(k * 10 + 1e-6) / 5)); // 手臂跟著正在灌漿的那一層往上升
    const all = [...this.levels, this.roof], up = (i) => k >= 0.1 + i * 0.1, test = bld && k >= 0.72 && k < 0.8 && this.pool?.kind === 'lane'; // test：放水試漏
    all.forEach((l, i) => {
      const roof = i === 5; l.group.visible = (!solo || i === focus || !!this.sliding) && (!bld || up(i)); const done = !bld || k >= 0.62 + (roof ? 0.3 : 0.05 * i);
      l.frame.visible = bld && !done; l.scaffold.visible = bld && k < 0.93; if (l.plants) l.plants.visible = (!bld || k > 1) && !l.raw; for (const m of l.strings) m.visible = !bld || k > 1; for (const x of [l.fixed, l.units, l.balcony, l.trim, l.rail]) if (x) x.visible = done && ((x !== l.fixed && x !== l.units) || !bld || (x === l.units && this.got ? this.got.ai > 0 : k > 0.97));
      if (l.finish) l.finish.forEach((m) => { m.visible = !bld || k > 0.95; });
      if (roof) { l.leaf.visible = stage !== 'live'; l.house.visible = l.core.visible = l.deck.visible = l.tiles.visible = !bld || k >= 0.8; l.water.visible = !bld || k >= 0.99 || test; l.stair.visible = focus === 5 && !this.sliding; l.tub.visible = !bld || k >= 0.8 || this.pool?.kind !== 'jet'; l.rim.visible = l.tub.visible && bld && !done; } // 試水以後才貼磚、鋪木平台
      l.loose.visible = !bld || !!this.got; l.wallsOn = done;
    });
    this.car.visible = !bld || k >= 1; this.onCar?.(); this.pipe.visible = !bld && stage !== 'util' && !solo && this.cut && !!this.roof.pool && !!this.pipePath; const cap = this.levels[4]; if (this.up.parent !== cap.group) cap.group.add(this.up, this.upCut); const open = !bld || k >= 0.8; // 屋頂還沒蓋好以前，頂樓先畫一般樓梯
    this.levels.forEach((l, i) => { const cut = focus === i, last = i === 4 && open; l.coreCut.visible = cut && !last; l.core.visible = !cut && !last; }); this.upCut.visible = focus === 4; this.up.visible = focus !== 4 && open;
    this.walls(this.eye || new THREE.Vector3(-1, 0.4, -0.4));
  }
  // 數錢的時候講到哪一樣，哪一樣就進場，家具一層一層搬。got：{ util, gear, stuff, ai } 各做到幾成；沒在數錢就是 null，全部都在。回傳有沒有整批到齊的（影子要重算）
  bring(got) {
    this.got = got; if (!this.levels) return false; let n = 0; const part = (t, i) => (i === 5 && (t.ton || t.gen) ? 'util' : t.g === ITEMS.hp_s.g || t.pv ? 'gear' : t.g === ITEMS.rack.g ? 'ai' : 'stuff');
    [...this.levels, this.roof].forEach((l, i) => { for (const g of l.loose.children) { const k = part(ITEMS[g.userData.item.t], i), q = !got ? 1 : k === 'stuff' ? got.stuff * 6.5 - i : got[k]; g.visible = q > 0; g.scale.y = q > 0 && q < 1 ? Math.max(0.02, q) : 1; if (q >= 1) n++; } });
    const was = this.here; this.here = n; return n !== was;
  }
  // 面向鏡頭的外牆自動收起來
  walls(dir) {
    this.eye = dir; const h = Math.hypot(dir.x, dir.z) || 1, n = { front: -dir.z / h, back: dir.z / h, left: -dir.x / h, right: dir.x / h }; let changed = false;
    [...this.levels, this.roof].forEach((l, i) => {
      const solo = this.solo === i; const set = (o, v) => { if (o.visible !== v) { o.visible = v; changed = true; } };
      for (const [k, s] of Object.entries(l.side)) { const hide = this.cut && n[k] > (this.peek === i && this.door !== k ? 0.2 : 0.52); set(s.full, l.wallsOn && !hide && !(solo && i < 5)); set(s.cut, l.wallsOn && solo && i < 5); if (solo && i < 5) s.cut.scale.y = n[k] > 0.3 ? 0.22 : 1; }
      const low = solo || (this.peek === i && this.cut); if (l.inner) { set(l.inner.full, l.wallsOn && !low); set(l.inner.cut, l.wallsOn && low); } if (l.ledge) set(l.ledge, l.deck.visible && !(this.cut && !solo && n.left > 0.52));
    });
    const stay = this.stage === 'land' || this.stage === 'live'; for (const [k, l] of Object.entries(this.site.aside)) for (const o of l) if (o) o.visible = stay || n[k] < 0.15; // 轉到旁邊那一帶的後面去看，大樓和車站就先讓開。選地點的時候要看的就是它，所以留著
    return changed;
  }
  lights(k) { // k：0 白天到 1 夜晚。lit：過一天的時候每層各亮多少；這時候燈的數量固定（每層前面那盞，加上跟著人走的一盞），天黑那一刻才不會頓一下
    this.night = k; const single = this.solo, lit = this.lit; for (const l of this.site.lamps) { l.visible = !lit && this.focus === 6 && k > 0.02; l.intensity = k * 17; } [...this.levels, this.roof].forEach((l, i) => { const on = lit ? (single != null && single !== i ? 0 : lit[i] * 1.25) : single == null ? 1 : single === i ? 1.2 : 0; l.lamp.intensity = k * on * (i === 5 ? 14 : 20); l.lamp2.intensity = lit ? 0 : k * on * (i === 5 ? 9 : 14); l.lamp.visible = lit ? true : k > 0.02 && on > 0; l.lamp2.visible = !lit && l.lamp.visible; });
    const warm = lit || this.cut || single != null ? 0 : k; mats.pane.emissiveIntensity = warm * 0.85; mats.pane.opacity = 0.2 + warm * 0.2;
    mats.glow.color.setScalar(0.82 + 0.5 * k); water.top.uniforms.night.value = water.side.uniforms.night.value = k; mats.blink.uniforms.gain.value = 0.9 + 0.5 * k;
  }
  tick(t) { water.top.uniforms.t.value = water.side.uniforms.t.value = t; mats.blink.uniforms.t.value = t; if (this.pipe.visible) this.flow(t); this.util.flow(Math.min(0.1, Math.max(0, t - (this.t || 0)))); this.t = t; }
}
