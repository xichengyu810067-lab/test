// 改隔間的每一個動作：換用途、切成兩間、併掉隔壁、拉牆、整層換格局、全棟加減房間。家具跟著自己的房間走，放不下的先收起來。
import { USES, WALLS, MAX, MIN, needs, least, planOf, classicPlan, cleanPlan, snapCut, lay, roomAt, roomName, garageEnd, usesFor } from './rooms.js';
import { frame, frameOf, serverOf, footprint, fixedItems, defaultItems, FLOORS, DEFAULT_ORDER } from './plan.js';
import { ITEMS } from './catalog.js';
import { furnish, starter, lacks } from './arrange.js';
import { blocks } from './fit.js';

const r2 = (n) => Math.round(n * 100) / 100, J = JSON.stringify, over = (a, b, g) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > g && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > g, within = (a, b) => a[0] >= b[0] - 0.03 && a[1] >= b[1] - 0.03 && a[2] <= b[2] + 0.03 && a[3] <= b[3] + 0.03;
const copy = (p) => ({ L: p.L.map((r) => ({ ...r })), N: { ...p.N }, R: p.R.map((r) => ({ ...r })) }), GEAR = new Set(['rack', 'crac', 'ups', 'gas', 'panel']);
export const FLOOR_LIST = ['garage', ...DEFAULT_ORDER], levelOf = (D, floor) => (floor === 'garage' ? 1 : D.order.indexOf(floor) + 2);
// 還空著的樓層：一整片空地，只有衛浴。機房在這一層的話，機房留著。raw：外牆的窗戶照原本的格局，不因為還空著就變小
export const rawPlan = (fr, server) => ({ raw: 1, L: [...(server ? [{ id: 'a', u: 'empty', z: fr.zones.B[1], w: 'open' }, { id: 'b', u: 'server', z: fr.d, w: 'glass' }] : [{ id: 'a', u: 'empty', z: fr.d, w: 'open' }])], N: { id: 'n', u: 'empty' }, R: [{ id: 'r', u: 'bath', z: fr.bath }, { id: 's', u: 'pipe', z: fr.d }] });
const bare = (D, floor) => D.later.includes(floor) && !D.plans[floor]; // 還空著，也還沒畫過隔間
export const planIn = (D, floor, fr = frameOf(D)) => (bare(D, floor) ? rawPlan(fr, serverOf(fr) === floor) : planOf(floor, fr));
// 3D 和小人看到的房子：還空著、也沒畫過隔間的樓層就是一整片空地
const RAW = new Map(), rawOf = (fr, server) => { const k = fr.key + server; if (!RAW.has(k)) RAW.set(k, rawPlan(fr, server)); return RAW.get(k); };
export const shownPlans = (D) => { const late = D.later.filter((f) => !D.plans[f]); if (!late.length) return D.plans; const fr = frameOf(D), s = serverOf(fr); return { ...D.plans, ...Object.fromEntries(late.map((f) => [f, rawOf(fr, s === f)])) }; };
export const serverOn = (D) => serverOf(frameOf(D)); // 伺服器機房在哪一層，沒有就是 null
export function find(plan, id) { if (plan.N.id === id) return { side: 'N', i: 0, r: plan.N, list: [plan.N] }; for (const side of ['L', 'R']) { const i = plan[side].findIndex((r) => r.id === id); if (i >= 0) return { side, i, r: plan[side][i], list: plan[side] }; } return null; }
const start = (plan, side, i, fr) => (i ? plan[side][i - 1].z : side === 'R' ? fr.lift : 0);
export const depthOf = (plan, side, i, fr) => plan[side][i].z - start(plan, side, i, fr);
const newId = (plan) => { const used = new Set([...plan.L, ...plan.R].map((r) => r.id).concat('n')); for (const n of ['', 1, 2, 3]) for (const c of 'abcdefghijklmopqrstuvwxyz') if (!used.has(c + n)) return c + n; };

// 每件家具算哪一間的：站在走道上的算旁邊那間
const home = (lo, i) => roomAt(lo, i.x, i.z) || lo.L.find((r) => i.z <= r.b) || lo.L[lo.L.length - 1];
// 把自己擺過的家具放進新的房間：原地放得下就不動（隔壁沒有牆的話，伸過去一點沒關係），不行就找同一間裡最近的空位，真的塞不下才收起來
function settle(floor, fr, out, mine, racks, top) {
  const bl = blocks(floor, fr, racks, { kind: 'none' }, top), gone = []; const area = (i) => ITEMS[i.t].s[0] * ITEMS[i.t].s[1];
  for (const [i, room] of [...mine].sort((p, q) => area(q[0]) - area(p[0]))) {
    const flat = ITEMS[i.t].flat, free = (j, near) => { const a = footprint(j); return (near ? room.box : [[0, 0, fr.w, fr.d]]).some((b) => within(a, b)) && !bl.some(([q, , soft]) => !(flat && soft) && over(a, q, flat ? 0.06 : 0.025)) && (flat || !out.some((k) => !ITEMS[k.t].flat && over(a, footprint(k), 0.025))); };
    if (free(i)) { out.push(i); continue; } let best = null; const [x0, x1] = [Math.min(...room.box.map((b) => b[0])), Math.max(...room.box.map((b) => b[2]))];
    for (const turn of [0, 90, 270, 180]) for (let z = room.a + 0.1; z < room.b; z += 0.1) for (let x = x0 + 0.1; x < x1; x += 0.1) { const k = Math.hypot(x - i.x, z - i.z) + (turn ? 0.6 : 0); if (best && k >= best.k) continue; const j = { ...i, x: r2(x), z: r2(z), r: (i.r + turn) % 360 }; if (free(j, 1)) best = { k, j }; }
    if (best) out.push(best.j); else gone.push(i.t);
  } return gone;
}

// 換上新的隔間。fresh 是要重新擺家具的房間；to 是換成別的房子大小時的新尺寸
export function apply(D, floor, next, { fresh = [], to = D.size } = {}) {
  const a = frameOf(D), raw = bare(D, floor), had = !!D.plans[floor], from = raw ? null : planOf(floor, a), A = from && lay(floor, a, from), again = new Set(fresh); next = copy(next);
  for (const r of [...next.L, next.N, ...next.R]) { const o = from && find(from, r.id); if (!o || o.r.u !== r.u || again.has(r.id)) { again.add(r.id); delete r.own; } else if (!had) r.own = 1; } // 第一次改的時候，沒動到的房間維持原本的家具
  next = cleanPlan(next, floor, frame(to)); if (!next) return null; const fr = frame(to, { ...D.plans, [floor]: next }), B = lay(floor, fr), out = [], mine = [], cur = raw ? [] : had ? D.items[floor] : [...D.items[floor], ...fixedItems(floor, a, D.racks).filter((i) => !GEAR.has(i.t)).map((i, k) => ({ id: `${floor}-old${k}`, t: i.t, x: i.x, z: i.z, r: i.r }))];
  const sets = new Map(); for (const r of B.all) { const set = furnish(floor, fr, r, B), o = A && !again.has(r.id) && A.all.find((q) => q.id === r.id); if (!o) { out.push(...set); continue; } const was = new Map(furnish(floor, a, o, A).map((i) => [i.id, J(i)])), now = new Map(set.map((i) => [i.id, i])); sets.set(r.id, { r, o, was, now }); for (const i of set) if (!was.has(i.id) && !cur.some((j) => j.id === i.id)) out.push(i); }
  if (A) for (const i of cur) {
    const s = sets.get(home(A, i).id); if (!s) continue; if (s.was.get(i.id) === J(i)) { if (s.now.has(i.id)) out.push({ ...s.now.get(i.id) }); continue; }
    const { r, o } = s, edge = (v, a0, b0, a1, b1) => (v - a0 <= b0 - v ? Math.min(a1 + v - a0, b1) : Math.max(b1 - (b0 - v), a1)), [x0, , x1] = o.main, [u0, , u1] = r.main; mine.push([{ ...i, x: r2(i.x > x1 + 0.01 ? u1 + i.x - x1 : edge(i.x, x0, x1, u0, u1)), z: r2(edge(i.z, o.a, o.b, r.a, r.b)) }, r]); // 靠哪面牆，就跟著哪面牆走
  }
  const gone = settle(floor, fr, out, mine, D.racks, D.order[3] === floor), seen = new Set(); for (const i of out) { let id = i.id; while (seen.has(id)) id += 'b'; seen.add(id); i.id = id; }
  D.plans = { ...D.plans, [floor]: next }; D.items[floor] = out; D.later = D.later.filter((f) => f !== floor); return { gone, short: B.all.filter((r) => again.has(r.id)).flatMap((r) => lacks(r.u, out.filter((i) => home(B, i) === r))) };
}

// 往外推到可以切的地方：電梯和衛浴門口不能有牆
const push = (z, fr, dir) => { const s = snapCut(z, fr); if (dir > 0 ? s >= z - 0.01 : s <= z + 0.01) return s; const stops = [fr.zones.F[3], fr.zones.B[1], r2(fr.lift + 1.05)]; return dir > 0 ? stops.find((q) => q >= z) ?? s : [...stops].reverse().find((q) => q <= z) ?? s; };
// 太淺的房間跟隔壁借一點：隔壁也要留夠自己用的
function grow(plan, side, i, need, fr) {
  if (side === 'N') return; const list = plan[side], locked = (k) => k < 0 || k >= list.length - 1 || (side === 'L' && list[k].u === 'garage'), can = (z, d) => (side === 'L' ? push(z, fr, d) : r2(z)), spare = (r) => (['empty', 'hall', 'pipe'].includes(r.u) ? MIN : needs(r.u, side));
  if (depthOf(plan, side, i, fr) >= need - 0.01) return; const a = start(plan, side, i, fr), b = list[i].z;
  if (!locked(i)) { const z = can(a + need, 1), room = list[i + 1].z - spare(list[i + 1]); if (z <= room + 0.01) { list[i].z = z; return; } } if (!locked(i - 1)) { const z = can(b - need, -1), room = start(plan, side, i - 1, fr) + spare(list[i - 1]); if (z >= room - 0.01) { list[i - 1].z = z; return; } }
  if (!locked(i)) { const z = can(Math.max(b, list[i + 1].z - spare(list[i + 1])), -1); if (z > b) list[i].z = z; } if (!locked(i - 1) && list[i].z - a < need) { const z = can(Math.min(a, Math.max(list[i].z - need, start(plan, side, i - 1, fr) + spare(list[i - 1]))), 1); if (z < a) list[i - 1].z = z; }
}
// 伺服器機房一棟只有一間：搬到新的地方，舊的那間就空出來
function others(D, floor) { for (const f of FLOOR_LIST) if (f !== floor) { const late = D.later, o = planOf(f, frameOf(D)).L.find((r) => r.u === 'server'); if (!o) continue; D.later = late.filter((k) => k !== f); setUse(D, f, o.id, 'empty'); D.later = late; } } // 空著的樓層清掉機房以後，還是空著
function evict(D, floor, plan, id) { const fresh = []; for (const r of plan.L) if (r.id !== id && r.u === 'server') { Object.assign(r, { u: 'empty', w: 'open' }); delete r.n; delete r.gap; fresh.push(r.id); } others(D, floor); return fresh; }

// 空房間很大的時候，只拿夠用的一塊，剩下的還是空房間。怕水、怕熱、不用看街景的靠後院，其他的靠馬路
const BACK = ['server', 'power', 'bath', 'spa', 'sauna', 'laundry', 'closet', 'storage', 'kitchen'], nice = (u) => needs(u, 'L') * 1.35;
function carve(plan, i, u, fr) {
  const r = plan.L[i], a = start(plan, 'L', i, fr), b = r.z, max = nice(u) * 1.9, ok = (d) => d >= needs(u, 'L') - 0.01 && d <= max; if (r.u !== 'empty' || u === 'empty' || plan.L.length >= MAX.L || b - a <= max + MIN) return; const back = BACK.includes(u), stops = [fr.zones.B[1], fr.zones.F[3]];
  const z = back ? stops.find((v) => ok(b - v)) ?? push(b - nice(u), fr, -1) : [...stops].reverse().find((v) => ok(v - a)) ?? push(a + nice(u), fr, 1); if (z - a < MIN || b - z < MIN) return; const [p, q] = back ? [a, z] : [z, b], g = (fr.stair + fr.lift) / 2, rest = { id: newId(plan), u: q - p < 2.4 && p < g && q > g ? 'hall' : 'empty', z: q, w: 'open' }; // 剩下窄窄一條、又在電梯門口，就當梯廳 plan.L.splice(back ? i : i + 1, 0, rest); if (!back) r.z = z;
}
export function setUse(D, floor, id, u) {
  const fr = frameOf(D), plan = copy(planIn(D, floor, fr)), q = find(plan, id); if (!q || !USES[u] || (u !== 'garage' && !usesFor(q.side, floor).includes(u))) return null; const r = q.r; if (q.side === 'L' && u !== 'garage') { carve(plan, q.i, u, fr); q.i = plan.L.indexOf(r); } r.u = u; delete r.n; delete r.gap; if (q.side === 'L') r.w = USES[u].w;
  const more = u === 'server' ? evict(D, floor, plan, id) : []; if (u === 'garage') { if (q.i) return null; const z = garageEnd(fr); if (plan.L.length === 1) plan.L.push({ id: newId(plan), u: 'empty', z: fr.d, w: 'open' }); while (plan.L.length > 2 && plan.L[1].z < z + MIN) plan.L.splice(1, 1); r.z = z; } else grow(plan, q.side, q.i, needs(u, q.side), fr);
  return apply(D, floor, plan, { fresh: [id, ...more] });
}
export function redo(D, floor, id) { const plan = copy(planIn(D, floor)); return find(plan, id) && apply(D, floor, plan, { fresh: [id] }); } // 重新擺這一間的家具

// 可以在哪裡切：兩邊都至少要留 MIN；先滿足原本那間要的大小，再盡量切在中間
function cutAt(plan, side, i, fr, first = MIN, second = MIN) {
  const a = start(plan, side, i, fr), b = plan[side][i].z, m = (a + b) / 2, lo = a + least(plan[side][i]); let best = null; for (let t = lo; t <= b - MIN + 0.001; t += 0.05) { const z = side === 'L' ? snapCut(t, fr) : r2(t); if (z < lo - 0.01 || z > b - MIN + 0.01) continue; const k = Math.abs(z - m) + Math.max(0, first - (z - a)) * 4 + Math.max(0, second - (b - z)) * 4; if (!best || k < best.k) best = { k, z }; } return best && best.z;
}
export function canSplit(plan, id, fr) { const q = find(plan, id); return !!q && q.side !== 'N' && q.r.u !== 'garage' && q.list.length < MAX[q.side] && cutAt(plan, q.side, q.i, fr) != null; }
export function split(D, floor, id, u = 'empty') {
  const fr = frameOf(D), plan = copy(planIn(D, floor, fr)), q = find(plan, id); if (!canSplit(plan, id, fr)) return null; const z = cutAt(plan, q.side, q.i, fr, needs(q.r.u, q.side), needs(u, q.side)), nid = newId(plan), fresh = { id: nid, u, z: q.r.z, ...(q.side === 'L' && { w: USES[u].w }) };
  q.r.z = z; q.list.splice(q.i + 1, 0, fresh); const more = u === 'server' ? evict(D, floor, plan, nid) : []; const got = apply(D, floor, plan, { fresh: [nid, ...more] }); return got && { ...got, id: nid };
}
export const canAbsorb = (plan, id, dir) => { const q = find(plan, id), o = q && q.side !== 'N' && q.list[q.i + dir]; return o && o.u !== 'garage' && q.r.u !== 'garage' ? o : null; };
export function absorb(D, floor, id, dir) { const plan = copy(planIn(D, floor)), q = find(plan, id); if (!canAbsorb(plan, id, dir)) return null; if (dir > 0) q.r.z = q.list[q.i + 1].z; q.list.splice(q.i + dir, 1); return apply(D, floor, plan); }
export function shift(D, floor, id, dir) { // 跟隔壁換位置，深度各自帶著走
  const fr = frameOf(D), plan = copy(planIn(D, floor, fr)), q = find(plan, id); if (!canAbsorb(plan, id, dir)) return null; const k = Math.min(q.i, q.i + dir), [p, n] = [q.list[k], q.list[k + 1]], a = start(plan, q.side, k, fr), end = n.z, z = a + (n.z - p.z); q.list.splice(k, 2, n, p); n.z = q.side === 'L' ? snapCut(z, fr) : r2(z); p.z = end; if (q.side === 'L') { if (n.z < a + least(n)) n.z = push(a + least(n), fr, 1); if (n.z > end - least(p)) n.z = push(end - least(p), fr, -1); if (n.z < a + least(n) - 0.01) return null; } return apply(D, floor, plan);
}
// 牆可以拉到哪裡：[最前, 最後]；鎖住的回傳 null
export function cutRange(plan, side, i, fr) { const l = plan[side]; if (i < 0 || i >= l.length - 1 || l[i].u === 'garage') return null; const lo = r2(start(plan, side, i, fr) + least(l[i])), hi = r2(l[i + 1].z - least(l[i + 1])); return lo <= hi + 0.01 ? [lo, hi] : null; }
export function withCut(plan, side, i, z, fr) { const g = cutRange(plan, side, i, fr); if (!g) return plan; z = Math.min(g[1], Math.max(g[0], z)); if (side === 'L') { z = snapCut(z, fr); if (z < g[0] - 0.01) z = push(g[0], fr, 1); if (z > g[1] + 0.01) z = push(g[1], fr, -1); if (z < g[0] - 0.01) return plan; } const p = copy(plan); p[side][i].z = r2(z); return p; }
export const moveCut = (D, floor, side, i, z) => apply(D, floor, withCut(planIn(D, floor), side, i, z, frameOf(D)));
export function setWall(D, floor, id, w, gap) { const plan = copy(planIn(D, floor)), q = find(plan, id); if (!q || q.side !== 'L' || q.r.u === 'garage' || !WALLS[w]) return null; q.r.w = w; if (gap && (w === 'glass' || w === 'wall')) q.r.gap = 1; else delete q.r.gap; return apply(D, floor, plan); }
export function rename(D, floor, id, name) { const plan = copy(planIn(D, floor)), q = find(plan, id); if (!q) return null; name = String(name || '').trim().slice(0, 8); if (name && name !== USES[q.r.u].n) q.r.n = name; else delete q.r.n; return apply(D, floor, plan); }
export function reset(D, floor) { const p = { ...D.plans }; delete p[floor]; D.plans = p; D.items[floor] = defaultItems(floor, frameOf(D), D.pool.kind); D.later = D.later.filter((f) => f !== floor); if (serverOf(frame(D.size)) === floor) others(D, floor); } // 恢復原本的格局。原本就有機房的那一層，別層的機房要讓出來

// 整層一次換好的格局。z：A 梯廳前緣、B 梯廳後緣、E 後院
const P = (l, n, r) => (fr) => { const A = fr.zones.F[3], B = fr.zones.B[1], at = { A, B, E: fr.d, G: garageEnd(fr), h: r2(A * 0.5), q: r2(A * 0.6) }, z = (v) => (typeof v === 'string' ? at[v] : v); return { L: l.map(([u, e, w, gap], i) => ({ id: 'abcdef'[i], u, z: z(e), w: w || USES[u].w, ...(gap && { gap: 1 }) })), N: { id: 'n', u: n === 'shrine' && fr.key === 's' ? 'read' : n }, R: r.map((u, i) => ({ id: 'rst'[i], u: i && fr.d - fr.bath < needs(u, 'R') ? 'storage' : u, z: i === r.length - 1 ? fr.d : fr.bath })) }; };
export const PRESETS = [
  { id: 'family', n: '客餐廚', on: 'up', f: P([['living', 'A'], ['dining', 'B'], ['kitchen', 'E']], 'bar', ['bath', 'laundry']) },
  { id: 'suite', n: '主臥套房', on: 'up', f: P([['bedroom', 'A'], ['closet', 'B', 'open'], ['spa', 'E', 'wall', 1]], 'vanity', ['bath', 'laundry']) },
  { id: 'two', n: '兩間臥室', on: 'up', f: P([['bedroom', 'A'], ['hall', 'B'], ['bedroom', 'E']], 'read', ['bath', 'bath']) },
  { id: 'three', n: '三間房', on: 'up', f: P([['guest', 'h'], ['kids', 'A'], ['hall', 'B'], ['bedroom', 'E']], 'read', ['bath', 'laundry']) },
  { id: 'elder', n: '孝親樓層', on: 'up', f: P([['tea', 'A', 'open'], ['hall', 'B'], ['elder', 'E']], 'shrine', ['bath', 'storage']) },
  { id: 'kids', n: '小孩樂園', on: 'up', f: P([['playground', 'A'], ['hall', 'B'], ['kids', 'E']], 'read', ['bath', 'storage']) },
  { id: 'media', n: '唱歌看電影', on: 'up', f: P([['ktv', 'A'], ['hall', 'B'], ['cinema', 'E']], 'bar', ['bath', 'storage']) },
  { id: 'games', n: '遊戲樓層', on: 'up', f: P([['billiards', 'B'], ['game', 'E']], 'arcade', ['bath', 'storage']) },
  { id: 'fit', n: '運動樓層', on: 'up', f: P([['gym', 'A', 'open'], ['hall', 'B'], ['yoga', 'E']], 'green', ['bath', 'sauna']) },
  { id: 'work', n: '工作樓層', on: 'up', f: P([['studio', 'B'], ['workshop', 'E']], 'coffee', ['bath', 'storage']) },
  { id: 'jam', n: '樂團樓層', on: 'up', f: P([['music', 'A'], ['bar', 'B'], ['studio', 'E', 'glass']], 'arcade', ['bath', 'storage']) },
  { id: 'blank', n: '全部清空', on: 'all', f: (fr) => rawPlan(fr) },
  { id: 'cargym', n: '車庫和健身房', on: 'garage', f: P([['garage', 'G'], ['hall', 'B'], ['gym', 'E', 'glass', 1]], 'entry', ['bath', 'power']) },
  { id: 'carelder', n: '車庫和孝親房', on: 'garage', f: P([['garage', 'G'], ['hall', 'B'], ['elder', 'E']], 'entry', ['bath', 'power']) },
  { id: 'carshop', n: '車庫和工坊', on: 'garage', f: P([['garage', 'G'], ['hall', 'B'], ['workshop', 'E']], 'entry', ['bath', 'power']) },
  { id: 'cafe', n: '一樓開咖啡廳', on: 'garage', f: P([['bar', 'A'], ['dining', 'B'], ['kitchen', 'E']], 'entry', ['bath', 'power']) },
  { id: 'ground', n: '客餐廚搬到一樓', on: 'garage', f: P([['living', 'A'], ['dining', 'B'], ['kitchen', 'E']], 'entry', ['bath', 'power']) },
];
export const presetsFor = (floor) => PRESETS.filter((p) => p.on === 'all' || p.on === (floor === 'garage' ? 'garage' : 'up'));
export function preset(D, floor, id) {
  const p = PRESETS.find((q) => q.id === id), fr = frameOf(D); if (!p) return null; const plan = p.f(fr), used = new Set(plan.L.concat(plan.R).map((r) => r.id)); return apply(D, floor, plan, { fresh: [...used, 'n'] });
}

// 數一數、加一間、少一間。only：只管這一層，沒給就是全棟（還空著的樓層不算）
const listIn = (D, floor, fr) => { const p = planIn(D, floor, fr); return [...p.L.map((r, i) => ({ floor, side: 'L', i, r, h: depthOf(p, 'L', i, fr) })), { floor, side: 'N', i: 0, r: p.N, h: fr.nook }, ...p.R.map((r, i) => ({ floor, side: 'R', i, r, h: depthOf(p, 'R', i, fr) }))]; };
export const roomsIn = (D, only) => { const fr = frameOf(D); return only ? listIn(D, only, fr) : FLOOR_LIST.filter((f) => !D.later.includes(f)).sort((a, b) => levelOf(D, a) - levelOf(D, b)).flatMap((f) => listIn(D, f, fr)); };
export function addRoom(D, u, only) {
  const fr = frameOf(D), all = roomsIn(D, only), free = only ? [] : D.later.filter((k) => bare(D, k)).sort((a, b) => levelOf(D, a) - levelOf(D, b)).flatMap((f) => listIn(D, f, fr)), sides = USES[u].at, fits = (l, s, kinds, max = 99) => (sides.includes(s) ? l.filter((q) => q.side === s && kinds.includes(q.r.u) && q.r.u !== u && q.h >= needs(u, s) - 0.01 && q.h <= max) : []), snug = (l) => l.sort((p, q) => p.h - q.h)[0];
  for (const q of [snug(fits(all, 'R', ['empty'])), snug(fits(all, 'L', ['empty'], nice(u) * 1.9 + MIN)), snug(fits(all, 'R', ['pipe', 'storage'])), snug(fits(all, 'L', ['empty'])), fits(free, 'R', ['pipe'])[0], fits(free, 'L', ['empty'])[0]]) if (q) { const got = setUse(D, q.floor, q.r.id, u); if (got) return { ...got, floor: q.floor, id: q.r.id }; } // 剛好夠大的空房間先用，再來是管道間和儲藏室，再來是一大片空地，最後才動到還空著的樓層
  const big = all.filter((x) => x.side !== 'N' && sides.includes(x.side) && !['garage', 'server'].includes(x.r.u) && x.h - needs(x.r.u, x.side) >= needs(u, x.side) && canSplit(planIn(D, x.floor, fr), x.r.id, fr)).sort((p, o) => o.h - needs(o.r.u, o.side) - (p.h - needs(p.r.u, p.side))); // 都滿了，就從最寬裕的那間切一塊
  for (const x of big) { const p = planIn(D, x.floor, fr), z = cutAt(p, x.side, x.i, fr, needs(x.r.u, x.side), needs(u, x.side)), a = start(p, x.side, x.i, fr); if (z - a < needs(x.r.u, x.side) - 0.01 || p[x.side][x.i].z - z < needs(u, x.side) - 0.01) continue; const got = split(D, x.floor, x.r.id, u); if (got) return { ...got, floor: x.floor }; }
  return null;
}
export function dropRoom(D, u, only) { const q = roomsIn(D, only).filter((x) => x.r.u === u).pop(); if (!q) return null; const got = setUse(D, q.floor, q.r.id, 'empty'); return got && { ...got, floor: q.floor, id: q.r.id }; }

// 換房子大小：改過的隔間照比例搬過去
export function resizePlan(D, floor, size) {
  const a = frame(D.size), b = frame(size), mapped = (v, p, q) => { for (let i = 1; i < p.length; i++) if (v <= p[i] + 0.001 || i === p.length - 1) return q[i - 1] + ((v - p[i - 1]) / (p[i] - p[i - 1])) * (q[i] - q[i - 1]); }, stops = (f) => [0, f.zones.F[3], f.zones.B[1], r2(f.lift + 1.05), f.d], strip = (f) => [f.lift, f.bath, f.d], p = copy(D.plans[floor]);
  for (const r of p.L) r.z = r.u === 'garage' ? garageEnd(b) : r2(mapped(r.z, stops(a), stops(b))); for (const r of p.R) r.z = r2(mapped(r.z, strip(a), strip(b))); const late = D.later; D.later = late.filter((f) => f !== floor); apply(D, floor, p, { to: size }); D.later = late;
}

// 樓層叫什麼：挑最重要的一兩間。沒改過的、只是把牆移一移的，照原本的名字
const kinds = (p) => [...p.L, p.N, ...p.R].map((r) => r.u + (r.n || '')).sort().join();
export function floorName(D, floor, short) {
  if (floor === 'pool') return null; if (!D.plans[floor] || D.plans[floor].raw || kinds(D.plans[floor]) === kinds(classicPlan(floor, frameOf(D)))) return short ? FLOORS[floor].short : FLOORS[floor].name;
  const p = D.plans[floor], seen = new Set(), list = [...p.L, ...p.R, p.N].map((r, i) => ({ r, k: USES[r.u].v * (p.N === r ? 0.4 : 1) + (r.n ? 0.5 : 0) - i * 0.01 })).sort((x, y) => y.k - x.k).filter((q, i) => q.k > (i ? 0.95 : 0.4)).map((q) => q.r.n || (short && USES[q.r.u].s) || USES[q.r.u].n).filter((n) => !seen.has(n) && seen.add(n));
  if (!list.length) return short ? '空的' : '空的樓層'; return short ? list[0] : list.slice(0, 2).join('與');
}
