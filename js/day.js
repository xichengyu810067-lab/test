// 住進去過一天：照你的格局和家具排行程，算出每一刻小人在哪裡、在做什麼。純計算，同一個設計、同一天，結果永遠一樣，所以時間可以前後拉。
import { frame, fixedItems, showerZ } from './plan.js';
import { ITEMS } from './catalog.js';
import { Nav, spin } from './nav.js';

const D2R = Math.PI / 180, STEP = 0.86, TAU = Math.PI * 2, pace = (L) => Math.min(3.7, 2.5 + L * 0.13); // 一步多長、走路每秒幾公尺（時間是快轉的，路遠就走快一點）
export const hhmm = (h) => { const m = Math.floor(((((h % 24) + 24) % 24) * 60 + 0.01) / 5) * 5; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

// 每種家具怎麼用。s 站的位置（照喜好排）、p 人在哪裡、r 面向哪邊、h 坐的高度。都是家具自己的座標，正面是 +z；沒有 p 就是站著用
const front = (z, xs = [0]) => ({ s: xs.map((x) => [x, z]), r: 180 }), seat = (p, h, s, r = 0) => ({ p, h, s, r });
const USE = {
  bed: seat([0.44, 0.03], 0.56, [[1.74, 0.45], [0.6, 1.42], [-1.74, 0.45], [-0.6, 1.42]]), sofabed: seat([0, 0.13], 0.38, [[0, 0.85], [0.8, 0.85], [-0.8, 0.85]]), sofa: seat([0, 0.17], 0.47, [[0.3, 0.86], [-0.3, 0.86], [1.65, 0.3], [-1.65, 0.3]]), armchair: seat([0, 0.12], 0.44, [[0, 0.8], [0.75, 0.3], [-0.75, 0.3]]), recliner: seat([0, 0.12], 0.4, [[-0.85, 0.35], [0.85, 0.35], [0, 0.95]]),
  dining: seat([0.42, 0.6], 0.46, [[0.42, 1.25], [1.25, 0.65]], 180), meet: seat([0, 0.6], 0.46, [[0, 1.2], [0.6, 1.05]], 180), outdining: seat([0.42, 0.6], 0.46, [[0.42, 1.25], [1.25, 0.65]], 180), island: seat([0, 0.5], 0.7, [[0, 1.05], [0.65, 1.05], [-0.65, 1.05]], 180), desk: seat([0, 0.34], 0.52, [[0, 1.08], [0.75, 1.05], [-0.75, 1.05], [1.45, 0.4], [-1.45, 0.4]], 180), piano: seat([0, 0.28], 0.51, [[0, 0.8], [0.95, 0.35], [-0.95, 0.35]], 180), outsofa: seat([0, 0.18], 0.45, [[0, 0.85], [0.6, 0.85], [-0.6, 0.85]]), lounger: seat([0, -0.12], 0.4, [[0.68, 0.3], [-0.68, 0.3], [0, 1.25]]), hottub: seat([0, 0.25], 0.42, [[1.4, 0], [0, 1.4], [-1.4, 0], [0, -1.4]], 180), tub: seat([-0.32, 0], 0.1, [[0, 0.75], [0, -0.75], [-1.15, 0]], 90),
  kitchen: front(0.62, [0.96, 0.6]), fridge: front(0.8), vanity: front(0.56, [0.4, -0.4]), basin: front(0.55), rack: front(0.95), ups: front(0.85), board: front(0.62, [0.1, 0.4]), coffeebar: front(0.64, [-0.3, 0]), printer: front(0.7), arcade: front(0.66), bbq: front(0.68, [-0.3, 0]), planter: front(0.6), dumbbell: front(0.7), powerrack: front(1.12), shelf: front(0.6), umbrella: front(0.42), bike: { s: [[0.55, 0], [-0.55, 0]], r: -90 },
  treadmill: { p: [0, -0.1], y: 0.2, s: [[0, -1.25], [0.8, -0.2], [-0.8, -0.2]], r: 0 }, mat: { p: [0, 0], s: [[0.55, 0], [-0.55, 0]], r: 90 }, outshower: { p: [0, 0.04], y: 0.04, s: [[0, 0.7], [-0.7, 0], [0.7, 0]], r: 0 },
  'bed:lie': seat([0.44, 0.03], 0.56, [[1.74, 0.45], [0.6, 1.42], [-1.74, 0.45], [-0.6, 1.42]]), 'sofabed:lie': seat([0.1, 0.06], 0.36, [[0, 0.85], [0.8, 0.85]], 90), 'rack:fan': { s: [[0, 1.35], [0, 1.2], [0, 0.95]], r: 180 }, 'sofa:lie': seat([0.1, 0.1], 0.49, [[0.3, 0.86], [-0.3, 0.86]], 90),
};
const HOME = { bed: 'bed', sofa: 'live', kitchen: 'live', dining: 'live', island: 'live', desk: 'ai', rack: 'ai', board: 'ai', cinema: 'play', recliner: 'play', arcade: 'play', piano: 'play', treadmill: 'garage' }; // 同一種家具有好幾件時，先用這一層的

export class Day {
  constructor(D, C, n, run, extra = {}) { // n：第幾天。run：劇本，一件一件事吐出來。extra：貓來了沒之類的
    Object.assign(this, extra); this.D = D; this.C = C; this.n = n; this.fr = frame(D.size); this.order = ['garage', ...D.order, 'pool']; this.navs = {}; this.segs = []; this.events = []; const { fr } = this, mid = (fr.stair + fr.lift) / 2;
    this.gate = [fr.f - 0.48, mid]; this.cab = [fr.f + 0.93, mid]; this.me = null; this.T = 0; this.walked = [[0, 0]]; this.rode = [[0, 0]]; this.swum = [[0, 0]]; this.rides = [];
    for (const e of run(this)) if (e?.at) this.live(e); this.total = this.T; this.start = this.events[0].h; this.end = this.events[this.events.length - 1].h1;
  }
  // ---- 找東西 ----
  nav(f) { return (this.navs[f] ||= new Nav(f, this.D)); }
  lv(f) { return this.order.indexOf(f); }
  open(f) { return !this.D.later.includes(f); }
  things(f) { const { fr, D } = this, ok = this.open(f); return [...(ok ? D.items[f] : []), ...(f === 'pool' ? [{ t: 'outshower', x: fr.w - 0.6, z: showerZ(fr), r: 270 }] : fixedItems(f, fr, D.racks).filter((i) => ok || (f === 'ai' && ['rack', 'ups'].includes(i.t))))]; } // 空著的樓層什麼都沒有，機房例外
  all(t) { return this.order.flatMap((f) => this.things(f).filter((i) => i.t === t).map((i) => ({ f, i }))); }
  put({ f, i }, how = i.t) { const u = USE[how]; if (!u) return { f, i, t: i.t }; const w = this.stand(f, i, u); return { f, s: w.s, p: u.p ? spin(i, ...u.p) : null, y: u.y || 0, h: u.h || 0, r: (i.r + w.r) * D2R, t: i.t, i }; }
  stand(f, i, u) { // 站在哪一邊用：正面最好。正面被別的家具或牆擋死了，就改站側面，再不行站後面
    const nav = this.nav(f), [w, l] = ITEMS[i.t]?.s || [0, 0], g = u.s[0][1] - l / 2, ways = [[u.s, u.r]]; if (!u.p && u.r === 180) ways.push([[[w / 2 + g, 0]], 270], [[[-w / 2 - g, 0]], 90], [[[0, -l / 2 - g]], 0]);
    let b = null; for (const [q, r] of ways) { const s = nav.best(q.map((v) => spin(i, ...v))), c = nav.cost(...s); if (!b || c < b.c) b = { s, r, c }; if (c < 45) break; } return b;
  }
  spot(w) { if (typeof w !== 'string') return { y: 0, h: 0, ...w, s: this.nav(w.f).best(w.s), r: (w.r || 0) * D2R }; const [t] = w.split(':'), got = this.all(t); if (!got.length) return null; return this.put(got.find((o) => o.f === HOME[t]) || got[0], w); } // 平常在哪一層就先用那一層的
  first(...list) { for (const w of list) { const s = w && this.spot(w); if (s) return s; } return null; } // 最好的那一件
  near(...list) { let best = null, far = 1e9; const lv = this.me ? this.lv(this.me.f) : 0; list.forEach((w, k) => { const [t] = w.split(':'); for (const o of this.all(t)) { const c = Math.abs(this.lv(o.f) - lv) * 10 + k; if (c < far) { far = c; best = [o, w]; } } }); return best && this.put(...best); } // 最近的那一件：耍廢的時候用
  // ---- 排時間 ----
  add(d, o) { const t0 = this.T; this.T += d; this.segs.push({ t0, t1: this.T, f: this.me.f, wear: this.wear, prop: this.prop, ...o }); }
  straight(to, from = this.me.at) { this.trail([from, to]); this.me.at = to; }
  trail(path) { const cum = [0]; for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])); const L = cum[cum.length - 1], w0 = this.walked[this.walked.length - 1][1]; if (L < 0.05) return; this.add(L / (this.rush ? 5 : pace(L)), { k: 'walk', path, cum, L, w0, rush: this.rush }); this.walked.push([this.T, w0 + L]); }
  walk(to) { this.trail(this.nav(this.me.f).path(this.me.at, to)); this.me.at = to; }
  go(f, to) { // 走到某一層的某個點，隔層就搭電梯
    const { me } = this; for (const p of me.back || []) this.straight(p); me.back = null;
    if (me.f !== f) { this.walk(this.gate); this.straight(this.cab); const a = this.lv(me.f), b = this.lv(f), n = Math.abs(b - a), r0 = this.rode[this.rode.length - 1][1]; this.add(0.6 + 0.5 * n, { k: 'ride', a, b, r: -Math.PI / 2 }); this.rode.push([this.T, r0 + n]); this.rides.push(this.T); me.f = f; this.straight(this.gate, this.cab); }
    this.walk(to);
  }
  live(e) { // 一件事：走過去、坐下或躺下、做、站起來
    const s = e.at, go = this.T, n = this.events.length; if (!this.me) { this.me = { f: s.f, at: s.s }; this.car0 = this.lv(s.f); } else { this.wear = e.on || e.wear || 'day'; this.prop = e.bring || null; this.rush = e.rush; this.go(s.f, s.s); for (const p of e.via || []) this.straight(p); if (e.via) this.me.back = [...e.via].reverse().slice(1).concat([s.s]); }
    this.rush = 0; const stand = !s.p, P = s.p || this.me.at, from = this.me.at, mv = stand ? 0 : Math.max(0.5, Math.hypot(P[0] - from[0], P[1] - from[1]) / 2.1); this.wear = e.wear || 'day'; this.prop = null;
    const base = { x: P[0], z: P[1], y: s.y, r: s.r, h: e.sink ?? s.h, pose: e.pose, prop: e.prop, towel: e.towel, quilt: e.quilt, foam: e.foam, wet: e.wet, dark: e.dark, fx: e.fx, from };
    if (mv && n) this.add(mv, { k: 'in', ...base }); const a = this.T, secs = e.laps ? e.laps.n * loop(e.laps).P / e.laps.v : e.secs || 4; this.add(secs, { k: 'act', ...base, laps: e.laps }); const b = this.T; if (mv && !e.last) this.add(mv * 0.8, { k: 'out', ...base, dark: 0 }); if (e.laps) { const v = this.swum[this.swum.length - 1][1]; this.swum.push([a, v], [b, v + (b - a) * e.laps.v]); }
    this.events.push({ id: e.id, name: e.name, going: e.going, say: [].concat(e.say || []), h: e.h, h1: e.h + (e.m || 20) / 60, go, t: a, t1: b, f: s.f, level: this.lv(s.f), gain: e.gain || 0, item: s.i, ...e.keep }); this.me.at = from;
  }
  // ---- 某一刻 ----
  seg(t) { const S = this.segs; let a = 0, b = S.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (S[m].t0 <= t) a = m; else b = m - 1; } return a; }
  now(t) { const E = this.events; let i = 0; while (i < E.length - 1 && E[i + 1].go <= t) i++; return i; } // 正在做（或正要去做）第幾件事
  hour(t) { const E = this.events, i = this.now(t), e = E[i], p = E[i - 1], k = (a, b) => Math.min(1, Math.max(0, (t - a) / (b - a || 1))); return t < e.t ? (p ? p.h1 + (e.h - p.h1) * k(e.go, e.t) : e.h) : e.h + (e.h1 - e.h) * k(e.t, i < E.length - 1 ? E[i + 1].go : e.t1); }
  when(h) { let a = 0, b = this.total; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (this.hour(m) < h) a = m; else b = m; } return b; } // 幾點鐘是第幾秒
  sum(list, t) { let i = 1; while (i < list.length && list[i][0] < t) i++; if (i >= list.length) return list[list.length - 1][1]; const [a, u] = list[i - 1], [b, v] = list[i]; return u + (v - u) * Math.min(1, Math.max(0, (t - a) / (b - a || 1))); }
  tally(t) { return { steps: Math.round(this.sum(this.walked, t) / STEP), floors: this.rode.reduce((n, [a, v]) => (a <= t + 1e-6 ? v : n), 0), rides: this.rides.filter((x) => x <= t + 1e-6).length, swim: this.sum(this.swum, t) }; }
  place(s, t) { // 這一段在 t 的時候，人的位置和姿勢
    const u = t - s.t0, q = Math.min(1, Math.max(0, u / (s.t1 - s.t0))), e = q * q * (3 - 2 * q), haul = ['box', 'pillow', 'duck', 'sack'].includes(s.prop);
    if (s.k === 'walk') { const d = s.L * q; let i = 1; while (i < s.cum.length - 1 && s.cum[i] < d) i++; const a = s.path[i - 1], b = s.path[i], k = (d - s.cum[i - 1]) / (s.cum[i] - s.cum[i - 1] || 1); return { x: a[0] + (b[0] - a[0]) * k, y: 0, z: a[1] + (b[1] - a[1]) * k, r: Math.atan2(b[0] - a[0], b[1] - a[1]), pose: { name: s.rush ? 'dash' : haul ? 'haul' : 'walk', t: ((s.w0 + d) * Math.PI) / STEP } }; }
    if (s.k === 'ride') return { x: this.cab[0], y: 0, z: this.cab[1], r: s.r, pose: { name: haul ? 'carry' : 'stand', t }, lift: s.a + (s.b - s.a) * e };
    const pose = { name: s.pose, t: u + s.t0 * 0.37, h: s.h }; if (s.k === 'act') return s.laps ? { ...lap(s.laps, u), y: s.y, pose } : { x: s.x, y: s.y, z: s.z, r: s.r, pose };
    const k = s.k === 'in' ? e : 1 - e, hop = s.wet ? Math.sin(Math.PI * Math.min(1, q * 2.2)) * 0.4 * (s.k === 'in') : 0; return { x: s.from[0] + (s.x - s.from[0]) * k, y: s.y * k + hop, z: s.from[1] + (s.z - s.from[1]) * k, r: s.r, pose: s.k === 'in' ? pose : { name: 'stand', t } };
  }
  at(t) {
    t = Math.min(this.total - 1e-4, Math.max(0, t)); const i = this.seg(t), s = this.segs[i], p = this.segs[i - 1], me = this.place(s, t), n = this.now(t), ev = this.events[n], dur = s.k === 'in' || s.k === 'out' ? s.t1 - s.t0 : 0.3, q = Math.min(1, (t - s.t0) / dur);
    let was = null, r = me.r; if (p && q < 1) { const b = this.place(p, p.t1 - 1e-4); was = b.pose; let d = (me.r - b.r) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; r = b.r + d * (q * q * (3 - 2 * q)); }
    let ride = null; for (let j = i; j >= 0 && !ride; j--) if (this.segs[j].k === 'ride') ride = this.segs[j]; const doing = s.k === 'act' || s.k === 'in', act = t >= ev.t && t < ev.t1, k = act ? (t - ev.t) / (ev.t1 - ev.t) : 0;
    return { ...me, r, was, q, t, n, ev, k, busy: act, f: this.lv(s.f), lift: me.lift ?? (ride ? ride.b : this.car0), riding: s.k === 'ride' ? [s.a, s.b] : null, wear: s.wear, prop: s.k === 'out' ? null : s.prop, towel: !!s.towel && doing, quilt: s.k === 'act' && s.quilt, foam: !!s.foam && doing, wet: !!s.wet && doing, dark: s.k === 'act' && s.dark ? s.dark(k) : 0, fx: s.k === 'act' ? s.fx : null, hour: this.hour(t), say: act ? ev.say[Math.min(ev.say.length - 1, Math.floor(k * ev.say.length))] || '' : (ev.going && t < ev.t && (typeof ev.going === 'function' ? ev.going((t - ev.go) / (ev.t - ev.go || 1)) : ev.going)) || '' };
  }
}
// 沿著泳道來回游，兩頭轉一個小半圓。a：半圓半徑
function loop({ z0, z1, a }) { const L = Math.max(0.2, z1 - z0); return { L, P: 2 * L + TAU * a }; }
function lap(o, u) { const { x, z0, z1, a, v } = o, { L, P } = loop(o), d = (u * v) % P, h = Math.PI * a; if (d < L) return { x: x + a, z: z1 - d, r: Math.PI }; if (d < L + h) { const q = (d - L) / a; return { x: x + a * Math.cos(q), z: z0 - a * Math.sin(q), r: Math.PI + q }; } if (d < 2 * L + h) return { x: x - a, z: z0 + (d - L - h), r: TAU }; const q = (d - 2 * L - h) / a; return { x: x - a * Math.cos(q), z: z1 + a * Math.sin(q), r: TAU + q }; }
