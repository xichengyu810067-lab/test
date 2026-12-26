// 過一天的畫面：把 day.js 算好的這一刻擺進房子裡。小人、電梯、燈光、雨、垃圾車、鏡頭和心裡的話都在這裡。
import * as THREE from 'three';
import { Pen, own, storey } from './kit.js';
import { Person } from './person.js';
import { DECK_Y } from './house.js';
import { ITEMS } from './catalog.js';

const keep = (g) => { g.traverse((m) => { m.castShadow = false; }); return g; };
function duckling(S, w) { const p = new Pen(S), c = w < 20 ? '#6fc3ee' : w < 32 ? '#ffd23c' : '#ff6a45'; p.ball(0.13, 0, 0.05, 0, c, { sy: 0.72, sz: 1.25 }); p.ball(0.085, 0, 0.18, 0.09, c); p.ball(0.03, 0, 0.17, 0.18, '#ff8a2a', { sy: 0.6 }); p.ball(0.045, 0, 0.09, -0.15, c); for (const s of [-1, 1]) p.ball(0.012, s * 0.045, 0.2, 0.155, '#101516'); return keep(p.done()); } // 小鴨的顏色就是水溫：藍的太冷、黃的剛好、紅的是溫泉
function kitty(S) { const p = new Pen(S), c = '#f0a45c', w = '#fff3e2'; p.ball(0.15, 0, 0.12, 0, c, { sy: 0.8, sx: 0.85, sz: 1.35 }); p.ball(0.095, 0, 0.23, 0.17, c); for (const s of [-1, 1]) { p.cyl(0.001, 0.035, 0.07, s * 0.055, 0.29, 0.15, c, { seg: 8 }); p.ball(0.012, s * 0.035, 0.24, 0.26, '#22302f'); p.ball(0.035, s * 0.07, 0.03, 0.2, w); } p.ball(0.04, 0, 0.205, 0.245, w); for (let i = 0; i < 7; i++) p.ball(0.032, 0.12 + Math.sin(i * 0.5) * 0.05, 0.05, -0.16 + i * 0.05, i > 4 ? w : c); return keep(p.done()); }
function truck(S) { // 垃圾車，車頭朝 +x
  const p = new Pen(S), y = '#f6c623', g = '#2f7d4f'; p.soft(3.9, 1.75, 1.95, -0.5, 0.75, 0, y, 0.12); p.box(3.92, 0.22, 1.97, -0.5, 1.35, 0, g); p.box(0.5, 1.5, 1.7, -2.6, 0.7, 0, '#39434a'); p.soft(1.45, 1.75, 1.95, 2.3, 0.6, 0, '#f4f6f4', 0.14); p.box(0.03, 0.75, 1.6, 3.03, 1.35, 0, '#22333a', { layer: 'shiny' }); p.box(0.8, 0.6, 1.97, 2.35, 1.45, 0, '#22333a', { layer: 'shiny' }); p.box(5.6, 0.2, 1.6, 0.1, 0.5, 0, '#2a3436');
  for (const x of [-1.9, -1.0, 2.2]) for (const z of [-0.85, 0.85]) p.cyl(0.44, 0.44, 0.3, x, 0.3, z, '#161c1d', { rx: Math.PI / 2, seg: 24 }); p.cyl(0.1, 0.12, 0.16, 1.8, 2.36, 0.5, '#ff9a2a', { layer: 'glow' }); p.cyl(0.1, 0.12, 0.16, 1.8, 2.36, -0.5, '#ff9a2a', { layer: 'glow' }); for (const z of [-0.75, 0.75]) { p.box(0.04, 0.14, 0.3, -2.87, 0.8, z, '#ff4a38', { layer: 'glow' }); p.box(0.04, 0.16, 0.3, 3.05, 0.85, z, '#fff3d6', { layer: 'glow' }); } return keep(p.done());
}
const foamy = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }), sack = new THREE.MeshStandardMaterial({ color: '#2b3a4a', roughness: 0.6 });

// 長句在標點的地方斷成兩行，對話框才不會空一塊
const two = (t) => { let k = 0; if (t.length > 12) for (let i = 3; i < t.length - 3; i++) if ('。，：？！'.includes(t[i]) && Math.abs(i + 1 - t.length / 2) < Math.abs(k - t.length / 2)) k = i + 1; return k ? `${t.slice(0, k)}\n${t.slice(k)}` : t; };
const same = (i, m) => !!i && !!m && (m.id ? i.id === m.id : i.t === m.t && i.x === m.x && i.z === m.z); // 是不是正在用的那一件
export class Life {
  constructor(view, house) {
    this.view = view; this.house = house; this.on = false; this.lit = [0.3, 0.3, 0.3, 0.3, 0.3, 0.3]; this.me = new Person(); this.set = new THREE.Group(); house.body.add(this.me.root, this.set); this.set.visible = false;
    this.lamp = new THREE.PointLight('#ffd9a8', 0, 8, 1.7); this.lamp.visible = false; view.scene.add(this.lamp); // 跟著人走的那盞燈
    const ball = new THREE.SphereGeometry(1, 14, 10); ball.userData.cached = true; const f = this.foam = new THREE.Group(); for (const [x, z, r] of [[-0.02, 0.1, 0.17], [0.2, -0.12, 0.15], [0.38, 0.08, 0.19], [0.6, -0.08, 0.17], [0.78, 0.1, 0.14], [0.14, 0.17, 0.1], [0.5, 0.17, 0.11], [0.9, -0.09, 0.12], [0.33, -0.2, 0.1]]) { const m = new THREE.Mesh(ball, foamy); m.scale.setScalar(r); m.position.set(z, 0, x); f.add(m); } this.toss = new THREE.Mesh(ball, sack); this.toss.scale.set(0.2, 0.23, 0.2); this.set.add(f, this.toss);
    this.say = document.createElement('p'); this.say.className = 'say gone'; this.say.setAttribute('aria-hidden', 'true'); view.el.append(this.say); view.bubble = this.say; house.onCar = () => this.rest(); this.me.quilt.visible = false; this.rest();
  }
  rest() { if (this.on) return; const { me, house } = this, c = house.car; if (!c) return; me.root.visible = c.visible; me.root.position.set(c.position.x, c.position.y + 0.06, c.position.z); me.root.rotation.y = -Math.PI / 2; me.shade.visible = false; } // 不在「入住」的時候，小人就站在電梯裡
  // 換一天或換設計：把小鴨、貓、垃圾車重新放好
  load(day) {
    if (this.day === day) return; this.day = day; const S = this.house.S; for (const g of [this.duck, this.cat, this.bin]) if (g) { g.traverse((m) => m.geometry?.dispose()); g.removeFromParent(); } this.duck = duckling(S, day.C.water); this.hour = null; this.cat = day.cat && day.spot('rack') ? kitty(S) : null; this.bin = day.events.some((e) => e.id === 'truck') ? truck(S) : null; this.set.add(...[this.duck, this.cat, this.bin].filter(Boolean)); if (this.rain) { this.rain.geometry.dispose(); this.rain.removeFromParent(); this.rain = null; }
  }
  enter() { if (this.on) return; this.on = true; own.value = 1; this.hour = null; this.set.visible = this.lamp.visible = true; this.house.lit = this.lit; }
  leave() {
    if (!this.on) return; this.on = false; const { me, house, view } = this, near = house.site.group.userData.near; near.visible = true; house.street = me.shut = me.xray.visible = false; this.set.visible = this.lamp.visible = false; for (const g of this.low || []) g.scale.y = 1; this.low?.clear(); own.value = 0; house.lit = null; house.peek = null; house.boost = 1; storey.value.fill(1); view.goal = null; view.leanTo = 0; this.leanAt = null; view.dim = 0; clearTimeout(this.poking); this.poking = 0; this.s = null; view.sharpen(1); this.speak(''); if (this.rain) this.rain.visible = false; me.wear('day'); me.hold(null); me.quilt.visible = false; me.shine(0); me.pose({ name: 'stand', t: 0 }); this.rest();
  }
  // 畫面跟不上就把解析度降一點，停下來再恢復
  pace(dt) { const { view } = this; if (!dt) { view.sharpen(1); return; } view.sharpen(this.fine ??= 1); this.lag = (this.lag ?? 0.017) * 0.95 + dt * 0.05; if (this.lag > 0.036 && this.fine > 0.5) { this.fine -= 0.2; this.lag = 0.02; } }
  talk() { const { s } = this; if (s && !this.poking) this.speak(s.say || (this.view.pose?.near ? '' : '你'), !s.say); } // 照劇本說話；剛被戳過就先等一下
  speak(t, tiny = false) { if (this.words === t + tiny) return; this.words = t + tiny; if (t) this.say.textContent = two(t); this.say.classList.toggle('gone', !t); this.say.classList.toggle('tiny', tiny); this.view.need = true; }
  // s：day.at(t) 算出來的這一刻。dt：距離上一格幾秒；snap：直接跳過來的
  act(s, dt = 0, snap = false) {
    if (!this.on) return; const { house, view, me, day } = this, solo = house.focus, near = snap ? 1 : 1 - Math.exp(-dt * 5), ride = !!s.riding;
    if (Math.abs((house.carF || 0) - s.lift) > 1e-4) house.carTo(s.lift); const y = this.y = ride ? house.car.position.y + 0.06 : house.floorY(s.f) + s.y; house.car.visible = solo == null || Math.abs(s.lift - solo) < 0.7;
    me.root.position.set(s.x, y + (this.hop || 0), s.z); me.root.rotation.y = s.r; me.wear(s.wear); me.shut = s.busy && (['sleep', 'nap'].includes(s.ev.id) || s.say.includes('閉眼')); me.pose(s.pose, s.was, s.q); me.hold(s.prop, s.towel); me.quilt.visible = !!s.quilt; me.m.quilt.color.set(s.quilt === 'bag' ? '#f2a65a' : '#fdfefd'); me.shade.visible = !s.quilt && !s.wet && !ride; me.root.visible = solo == null || solo === s.f || (ride && Math.abs(s.lift - solo) < 0.7);
    const peek = ride ? house.peek : s.f; if (peek !== house.peek) { house.peek = peek; house.walls(house.eye); view.renderer.shadowMap.needsUpdate = true; } // 人在哪一層，那層的隔間就切低，才看得到
    this.extras(s, solo); this.dodge(s, dt); this.peep(s, dt);
    if (this.hour == null || Math.abs(this.hour - s.hour) > 0.03 || (view.dim || 0) !== s.dark) { view.dim = s.dark; this.hour = s.hour; if (!view.skyTween) view.setHour(s.hour, 0, day.storm); }
    // 燈：人在哪一層，那一層最亮；睡著就暗下來；停電時只剩機房
    const k = view.k, bed = s.quilt && s.ev.id === 'sleep' ? Math.min(1, s.k * 2.2) : 0, base = (i) => (i === s.f ? 1 - 0.85 * bed : 0.34 * (1 - bed)) * (1 - s.dark); this.lit.forEach((v, i) => { this.lit[i] = v + (base(i) - v) * near; storey.value[i] = 1 - k + k * (0.16 + 0.84 * this.lit[i]); }); const ai = house.levelOf('ai'); storey.value[ai] = Math.max(storey.value[ai], 0.45); if (s.fx === 'film') storey.value[s.f] *= 0.82 + 0.18 * Math.sin(s.t * 9) * Math.sin(s.t * 23); if (s.dark) storey.value.forEach((v, i) => { storey.value[i] = v * (1 - s.dark * (i === ai ? 0.3 : 0.95)); });
    house.lights(k); this.lamp.position.set(Math.min(s.x, house.fr.f + 0.6), y + 2.3, s.z); this.lamp.intensity = Math.max(k * 10 * (1 - 0.95 * bed) * (1 - s.dark), s.dark * 3.2); me.shine(0.2 * k * (1 - bed * 0.8)); this.storm(!!day.storm, s.t);
    house.boost = s.fx === 'pulse' ? 4 : 1; house.tick((performance.now() - view.t0) / 1000); this.s = s; this.talk();
    (view.head ||= new THREE.Vector3()).set(s.x, y + me.top + 0.26, s.z); if (me.lying) { me.head.getWorldPosition(view.head); view.head.y += 0.32; } const road = s.fx === 'missed' || s.fx === 'caught' ? 1 : 0; (view.goal ||= new THREE.Vector3()).set(s.x * 0.55 + house.fr.f * 0.225, y + 1.2 - road * 0.3, s.z - road * 1.7); view.wideTo = ride ? 1.5 : road ? 1.4 : 1; this.lean(s); view.chase(dt, snap); view.last = performance.now(); view.need = true; view.wake();
  }
  // 擋在鏡頭和小人中間的家具自己蹲下來，等他過去再站起來。每 0.1 秒看一次，用站好的樣子來判斷，才不會一直蹲蹲站站。正在用的那一件只在太高、擋到臉的時候縮一點
  dodge(s, dt) {
    const { view, house } = this, low = (this.low ||= new Set()), ray = this.ray ||= new THREE.Raycaster(), box = this.box ||= new THREE.Box3(), to = this.to ||= new THREE.Vector3(), hit = this.hit ||= new THREE.Vector3(), L = house.level(s.f), mine = s.ev.item, eye = view.cam.position;
    if (view.eyes && !s.riding && (!dt || (this.scan = (this.scan || 0) - dt) <= 0)) { this.scan = 0.1; for (const g of [...L.loose.children, ...(L.fixed?.children || [])]) {
      const i = g.userData.item, own = same(i, mine), tall = i && ITEMS[i.t].s[2]; if (!i || ITEMS[i.t].flat || (own && !this.me.lying && tall < 1.5)) continue; const was = g.scale.y; g.scale.y = 1; g.updateWorldMatrix(true, true); box.setFromObject(g);
      for (const h of this.me.lying ? [0.65] : own ? [1.35] : [0.8, 1.35]) { to.set(s.x, this.y + h, s.z).sub(eye); const far = to.length(); ray.set(eye, to.normalize()); ray.far = far - 0.3; if (ray.ray.intersectBox(box, hit) && ray.intersectObject(g, true).length) { g.userData.low = 0.45; g.userData.down = own ? Math.min(1, (this.me.lying ? 0.52 : 0.95) / tall) : 0.07; low.add(g); break; } }
      g.scale.y = was; g.updateWorldMatrix(false, true);
    } }
    for (const g of low) { const down = view.eyes && g.userData.low > 0; g.userData.low -= dt; g.scale.y += ((down ? g.userData.down : 1) - g.scale.y) * (dt ? 1 - Math.exp(-dt * 11) : 1); if (!down && g.scale.y > 0.995) { g.scale.y = 1; low.delete(g); } }
  }
  // 正在用的東西比人高，又剛好站在鏡頭和臉中間（例如斜著放的電玩機台）：鏡頭自己往旁邊讓一點，看得到臉為止
  lean(s) {
    const { view, house, me, ray, to } = this, n = s.busy ? s.n : -1, i = s.busy && s.ev.item; if (!view.eyes || n === this.leanAt) return; this.leanAt = n; view.leanTo = 0; if (!i || ITEMS[i.t].s[2] < 1.5) return;
    const L = house.level(s.f), g = [...L.loose.children, ...(L.fixed?.children || [])].find((o) => same(o.userData.item, i)); if (!g) return; const was = g.scale.y, head = me.head.getWorldPosition(new THREE.Vector3()); head.y += 0.12; g.scale.y = 1; g.updateWorldMatrix(true, true); let least = 4;
    for (const a of [0, 0.3, 0.6, -0.35]) { const eye = view.from(a), side = new THREE.Vector3(eye.z - head.z, 0, head.x - eye.x).normalize(); let hid = 0; for (const k of [-0.11, 0, 0.11]) { to.copy(head).addScaledVector(side, k).sub(eye); ray.far = to.length() - 0.12; ray.set(eye, to.normalize()); hid += ray.intersectObject(g, true).length > 0; } if (hid < least) { least = hid; view.leanTo = a; } if (!hid) break; }
    g.scale.y = was; g.updateWorldMatrix(false, true);
  }
  // 還是被牆或樓板擋住的話，隔著牆畫一個淡淡的剪影，才知道他在哪裡。連續擋住 0.4 秒才出現，看得到就馬上收掉
  peep(s, dt) {
    const { view, house, me, ray, to } = this; if (!view.eyes || s.riding) { this.gone = 0; me.xray.visible = false; return; } if (dt && (this.glance = (this.glance || 0) - dt) > 0) return; this.glance = 0.1;
    const eye = view.cam.position, got = []; me.head.getWorldPosition(to); to.y += 0.12; to.sub(eye); const far = to.length(); ray.set(eye, to.normalize()); ray.far = far - 0.35; const hits = (o) => { if (!o.visible) return false; if (o.isMesh && !o.material.transparent) { o.raycast(ray, got); if (got.length) return true; } return o.children.some(hits); };
    this.gone = [house.levels[s.f]?.group, ...house.levels.map((l) => l.group), house.roof.group, house.site.group].some((g) => g && hits(g)) ? (this.gone || 0) + 1 : 0; me.xray.visible = this.gone > 3;
  }
  // 小鴨、貓、泡泡、垃圾車
  extras(s, solo) {
    const { house, view, day, duck, bin } = this, near = house.site.group.userData.near; near.visible = !(view.eyes && s.f === 0); const met = day.cat !== 1 || s.ev.id === 'rounds' || s.t > day.events.find((e) => e.id === 'rounds')?.t, cat = this.cat, up = (i) => solo == null || solo === i, q = house.roof.pool, t = s.t;
    this.foam.visible = s.foam && up(s.f); if (this.foam.visible) { this.foam.position.set(s.x, house.floorY(s.f) + 0.57, s.z); this.foam.rotation.y = s.r; }
    const wet = day.events.find((e) => ['swim', 'drift'].includes(e.id) && ['soak', 'crawl', 'float'].includes(day.segs.find((g) => g.k === 'act' && g.t0 === e.t)?.pose)); duck.visible = !!wet && t >= wet.t && up(5); if (duck.visible) { const tub = !q && day.spot('hottub')?.i, x = q ? q.x1 - 0.34 + Math.sin(t * 0.5) * 0.06 : (tub?.x || 0) - 0.5, z = q ? q.z0 + q.len * (0.45 + 0.2 * Math.sin(t * 0.13)) : (tub?.z || 0) - 0.5; duck.position.set(x, house.floorY(5) + (q ? -0.11 : 0.9) + Math.sin(t * 2.1) * 0.015, z); duck.rotation.set(Math.sin(t * 1.7) * 0.06, t * 0.12, 0); }
    if (cat) { const bed = s.ev.id === 'sleep', at = bed ? null : day.spot('rack'), i = bed ? day.lv(day.bed.f) : day.lv(at.f); cat.visible = met && up(i); if (bed) { const b = day.bed, c = Math.cos(b.r), n = Math.sin(b.r), a = b.bag ? 0.55 : -0.85, d = 0.55; cat.position.set(b.p[0] + a * c + d * n, house.floorY(i) + b.h + (b.bag ? 0 : 0.05), b.p[1] - a * n + d * c); cat.rotation.y = b.r + 2.4; } else { cat.position.set(at.i.x, house.floorY(i) + 2.08, at.i.z); cat.rotation.y = at.i.r * (Math.PI / 180) + 0.4; } cat.children[0].scale.y = 1 + 0.03 * Math.sin(t * 2); }
    if (!bin) { this.toss.visible = false; return; } const e = day.events.find((x) => x.id === 'truck'), z = -day.C.lot.front, park = house.fr.f + 0.9 + 3.3, out = s.fx === 'missed' || (s.fx === 'caught' && s.k > 0.6) || t > e.t1, gone = s.fx === 'missed' ? (t - e.t) + 0.5 : s.fx === 'caught' ? Math.max(0, t - e.t - (e.t1 - e.t) * 0.6) : t - e.t + 0.5;
    bin.visible = solo == null && t > e.go && t < e.t1 + 4; if (bin.visible) bin.position.set(out ? park + 1.1 * gone * gone + 0.8 * gone : park - 26 * Math.max(0, 1 - (t - e.go) / 3) ** 2, -0.25, z - 3.4); if (bin.visible) { const b = house.site.bounds, x = bin.position.x; bin.visible = x > b.X0 - 41 && x < b.X1 + 41; } // 開到路的盡頭就看不到了
    const wide = bin.visible && !view.eyes; if (wide !== !!house.street) { house.street = wide; if (view.pose && !view.pose.near && !view.user) view.aim(view.pose, 1100); } // 看整棟的時候，鏡頭退一點，把馬路也拍進去
    const fly = s.fx === 'caught' ? Math.min(1, Math.max(0, (s.k - 0.14) / 0.24)) : 0; this.toss.visible = fly > 0 && fly < 1; if (this.toss.visible) this.toss.position.set(s.x + (park - 2.7 - s.x) * fly, 1.1 + Math.sin(Math.PI * fly) * 1.5, s.z + (z - 3.4 - s.z) * fly);
  }
  // 颱風天的雨：房子裡面不下
  storm(on, t) {
    if (!on) { if (this.rain) this.rain.visible = false; return; } if (!this.rain) {
      const N = 800, P = new Float32Array(N * 6), T = new Float32Array(N * 2), F = new Float32Array(N * 2), { w, d } = this.house.fr; let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; for (let i = 0; i < N; i++) { const x = -9 + r() * (w + 18), z = -10 + r() * (d + 18), y = r() * 34, low = x > -4.5 && x < w + 0.4 && z > -2.6 && z < d + 1.5 ? DECK_Y : 0; P.set([x, y, z, x, y, z], i * 6); T.set([0, 1], i * 2); F.set([low, low], i * 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('tip', new THREE.BufferAttribute(T, 1)); g.setAttribute('low', new THREE.BufferAttribute(F, 1));
      this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 } }, vertexShader: 'attribute float tip,low;uniform float t;varying float a;void main(){float h=36.-low,y=low+mod(position.y-t*24.,h);vec3 p=vec3(position.x+tip*.42,y+tip*.95,position.z+tip*.1);a=.62-.45*tip;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(.86,.95,.97,a);}' })); this.rain.frustumCulled = false; this.view.scene.add(this.rain);
    } this.rain.visible = this.house.focus == null; this.rain.material.uniforms.t.value = t;
  }
  poke(text) { // 戳一下：跳起來，說一句話
    clearTimeout(this.poking); this.speak(text); this.poking = setTimeout(() => { this.poking = 0; this.talk(); this.view.dirty(); }, 2200); this.view.tween(460, (q) => { this.hop = Math.sin(Math.PI * q) * 0.28; this.me.root.position.y = this.y + this.hop; }, () => { this.hop = 0; });
  }
}
