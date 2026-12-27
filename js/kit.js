// 零件庫：把方塊、圓柱、圓角塊組成家具，再合併成少數幾個網格。單位：公尺。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { drawOn, METRES } from './patterns.js';

// ---------- 共用材質 ----------
export const mats = {
  matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 }),
  shiny: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.35 }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  glass: new THREE.MeshStandardMaterial({ color: 0xcfeeea, transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide }),
  pane: new THREE.MeshStandardMaterial({ color: 0xcfeeea, emissive: 0xffa95a, emissiveIntensity: 0, transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide }), // 窗戶：跟玻璃一樣，只是夜裡會透出屋裡的光
  blink: new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, gain: { value: 1 } },
    vertexShader: 'attribute vec3 color;attribute float phase;varying vec3 c;uniform float t;void main(){float b=step(.22,fract(sin(phase*91.7+floor(t*(1.2+phase*3.)+phase*7.)*12.9898)*43758.5453));c=color*(.28+.95*b);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 c;uniform float gain;void main(){gl_FragColor=vec4(c*gain,1.);\n#include <colorspace_fragment>\n}',
  }),
};

// ---------- 每一層自己的光 ----------
// 樓板擋得住光：過一天的時候（own = 1），一盞燈只照得到自己那一層。螢幕和燈泡也能一層一層調暗（storey）
export const storey = { value: [1, 1, 1, 1, 1, 1] }, own = { value: 0 }; const RISE = 3.4;
const LIGHT = 'getPointLightInfo( pointLight, geometryPosition, directLight );', LOOP = THREE.ShaderChunk.lights_fragment_begin.replace(LIGHT, `${LIGHT} { float up = dot( pointLight.position - geometryPosition, viewMatrix[ 1 ].xyz ), roof = step( 0.05, abs( pointLight.decay - 1.7 ) ); directLight.color *= mix( 1.0, step( - 0.45 - 9.0 * roof, up ) * step( up, 3.05 + 0.8 * roof ), own ); }`); // 屋頂的燈 decay 不是 1.7，往上不設限
export function walled(m) { m.onBeforeCompile = (s) => { s.uniforms.own = own; s.fragmentShader = 'uniform float own;\n' + s.fragmentShader.replace('#include <lights_fragment_begin>', LOOP); }; m.customProgramCacheKey = () => 'walled'; return m; }
walled(mats.matte); walled(mats.shiny);
mats.glow.onBeforeCompile = (s) => {
  s.uniforms.storey = storey; s.vertexShader = 'varying float vRise;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvRise = ( modelMatrix * vec4( transformed, 1.0 ) ).y;');
  s.fragmentShader = 'varying float vRise;\nuniform float storey[ 6 ];\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb *= storey[ int( clamp( floor( vRise / ${RISE.toFixed(2)} ), 0.0, 5.0 ) ) ];`);
};

const UP = [0, 1, 0], M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), C = new THREE.Color();

// 一支「筆」：先畫很多小零件，最後 done() 合併成一組。
export class Pen {
  constructor(S) { this.S = S; this.layers = this.base = {}; this.bits = []; }
  part(name, at, ry) { this.bits.push([name, at, ry, (this.layers = {})]); return this; } // 接下來畫的是會動的那一塊，at 是轉軸的位置。給了 ry 的話，座標從轉軸算起
  body() { this.layers = this.base; return this; } // 回來畫不會動的

  put(geo, color, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('uv');
    E.set(o.rx || 0, o.ry || 0, o.rz || 0);
    M4.compose(P.set(o.x || 0, o.y || 0, o.z || 0), Q.setFromEuler(E), ONE);
    g.applyMatrix4(M4); if (this.kx) g.scale(this.kx, 1, 1);
    C.set(this.S?.swap?.[color] || color);
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = C.r; a[i * 3 + 1] = C.g; a[i * 3 + 2] = C.b; }
    if (o.skin) { // 朝外的那一面換成外牆色。bury 是埋在牆裡的面 [x, y, z, 改用的法線]：受光跟外牆一樣，夜裡從接縫露出來也看不見
      const N = g.attributes.normal, at = (i, v) => N.getX(i) * v[0] + N.getY(i) * v[1] + N.getZ(i) * v[2] > 0.9; C.set(o.skin.color);
      for (let i = 0; i < n; i++) { const b = at(i, o.skin.n) || (o.side && at(i, o.side)) || (o.skin.cap && at(i, UP)) ? null : o.bury?.find((v) => at(i, v)); if (b === undefined) continue; a[i * 3] = C.r; a[i * 3 + 1] = C.g; a[i * 3 + 2] = C.b; if (b) N.setXYZ(i, ...(b[3] || o.skin.n)); }
    }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    const layer = o.layer || 'matte';
    if (layer === 'blink') {
      const p = new Float32Array(n).fill(o.phase ?? 0.5);
      g.setAttribute('phase', new THREE.BufferAttribute(p, 1));
    }
    (this.layers[layer] ||= []).push(g);
    return this;
  }
  // y 一律是底部高度，x/z 是中心
  box(w, h, d, x, y, z, color, o = {}) { return this.put(new THREE.BoxGeometry(w, h, d), color, { ...o, x, y: y + h / 2, z }); }
  soft(w, h, d, x, y, z, color, r = 0.06, o = {}) {
    const m = Math.min(w, h, d) / 2 - 0.001;
    return this.put(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, m)), color, { ...o, x, y: y + h / 2, z });
  }
  cyl(r1, r2, h, x, y, z, color, o = {}) { return this.put(new THREE.CylinderGeometry(r1, r2, h, o.seg || 20, 1, o.open || false), color, { ...o, x, y: y + h / 2, z }); }
  rod(r, len, x, y, z, color, o = {}) { return this.put(new THREE.CylinderGeometry(r, r, len, 10), color, { ...o, x, y, z }); }
  ball(r, x, y, z, color, o = {}) {
    const g = o.rough ? new THREE.IcosahedronGeometry(r, o.rough) : new THREE.SphereGeometry(r, 18, 12);
    g.scale(o.sx || 1, o.sy || 1, o.sz || 1);
    if (o.flat) g.computeVertexNormals();
    return this.put(g, color, { ...o, x, y, z });
  }
  prism(points, depth, color, o = {}) { // 側面輪廓擠出：points 為 [z, y]，沿 x 方向擠出
    const s = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b)));
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: !!o.bevel, bevelSize: o.bevel || 0, bevelThickness: o.bevel || 0, bevelSegments: 2, curveSegments: 6 });
    g.rotateY(-Math.PI / 2); g.translate(depth / 2, 0, 0);
    return this.put(g, color, o);
  }
  done() {
    const out = new THREE.Group(), join = (layers, to) => { for (const [layer, list] of Object.entries(layers)) {
      const g = mergeGeometries(list, false);
      list.forEach((x) => x.dispose());
      const m = new THREE.Mesh(g, mats[layer]);
      const solid = layer === 'matte' || layer === 'shiny';
      m.castShadow = solid; m.receiveShadow = solid;
      if (layer === 'glass' || layer === 'pane') m.renderOrder = 3;
      m.userData.layer = layer;
      to.add(m);
    } return to; };
    join(this.base, out);
    for (const [name, at, ry, layers] of this.bits) { const g = join(layers, new THREE.Group()); if (ry == null) for (const m of g.children) m.geometry.translate(-at[0], -at[1], -at[2]); g.userData.part = name; g.rotation.order = 'YXZ'; g.position.set(...at); g.rotation.y = ry || 0; out.add(g); }
    this.layers = this.base = {}; this.bits = [];
    return out;
  }
}

// ---------- 程式畫的地坪材質 ----------
export const stamp = (g, n) => new THREE.CanvasTexture(g.getImageData(0, 0, n, n)); // 畫好的圖案留一份像素：顯示卡當掉再回來的時候，畫布會被清空，地板就黑了
const cache = new Map();
export function surface(kind, color, rough = 0.8) {
  const key = kind + color + rough;
  if (cache.has(key)) return cache.get(key);
  const t = stamp(drawOn(kind, color), 512);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = walled(new THREE.MeshStandardMaterial({ map: t, roughness: rough }));
  m.userData.metres = METRES[kind];
  cache.set(key, m);
  return m;
}

// 一塊水平地坪：[x0, z0, x1, z1]
export function floorPatch([x0, z0, x1, z1], y, mat, turn = false) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, uv = g.attributes.uv, k = mat.userData.metres || 1;
  for (let i = 0; i < p.count; i++) {
    const u = (p.getX(i) + (x0 + x1) / 2) / k, v = (p.getZ(i) + (z0 + z1) / 2) / k;
    uv.setXY(i, turn ? u : v, turn ? v : u);
  }
  const m = new THREE.Mesh(g, mat);
  m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true;
  return m;
}
// 直立面：沿 x 或 z 方向
export function wallPatch(axis, at, a, b, y0, y1, mat, flip = false) {
  const g = new THREE.PlaneGeometry(b - a, y1 - y0), p = g.attributes.position, uv = g.attributes.uv, k = mat.userData.metres || 1;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + (a + b) / 2) / k, (p.getY(i) + (y0 + y1) / 2) / k);
  const m = new THREE.Mesh(g, mat);
  if (axis === 'z') { m.rotation.y = flip ? -Math.PI / 2 : Math.PI / 2; m.position.set(at, (y0 + y1) / 2, (a + b) / 2); }
  else { m.rotation.y = flip ? Math.PI : 0; m.position.set((a + b) / 2, (y0 + y1) / 2, at); }
  m.receiveShadow = true;
  return m;
}

// 貼在牆面上的一層：純色，或有紋路的材質。list 每一塊是 [沿 x 還是 z, 位置, 朝向, 起, 迄, 底, 頂, { color, kind, ink }]。圖案照公尺對齊，隔著門窗也接得起來
export function clad(list) {
  const out = new THREE.Group(), by = new Map(); for (const q of list) { const k = q[7].kind ? q[7].kind + q[7].ink : ''; if (!by.has(k)) by.set(k, []); by.get(k).push(q); }
  for (const [k, l] of by) {
    const mat = k ? surface(l[0][7].kind, l[0][7].ink, 0.85) : mats.matte, m = mat.userData.metres || 1, gs = l.map(([axis, at, n, a, b, y0, y1, p]) => {
      const g = new THREE.PlaneGeometry(b - a, y1 - y0); g.rotateY(axis === 'x' ? (n > 0 ? 0 : Math.PI) : (n * Math.PI) / 2); g.translate(axis === 'x' ? (a + b) / 2 : at, (y0 + y1) / 2, axis === 'x' ? at : (a + b) / 2); const P = g.attributes.position;
      if (k) { const uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, (axis === 'x' ? P.getX(i) : P.getZ(i)) / m, P.getY(i) / m); } else { g.deleteAttribute('uv'); C.set(p.color); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12).map((_, i) => [C.r, C.g, C.b][i % 3]), 3)); } return g;
    }), o = new THREE.Mesh(mergeGeometries(gs, false), mat); gs.forEach((g) => g.dispose()); o.receiveShadow = true; o.userData.m = k ? m : 0; out.add(o);
  }
  return out;
}
// 外牆的花紋跟著樓層往上接：up 是這一層離地多高
export function climb(g, up) { for (const o of g.children) { const { m, up: was = 0 } = o.userData; if (!m || was === up) continue; const uv = o.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) + (up - was) / m); uv.needsUpdate = true; o.userData.up = up; } }
// 一面牆扣掉門窗，剩下的每一塊 [起, 迄, 底, 頂]
export function panes({ a, b, h, open = [], cut = 0 }) {
  const H = cut ? Math.min(cut, h) : h, out = [], add = (p, q, lo, hi) => { hi = Math.min(hi, H); if (q - p > 0.004 && hi - lo > 0.004) out.push([p, q, lo, hi]); }; let u = a;
  for (const w of [...open].sort((p, q) => p.a - q.a)) { add(u, w.a, 0, h); add(w.a, w.b, 0, w.sill || 0); add(w.a, w.b, w.head ?? 2.3, h); u = Math.max(u, w.b); } add(u, b, 0, h); return out;
}

// ---------- 牆：可開門窗 ----------
// axis 'x'：沿 x 走、位在 z=at；axis 'z'：沿 z 走、位在 x=at
// skin {n 朝外的方向, color, corner 兩端牆角的範圍, cap 頂面露在外面, ends 兩端都插在別面牆裡}：外牆才用
export function wall(pen, { axis, at, a, b, h, t = 0.14, open = [], color, frame = pen.S?.frame || '#22302f', y = 0, cut = 0, skin }) {
  const H = cut ? Math.min(cut, h) : h, U = (s) => (axis === 'x' ? [s, 0, 0] : [0, 0, s]), up = skin?.cap ? [] : [[0, 1, 0]], down = [[0, -1, 0]], back = skin?.n.map((v) => -v);
  const slab = (u0, u1, y0, y1, col = color, o = {}) => {
    y1 = Math.min(y1, H); if (u1 - u0 < 0.004 || y1 - y0 < 0.004) return;
    const tt = o.t || t, L = u1 - u0, m = (u0 + u1) / 2; if (skin && !o.layer && col === color) o = { ...o, skin };
    if (axis === 'x') pen.box(L, y1 - y0, tt, m, y + y0, at, col, o); else pen.box(tt, y1 - y0, L, at, y + y0, m, col, o);
  };
  const col = (p, q) => { // 一段從底到頂的牆；轉角那一小塊分開，它朝室內的面也埋在牆裡
    const cuts = [p, ...(skin?.corner || []).filter((v) => v > p && v < q), q];
    for (let i = 1; i < cuts.length; i++) { const lo = cuts[i - 1], hi = cuts[i], side = skin?.corner && (hi <= skin.corner[0] ? -1 : lo >= skin.corner[1] ? 1 : 0); slab(lo, hi, 0, h, color, skin ? { bury: [...up, ...down, ...(lo > a || skin.ends ? [U(-1)] : []), ...(hi < b || skin.ends ? [U(1)] : []), ...(side ? [[...back, U(side)]] : [])], side: side ? U(side) : null } : {}); }
  };
  let u = a;
  for (const w of [...open].sort((p, q) => p.a - q.a)) {
    const s = w.sill || 0, e = w.head ?? 2.3, f = 0.045;
    col(u, w.a); slab(w.a, w.b, 0, s, color, { bury: [...down, U(-1), U(1)] }); slab(w.a, w.b, e, h, color, { bury: [...up, U(-1), U(1)] });
    if (skin && Math.min(e, H) > s) for (const [v, k] of [[w.a, 1], [w.b, -1]]) { for (const q of [-1, 1]) { const m = s + (Math.min(e, H) - s) / 2, g = new THREE.PlaneGeometry(t / 2, Math.min(e, H) - s), z = at + (q * (skin.n[0] + skin.n[2]) * t) / 4, c = q > 0 ? skin.color : color; if (axis === 'x') pen.put(g, c, { x: v + k * 0.001, y: y + m, z, ry: (k * Math.PI) / 2 }); else pen.put(g, c, { x: z, y: y + m, z: v + k * 0.001, ry: k > 0 ? 0 : Math.PI }); } } // 門窗兩側看得到的牆厚：外面一半是外牆色
    if (w.kind === 'window' || w.kind === 'glass') {
      if (!w.slide) slab(w.a, w.b, s, e, '#ffffff', { layer: 'pane', t: 0.03 }); // 拉得開的那幾片另外畫（house.js 的 hang）
      slab(w.a, w.b, s, s + f, frame, { t: t + 0.03 }); slab(w.a, w.b, e - f, e, frame, { t: t + 0.03 });
      const n = Math.max(1, Math.round((w.b - w.a) / (w.kind === 'glass' ? 1.3 : 1.1)));
      for (let i = 0; i <= n && !w.slide; i++) { const c = w.a + (w.b - w.a) * i / n; slab(Math.max(w.a, c - f / 2), Math.min(w.b, c + f / 2), s, e, frame, { t: 0.06 }); }
    } else if (w.kind === 'block') { // 玻璃磚：透光但看不透
      slab(w.a, w.b, s, e, '#e4f3ef', { layer: 'shiny', t: t * 0.66 }); const n = Math.max(1, Math.round((w.b - w.a) / 0.2)), k = Math.max(1, Math.round((e - s) / 0.2));
      for (let i = 0; i <= n; i++) { const c = w.a + ((w.b - w.a) * i) / n; slab(Math.max(w.a, c - 0.008), Math.min(w.b, c + 0.008), s, e, '#a9c9c4', { t: t * 0.66 + 0.012 }); }
      for (let i = 0; i <= k; i++) { const c = s + ((e - s) * i) / k; slab(w.a, w.b, Math.max(s, c - 0.008), Math.min(e, c + 0.008), '#a9c9c4', { t: t * 0.66 + 0.012 }); }
    } else if (w.kind === 'door' && !w.swing) {
      slab(w.a, w.b, 0, e, w.color || pen.S?.door || '#8a5a3a', { t: 0.05 });
      const k = w.b - 0.1; slab(k - 0.02, k + 0.02, 0.95, 1.1, '#d8d8d4', { t: 0.14, layer: 'shiny' });
    }
    u = w.b;
  }
  col(u, b);
  if (cut && H < h) { // 剖切面塗深色，看得出是切開的牆
    let v = a; const cap = (p, q) => { if (q - p > 0.004) { const L = q - p, m = (p + q) / 2; if (axis === 'x') pen.box(L, 0.02, t + 0.004, m, y + H, at, '#24403f'); else pen.box(t + 0.004, 0.02, L, at, y + H, m, '#24403f'); } };
    for (const w of [...open].sort((p, q) => p.a - q.a)) { cap(v, w.a); if ((w.sill || 0) >= H) cap(w.a, w.b); v = w.b; }
    cap(v, b);
  }
}
