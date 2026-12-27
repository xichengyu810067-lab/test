// 改隔間的每一個動作：換用途、切成兩間、併掉隔壁、拉牆、整層換格局、全棟加減房間。家具跟著自己的房間走，放不下的先收起來。
import { USES, WALLS, MAX, MIN, needs, least, classicPlan, blankPlan, isBlank, cleanPlan, snapCut, lay, roomAt, garageEnd, usesFor, softer, spotsOf } from './rooms.js';
import { frame, frameOf, footprint, DEFAULT_ORDER } from './plan.js';
import { ITEMS } from './catalog.js';
import { furnish, furnishAll, lacks, needOf, INROW } from './arrange.js';
import { plain, wear, cleanPaint } from './paint.js';
import { blocks, issues } from './fit.js';

const r2 = (n) => Math.round(n * 100) / 100, J = JSON.stringify, over = (a, b, g) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > g && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > g, within = (a, b) => a[0] >= b[0] - 0.03 && a[1] >= b[1] - 0.03 && a[2] <= b[2] + 0.03 && a[3] <= b[3] + 0.03;
const copy = (p) => ({ L: p.L.map((r) => ({ ...r })), N: { ...p.N }, R: p.R.map((r) => ({ ...r })) });
export const FLOOR_LIST = ['garage', ...DEFAULT_ORDER], levelOf = (D, floor) => (floor === 'garage' ? 1 : D.order.indexOf(floor) + 2);
export const planIn = (D, floor) => D.plans[floor], emptyFloor = (D, floor) => isBlank(D.plans[floor]) && !D.items[floor].length; // emptyFloor：還沒動過的空樓層
export function find(plan, id) { if (plan.N.id === id) return { side: 'N', i: 0, r: plan.N, list: [plan.N] }; for (const side of ['L', 'R']) { const i = plan[side].findIndex((r) => r.id === id); if (i >= 0) return { side, i, r: plan[side][i], list: plan[side] }; } return null; }
const start = (plan, side, i, fr) => (i ? plan[side][i - 1].z : side === 'R' ? fr.lift : 0);
export const depthOf = (plan, side, i, fr) => plan[side][i].z - start(plan, side, i, fr);
const newId = (plan) => { const used = new Set([...plan.L, ...plan.R].map((r) => r.id).concat('n')); for (const n of ['', 1, 2, 3]) for (const c of 'abcdefghijklmopqrstuvwxyz') if (!used.has(c + n)) return c + n; };

// 每件家具算哪一間的：站在走道上的算旁邊那間
export const home = (lo, i) => roomAt(lo, i.x, i.z) || lo.L.find((r) => i.z <= r.b) || lo.L[lo.L.length - 1];
// 把自己擺過的家具放進新的房間：原地放得下就不動（隔壁沒有牆的話，伸過去一點沒關係），不行就找同一間裡最近的空位，真的塞不下才收起來
function settle(floor, fr, out, mine, top, alt) { // alt(i, room, gone)：這件塞不下的時候，可以改放哪幾件小一點的
  const bl = blocks(floor, fr, { kind: 'none' }, top), gone = []; const area = (i) => ITEMS[i.t].s[0] * ITEMS[i.t].s[1];
  const place = (i, room) => {
    const flat = ITEMS[i.t].flat, free = (j, near) => { const a = footprint(j); return (near ? room.box : [[0, 0, fr.w, fr.d]]).some((b) => within(a, b)) && !bl.some(([q, , soft]) => !(flat && soft) && over(a, q, flat ? 0.06 : 0.025)) && (flat || !out.some((k) => !ITEMS[k.t].flat && over(a, footprint(k), 0.025))); };
    if (free(i)) return i; let best = null; const [x0, x1] = [Math.min(...room.box.map((b) => b[0])), Math.max(...room.box.map((b) => b[2]))];
    for (const turn of [0, 90, 270, 180]) for (let z = room.a + 0.1; z < room.b; z += 0.1) for (let x = x0 + 0.1; x < x1; x += 0.1) { const k = Math.hypot(x - i.x, z - i.z) + (turn ? 0.6 : 0); if (best && k >= best.k) continue; const j = { ...i, x: r2(x), z: r2(z), r: (i.r + turn) % 360 }; if (free(j, 1)) best = { k, j }; }
    return best && best.j;
  };
  for (const [i, room] of [...mine].sort((p, q) => area(q[0]) - area(p[0]))) { const j = place(i, room); if (j) { out.push(j); continue; } gone.push(i); for (const k of alt?.(i, room, gone) || []) { const q = place(k, room); if (q) { out.push(q); break; } } } return gone;
}
// 一整份清單放進新的隔間：每件各歸各的房間
export function settleAll(floor, fr, items, top) { const lo = lay(floor, fr), out = [], gone = settle(floor, fr, out, items.map((i) => [i, home(lo, i)]), top), order = new Map(items.map((i, k) => [i.id, k])); return { items: out.sort((a, b) => order.get(a.id) - order.get(b.id)), gone: gone.map((i) => i.t) }; }

// 機櫃、空調、鋼瓶、UPS、配電盤和儲電池，幾台是自己決定的：房間變大不會自己多，變小也不會偷偷少
const machine = (t) => INROW(t) || t === 'gas', spark = (t) => ['ups', 'panel', 'battery'].includes(t), yours = (t, u) => (u === 'server' && (machine(t) || spark(t))) || (u === 'power' && spark(t));
const added = (i, floor) => !/^s-/.test(i.id) && (!i.id.startsWith(`${floor}-`) || /^\w+-\d+b*$/.test(i.id)); // 自己加的，不是預設那一組裡的
const stood = (id) => `s-${id}`.slice(0, 24); // 放不下的時候先頂著用的那一件
// 換上新的隔間。fresh 是要重新擺家具的房間；to 是換成別的房子大小時的新尺寸；stay：機櫃、空調和 UPS 那些留著，不換成預設的那一組。own：自己加的家具也都留著
// 沒動過的房間，照新的大小換一整組；動過的房間，原本的東西留著，不會多出沒放過的
// 放不下、先收起來的記在 D.away，之後房間夠大就自己擺回來
export function apply(D, floor, next, { fresh = [], to = D.size, stay = false, own = false } = {}) {
  const a = frameOf(D), from = D.plans[floor], A = lay(floor, a, from), again = new Set(fresh), cur = D.items[floor]; next = copy(next);
  for (const r of [...next.L, next.N, ...next.R]) { const o = find(from, r.id); if (!o || o.r.u !== r.u || again.has(r.id)) { again.add(r.id); delete r.own; } }
  next = cleanPlan(next, floor, frame(to)); if (!next) return null; const fr = frame(to, { ...D.plans, [floor]: next }), B = lay(floor, fr), out = [], mine = [], put = D.away?.[floor] || []; let saved = false; const shed = [], goes = (i, u, to) => { const ok = own && added(i, floor) && (to === u || (ITEMS[i.t].g === '衛浴' ? USES[to].g === '洗香香' : !(machine(i.t) || spark(i.t)))); if (!ok && own && (added(i, floor) || machine(i.t))) shed.push(i.t); return ok; }; // saved：有沒有留住自己加的。goes：房間沒了，自己加的跟著搬過去；馬桶、浴缸只搬進另一間洗澡的，機櫃只搬進另一間機房。shed：自己加的東西和機櫃，這次被收走的，訊息會說
  const sets = new Map(); for (const r of B.all) { const set = furnish(floor, fr, r, B), o = !again.has(r.id) && A.all.find((q) => q.id === r.id); if (!o) { const [m, s] = [machine, spark].map((is) => stay && cur.some((i) => is(i.t) && yours(i.t, r.u) && yours(i.t, home(A, i).u) && home(B, i) === r)), swapped = (j) => own && !cur.some((i) => i.id === j.id) && cur.some((i) => added(i, floor) && home(B, i) === r && needOf(r.u, i.t)?.includes(j.t)); out.push(...set.filter((i) => (!yours(i.t, r.u) || !(spark(i.t) ? s : m)) && !swapped(i))); continue; } // swapped：預設的床拿掉、換成自己挑的那張，就不用再多一張
    const was = new Map(furnish(floor, a, o, A).map((i) => [i.id, J(i)])), now = new Map(set.map((i) => [i.id, i])), here = cur.filter((i) => home(A, i) === o), same = here.length === was.size && here.every((i) => was.get(i.id) === J(plain(i))) && !put.some((w) => w.room === r.id); sets.set(r.id, { r, o, was, now, same }); if (same) for (const i of set) if (!was.has(i.id) && !yours(i.t, r.u)) out.push(i); }
  for (const i of cur) {
    const s = sets.get(home(A, i).id); if (!s) { const r = home(B, i), u = home(A, i).u; if ((stay && yours(i.t, u) && yours(i.t, r.u)) || goes(i, u, r.u)) { mine.push([{ ...i }, r]); saved ||= added(i, floor); } else if (!own && (added(i, floor) || machine(i.t))) shed.push(i.t); continue; } if (s.was.get(i.id) === J(plain(i))) { const at = s.now.get(i.id); if (at) out.push(wear({ ...at }, i)); if (at || (s.same && !yours(i.t, s.r.u))) continue; }
    const { r, o } = s, edge = (v, a0, b0, a1, b1) => (v - a0 <= b0 - v ? Math.min(a1 + v - a0, b1) : Math.max(b1 - (b0 - v), a1)), [x0, , x1] = o.main, [u0, , u1] = r.main; mine.push([{ ...i, x: r2(i.x > x1 + 0.01 ? u1 + i.x - x1 : edge(i.x, x0, x1, u0, u1)), z: r2(edge(i.z, o.a, o.b, r.a, r.b)) }, r]); // 靠哪面牆，就跟著哪面牆走
  }
  // 換房子大小以後，一定要有的那件（床、沙發）塞不下，先放小一號的頂著
  const hold = (i, r, gone) => { const need = needOf(r.u, i.t), has = (j) => j !== i && need.includes(j.t) && home(B, j) === r; if (!need || out.some(has) || mine.some(([j]) => has(j) && !gone.includes(j))) return []; const big = ITEMS[i.t].s[0] * ITEMS[i.t].s[1], set = [...sets.get(r.id).now.values()].filter((j) => need.includes(j.t) && j.t !== i.t), rest = need.filter((t) => t !== i.t && ITEMS[t].s[0] * ITEMS[t].s[1] < big && !set.some((j) => j.t === t)).map((t) => ({ t, x: i.x, z: i.z, r: i.r })); return [...set, ...rest].map(({ t, x, z, r: turn }) => ({ id: stood(i.id), t, x, z, r: turn })); };
  const redone = (w) => again.has(w.room) && !added(w.i, floor) && (!(stay && yours(w.i.t, w.u)) || out.some((i) => i.id === w.i.id)); // 重新擺過的房間，預設那一組已經重來了，收著的預設家具就作廢；機櫃那些照數量留著
  const top = D.order[3] === floor, gone = settle(floor, fr, out, mine, top, to === D.size ? null : hold), swap = gone.map((i) => out.find((j) => j.id === stood(i.id))?.t).filter(Boolean), of = new Map(mine.map(([i, r]) => [i.id, r])), wait = put.map((w) => { if (!stay || find(next, w.room)) return w; const r = home(B, w.i); return { ...w, room: r.id, u: goes(w.i, w.u, r.u) ? r.u : w.u }; }).filter((w) => find(next, w.room)?.r.u === w.u && !redone(w)), spot = (w) => [w.i, B.all.find((r) => r.id === w.room)], held = wait.filter((w) => out.some((i) => i.id === stood(w.i.id))), left = [], seen = new Set();
  for (const w of held) { const t = out.filter((i) => i.id !== stood(w.i.id)); if (settle(floor, fr, t, [spot(w)], top).length) left.push(w.i); else out.splice(0, out.length, ...t); } left.push(...settle(floor, fr, out, wait.filter((w) => !held.includes(w)).map(spot), top)); // 原本那件回得來，頂著的那件就收掉
  const shut = [...gone.map((i) => ({ i, room: of.get(i.id).id, u: of.get(i.id).u })), ...wait.filter((w) => left.includes(w.i))];
  const { [floor]: _, ...rest } = D.away || {}; D.away = shut.length ? { ...rest, [floor]: shut } : rest; const at = new Map(cur.map((i, k) => [i.id, k])), nth = (i) => at.get(i.id) ?? cur.length; out.sort((p, q) => nth(p) - nth(q)); for (const i of out) { let id = i.id; while (seen.has(id)) id += 'b'; seen.add(id); i.id = id; }
  D.plans = { ...D.plans, [floor]: next }; D.items[floor] = out; if (D.paint?.[floor]) { const { [floor]: mine, ...rest } = D.paint; D.paint = { ...rest, ...cleanPaint({ [floor]: mine }, () => spotsOf(B).map((r) => r.id)) }; } // 房間不在了，刷過的顏色也跟著收掉
  return { gone: gone.map((i) => i.t), swap, shed, own: own && saved, again: wait.length - left.length, short: B.all.filter((r) => again.has(r.id)).flatMap((r) => lacks(r.u, out.filter((i) => home(B, i) === r))) };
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
// 空房間很大的時候，只拿夠用的一塊，剩下的還是空房間。怕水、怕熱、不用看街景的靠後院，其他的靠馬路
const BACK = ['server', 'power', 'bath', 'spa', 'sauna', 'laundry', 'closet', 'storage', 'kitchen'], nice = (u) => needs(u, 'L') * 1.35;
function carve(plan, i, u, fr, back0) {
  const r = plan.L[i], a = start(plan, 'L', i, fr), b = r.z, max = nice(u) * 1.9, ok = (d) => d >= needs(u, 'L') - 0.01 && d <= max; if (r.u !== 'empty' || u === 'empty' || plan.L.length >= MAX.L || b - a <= max + MIN) return; const back = back0 ?? BACK.includes(u), stops = [fr.zones.B[1], fr.zones.F[3]];
  const z = back ? stops.find((v) => ok(b - v)) ?? push(b - nice(u), fr, -1) : [...stops].reverse().find((v) => ok(v - a)) ?? push(a + nice(u), fr, 1); if (z - a < MIN || b - z < MIN) return; const [p, q] = back ? [a, z] : [z, b], g = (fr.stair + fr.lift) / 2, slim = q - p < 2.4 && p < g && q > g; if (slim && USES[u].w === 'open') return; const rest = { id: newId(plan), u: slim ? 'hall' : 'empty', z: q, w: 'open' }; // 剩下窄窄一條、又在電梯門口，就當梯廳；開放的房間直接用到底
  plan.L.splice(back ? i : i + 1, 0, rest); if (!back) r.z = z;
}
const nextT = (D) => Math.max(0, ...FLOOR_LIST.flatMap((f) => [...D.plans[f].L, ...D.plans[f].R, D.plans[f].N].map((r) => r.t || 0))) + 1; // 第幾個加的，減掉的時候從最近加的開始
export function setUse(D, floor, id, u) {
  const fr = frameOf(D), plan = copy(planIn(D, floor)), q = find(plan, id); if (!q || !USES[u] || q.r.u === u || (u !== 'garage' && !usesFor(q.side, floor).includes(u))) return null; const r = q.r, was = r.u; if (q.side === 'L' && u !== 'garage') { carve(plan, q.i, u, fr); q.i = plan.L.indexOf(r); } r.u = u; delete r.n; delete r.gap; delete r.was; if (q.side === 'L') r.w = USES[u].w; if (u === 'empty') { delete r.t; if (was !== 'empty') r.was = was; } else r.t = nextT(D);
  if (u === 'garage') { if (q.i) return null; const z = garageEnd(fr); if (plan.L.length === 1) plan.L.push({ id: newId(plan), u: 'empty', z: fr.d, w: 'open' }); while (plan.L.length > 2 && plan.L[1].z < z + MIN) plan.L.splice(1, 1); r.z = z; } else grow(plan, q.side, q.i, needs(u, q.side), fr);
  return apply(D, floor, plan, { fresh: [id] });
}
export const canPark = (D, floor, id) => { const q = find(planIn(D, floor), id), fr = frameOf(D); return floor === 'garage' && !!q && q.side === 'L' && !q.i && q.r.u !== 'garage' && fr.d - garageEnd(fr) >= MIN; }; // 車庫只能在一樓最前面
export function tidy(D, floor) { const q = copy(D.plans[floor]); const ids = [...q.L, q.N, ...q.R].map((r) => { delete r.own; return r.id; }); return apply(D, floor, q, { fresh: ids, stay: true, own: true }); } // 整層重新擺：從舊版搬來的房間也一起
// 換樓層。最上面那層多一座往屋頂的樓梯：擋到的東西讓開，讓不開的先收起來；輪到別層當最上面，收著的就試著擺回來
export function reorder(D, order) {
  const was = D.order, got = { gone: [], again: 0, moved: 0 }; D.order = order; if (order[3] === was[3]) return got;
  for (const f of [order[3], was[3]]) {
    const top = f === order[3], fr = frameOf(D), lo = lay(f, fr), list = D.items[f], bad = top ? issues(list, blocks(f, fr, D.pool, top), fr) : {}, stuck = list.filter((i) => bad[i.id]), put = D.away?.[f] || []; if (!stuck.length && !put.length) continue;
    const out = list.filter((i) => !bad[i.id]), gone = settle(f, fr, out, stuck.map((i) => [{ ...i }, home(lo, i)]), top), still = put.filter((w) => { const r = lo.all.find((q) => q.id === w.room); return !r || out.some((i) => i.id === stood(w.i.id)) || settle(f, fr, out, [[{ ...w.i }, r]], top).length; }), at = new Map(list.map((i, k) => [i.id, k])), nth = (i) => at.get(i.id) ?? list.length, seen = new Set();
    out.sort((p, q) => nth(p) - nth(q)); for (const i of out) { let id = i.id; while (seen.has(id)) id += 'b'; seen.add(id); i.id = id; } D.items[f] = out;
    const shut = [...still, ...gone.map((i) => ({ i, room: home(lo, i).id, u: home(lo, i).u }))], { [f]: _, ...rest } = D.away || {}; D.away = shut.length ? { ...rest, [f]: shut } : rest; got.gone.push(...gone.map((i) => i.t)); got.again += put.length - still.length; got.moved += stuck.length - gone.length;
  } return got;
}
export function redo(D, floor, id) { const plan = copy(planIn(D, floor)); return find(plan, id) && apply(D, floor, plan, { fresh: [id], stay: true, own: true }); } // 重新擺這一間的家具

// 可以在哪裡切：兩邊都至少要留 MIN；先滿足原本那間要的大小。新的那間已經知道要做什麼，就只拿夠用的（最多一半），不然切在中間
function cutAt(plan, side, i, fr, first = MIN, second = MIN) {
  const a = start(plan, side, i, fr), b = plan[side][i].z, m = Math.max((a + b) / 2, second > MIN ? b - second * (side === 'L' ? 1.3 : 1.1) : 0), lo = a + least(plan[side][i]); let best = null; for (let t = lo; t <= b - MIN + 0.001; t += 0.05) { const z = side === 'L' ? snapCut(t, fr) : r2(t); if (z < lo - 0.01 || z > b - MIN + 0.01) continue; const k = Math.abs(z - m) + Math.max(0, first - (z - a)) * 4 + Math.max(0, second - (b - z)) * 4; if (!best || k < best.k) best = { k, z }; } return best && best.z;
}
export function canSplit(plan, id, fr) { const q = find(plan, id); return !!q && q.side !== 'N' && q.r.u !== 'garage' && q.list.length < MAX[q.side] && cutAt(plan, q.side, q.i, fr) != null; }
export function split(D, floor, id, u = 'empty') {
  const fr = frameOf(D), plan = copy(planIn(D, floor)), q = find(plan, id); if (!canSplit(plan, id, fr)) return null; const z = cutAt(plan, q.side, q.i, fr, needs(q.r.u, q.side), needs(u, q.side)), nid = newId(plan), fresh = { id: nid, u, z: q.r.z, ...(q.side === 'L' && { w: USES[u].w }), ...(u !== 'empty' && { t: nextT(D) }) };
  q.r.z = z; q.list.splice(q.i + 1, 0, fresh); const got = apply(D, floor, plan, { fresh: [nid] }); return got && { ...got, id: nid };
}
export const canAbsorb = (plan, id, dir) => { const q = find(plan, id), o = q && q.side !== 'N' && q.list[q.i + dir]; return o && o.u !== 'garage' && q.r.u !== 'garage' ? o : null; };
export function absorb(D, floor, id, dir) { const plan = copy(planIn(D, floor)), q = find(plan, id), o = canAbsorb(plan, id, dir); if (!o) return null; if (q.r.u === 'empty' && o.u !== 'empty') { const got = absorb(D, floor, o.id, -dir); return got && { ...got, id: o.id }; } if (dir > 0) q.r.z = q.list[q.i + 1].z; q.list.splice(q.i + dir, 1); return apply(D, floor, plan, { stay: true, own: true }); } // 選到的是空房間，就讓隔壁把它併進去
export function shift(D, floor, id, dir) { // 跟隔壁換位置，深度各自帶著走
  const fr = frameOf(D), plan = copy(planIn(D, floor)), q = find(plan, id); if (!canAbsorb(plan, id, dir)) return null; const k = Math.min(q.i, q.i + dir), [p, n] = [q.list[k], q.list[k + 1]], a = start(plan, q.side, k, fr), end = n.z, z = a + (n.z - p.z); q.list.splice(k, 2, n, p); n.z = q.side === 'L' ? snapCut(z, fr) : r2(z); p.z = end; if (q.side === 'L') { if (n.z < a + least(n)) n.z = push(a + least(n), fr, 1); if (n.z > end - least(p)) n.z = push(end - least(p), fr, -1); if (n.z < a + least(n) - 0.01) return null; } return apply(D, floor, plan);
}
// 牆可以拉到哪裡：[最前, 最後]；鎖住的回傳 null
export function cutRange(plan, side, i, fr) { const l = plan[side]; if (i < 0 || i >= l.length - 1 || l[i].u === 'garage') return null; const lo = r2(start(plan, side, i, fr) + least(l[i])), hi = r2(l[i + 1].z - least(l[i + 1])); return lo <= hi + 0.01 ? [lo, hi] : null; }
export function withCut(plan, side, i, z, fr) { const g = cutRange(plan, side, i, fr); if (!g) return plan; z = Math.min(g[1], Math.max(g[0], z)); if (side === 'L') { z = snapCut(z, fr); if (z < g[0] - 0.01) z = push(g[0], fr, 1); if (z > g[1] + 0.01) z = push(g[1], fr, -1); if (z < g[0] - 0.01) return plan; } const p = copy(plan); p[side][i].z = r2(z); return p; }
export const moveCut = (D, floor, side, i, z) => apply(D, floor, withCut(planIn(D, floor), side, i, z, frameOf(D)));
export function setWall(D, floor, id, w, gap) { const plan = copy(planIn(D, floor)), q = find(plan, id); if (!q || q.side !== 'L' || q.r.u === 'garage' || !WALLS[w]) return null; const hard = w === 'glass' || w === 'wall'; q.r.w = w; if (gap && hard) q.r.gap = 1; else delete q.r.gap; for (const o of [q.list[q.i - 1], q.list[q.i + 1]]) if (o && o.u !== 'garage' && softer(w, o.w)) { o.w = w; if (!hard) delete o.gap; } return apply(D, floor, plan); } // 說要開放就真的打通：隔壁那間要的牆比較實，也一起換
export function rename(D, floor, id, name) { const plan = copy(planIn(D, floor)), q = find(plan, id); if (!q) return null; name = String(name || '').trim().slice(0, 8); if (name && name !== USES[q.r.u].n) q.r.n = name; else delete q.r.n; return apply(D, floor, plan); }

// 整層換格局或清空以前，先把原本的收起來，隨時可以放回來
const held = (D, floor) => ({ size: D.size, plan: D.plans[floor], items: D.items[floor], paint: D.paint[floor] || null, ...(D.away?.[floor] && { away: D.away[floor] }) });
const drop = (D, floor) => { if (!D.away?.[floor]) return; const { [floor]: _, ...rest } = D.away; D.away = rest; }, stow = (D, floor) => { const h = !emptyFloor(D, floor) && held(D, floor); drop(D, floor); if (h) D.stash = { ...D.stash, [floor]: h }; };
export function unstow(D, floor) { const s = D.stash?.[floor]; if (!s) return null; const now = held(D, floor), blank = emptyFloor(D, floor); drop(D, floor); const T = { ...D, size: s.size || D.size, plans: { ...D.plans, [floor]: s.plan }, items: { ...D.items, [floor]: s.items }, away: { ...D.away, ...(s.away && { [floor]: s.away }) } }; if (T.size !== D.size) resizePlan(T, floor, D.size); D.away = T.away; D.plans = { ...D.plans, [floor]: T.plans[floor] }; D.items[floor] = T.items[floor]; D.paint = { ...D.paint }; if (s.paint) D.paint[floor] = s.paint; else delete D.paint[floor]; D.stash = { ...D.stash }; if (blank) delete D.stash[floor]; else D.stash[floor] = now; return { gone: [], short: [] }; }

// 整層一次換好的格局。z：A 梯廳前緣、B 梯廳後緣、E 後院
const P = (l, n, r) => (fr) => { const A = fr.zones.F[3], B = fr.zones.B[1], at = { A, B, E: fr.d, G: garageEnd(fr), h: r2(A * 0.5), q: r2(A * 0.6) }, z = (v) => (typeof v === 'string' ? at[v] : v); return { L: l.map(([u, e, w, gap, n], i) => ({ id: 'abcdef'[i], u, z: z(e), w: w || USES[u].w, ...(gap && { gap: 1 }), ...(n && { n }) })), N: { id: 'n', u: n === 'shrine' && fr.key === 's' ? 'read' : n }, R: r.map((u, i) => ({ id: 'rst'[i], u: i && fr.d - fr.bath < needs(u, 'R') ? 'storage' : u, z: i === r.length - 1 ? fr.d : fr.bath })) }; };
export const PRESETS = [
  { id: 'family', n: '客餐廚', s: '客餐廚', on: 'up', f: P([['living', 'A'], ['dining', 'B'], ['kitchen', 'E']], 'bar', ['bath', 'laundry']) },
  { id: 'suite', n: '主臥套房', s: '主臥', on: 'up', f: P([['bedroom', 'A'], ['closet', 'B', 'open'], ['spa', 'E', 'wall', 1]], 'vanity', ['bath', 'laundry']) },
  { id: 'two', n: '兩間臥室', on: 'up', f: P([['bedroom', 'A'], ['hall', 'B'], ['bedroom', 'E']], 'read', ['bath', 'bath']) },
  { id: 'three', n: '三間房', on: 'up', f: P([['guest', 'h'], ['kids', 'A'], ['hall', 'B'], ['bedroom', 'E']], 'read', ['bath', 'laundry']) },
  { id: 'elder', n: '孝親樓層', on: 'up', f: P([['tea', 'A', 'open'], ['hall', 'B'], ['elder', 'E']], 'shrine', ['bath', 'storage']) },
  { id: 'kids', n: '小孩樂園', on: 'up', f: P([['playground', 'A'], ['hall', 'B'], ['kids', 'E']], 'read', ['bath', 'storage']) },
  { id: 'media', n: '唱歌看電影', on: 'up', f: P([['ktv', 'A'], ['hall', 'B'], ['cinema', 'E']], 'bar', ['bath', 'storage']) },
  { id: 'games', n: '遊戲樓層', on: 'up', f: P([['billiards', 'B'], ['game', 'E']], 'arcade', ['bath', 'storage']) },
  { id: 'fit', n: '運動樓層', on: 'up', f: P([['gym', 'A', 'open'], ['hall', 'B'], ['yoga', 'E']], 'green', ['bath', 'sauna']) },
  { id: 'lab', n: '工作室和機房', s: 'AI 機房', on: 'up', f: (fr) => classicPlan('ai', fr) },
  { id: 'farm', n: '整層都是機房', s: 'AI 機房', on: 'all', f: P([['server', 'E']], 'coffee', ['bath', 'power']) },
  { id: 'movie', n: '電影和客房', s: '影音', on: 'up', f: (fr) => classicPlan('play', fr) },
  { id: 'work', n: '工作樓層', on: 'up', f: P([['studio', 'B'], ['workshop', 'E']], 'coffee', ['bath', 'storage']) },
  { id: 'jam', n: '樂團樓層', on: 'up', f: P([['music', 'A'], ['bar', 'B'], ['studio', 'E', 'glass']], 'arcade', ['bath', 'storage']) },
  { id: 'cargym', n: '車庫和健身房', s: '車庫', on: 'garage', f: P([['garage', 'G'], ['hall', 'B'], ['gym', 'E', 'glass', 1]], 'entry', ['bath', 'power']) },
  { id: 'carelder', n: '車庫和孝親房', s: '車庫', on: 'garage', f: P([['garage', 'G'], ['hall', 'B'], ['elder', 'E']], 'entry', ['bath', 'power']) },
  { id: 'carshop', n: '車庫和工坊', s: '車庫', on: 'garage', f: P([['garage', 'G'], ['hall', 'B'], ['workshop', 'E']], 'entry', ['bath', 'power']) },
  { id: 'carlab', n: '車庫和機房', s: '車庫', on: 'garage', f: P([['garage', 'G'], ['hall', 'B'], ['server', 'E']], 'entry', ['bath', 'power']) },
  { id: 'cafe', n: '一樓開咖啡廳', s: '咖啡廳', on: 'garage', f: P([['bar', 'A', 'open', 0, '咖啡廳'], ['dining', 'B'], ['kitchen', 'E']], 'entry', ['bath', 'power']) },
  { id: 'ground', n: '客餐廚在一樓', s: '客餐廚', on: 'garage', f: P([['living', 'A'], ['dining', 'B'], ['kitchen', 'E']], 'entry', ['bath', 'power']) },
];
export const presetsFor = (floor) => PRESETS.filter((p) => p.on === 'all' || p.on === (floor === 'garage' ? 'garage' : 'up'));
export function preset(D, floor, id) {
  const p = PRESETS.find((q) => q.id === id), fr = frameOf(D); if (!p) return null; stow(D, floor); const plan = p.f(fr), used = new Set(plan.L.concat(plan.R).map((r) => r.id)); return apply(D, floor, plan, { fresh: [...used, 'n'] });
}

export function wipe(D, floor) { stow(D, floor); D.plans = { ...D.plans, [floor]: cleanPlan(blankPlan(frameOf(D)), floor, frame(D.size)) }; D.items[floor] = []; const p = { ...D.paint }; delete p[floor]; D.paint = p; return { gone: [], short: [] }; } // 整層清空，變回空屋

// 數一數、加一間、少一間。only：只管這一層，沒給就是全棟
const listIn = (D, floor, fr) => { const p = planIn(D, floor); return [...p.L.map((r, i) => ({ floor, side: 'L', i, r, h: depthOf(p, 'L', i, fr) })), { floor, side: 'N', i: 0, r: p.N, h: fr.nook }, ...p.R.map((r, i) => ({ floor, side: 'R', i, r, h: depthOf(p, 'R', i, fr) }))]; };
export const roomsIn = (D, only) => { const fr = frameOf(D); return (only ? [only] : [...FLOOR_LIST].sort((a, b) => levelOf(D, a) - levelOf(D, b))).flatMap((f) => listIn(D, f, fr)); };
const STRIP_FIRST = ['bath', 'laundry', 'storage', 'power', 'closet', 'sauna']; // 這幾種先放電梯後面那一條，其他的先放大片的空地
export function addRoom(D, u, only) {
  const fr = frameOf(D), sides = USES[u].at, done = (floor, id, got) => got && { ...got, floor, id }, all = roomsIn(D, only), busy = only ? all : all.filter((q) => !isBlank(D.plans[q.floor])), idle = only ? [] : all.filter((q) => isBlank(D.plans[q.floor])); // 先用已經在設計的樓層，最後才動到整層空著的
  const fits = (l, s, kinds, max = 99) => (sides.includes(s) ? l.filter((q) => q.side === s && kinds.includes(q.r.u) && q.h >= needs(u, s) - 0.05 && q.h <= max) : []), snug = (l) => [...l].sort((p, q) => p.h - q.h)[0], old = all.find((q) => q.r.u === 'empty' && q.r.was === u && q.h >= needs(u, q.side) - 0.05); // 剛剛減掉的那一格先用
  const tries = (l) => { const n = u === 'shrine' && fr.key === 's' ? null : fits(l, 'N', ['empty'])[0], R = [snug(fits(l, 'R', ['empty'])), snug(fits(l, 'R', ['pipe']))], L = [snug(fits(l, 'L', ['empty'], nice(u) * 1.9 + MIN)), snug(fits(l, 'L', ['empty']))]; return STRIP_FIRST.includes(u) ? [n, ...R, ...L] : [n, ...L, ...R]; };
  const go = (l) => { for (const q of l) if (q) { const got = setUse(D, q.floor, q.r.id, u); if (got) return done(q.floor, q.r.id, got); } return null; };
  const first = go([old, ...tries(busy)]); if (first) return first;
  const roomy = (q) => { const t = { ...D, plans: { ...D.plans }, items: { ...D.items } }; if (!setUse(t, q.floor, q.r.id, u)) return false; const p = planIn(t, q.floor), k = find(p, q.r.id); return depthOf(p, k.side, k.i, fr) >= needs(u, k.side) - 0.05; }, tight = busy.filter((q) => q.r.u === 'empty' && q.side !== 'N' && sides.includes(q.side) && q.h < needs(u, q.side)).sort((p, q) => q.h - p.h).find(roomy); // 差一點就放得下的空房間，跟隔壁借一點
  if (tight) { const got = go([tight]); if (got) return got; }
  const big = busy.filter((x) => x.side !== 'N' && sides.includes(x.side) && x.r.u !== 'garage' && !(u === 'server' && x.r.u === 'server') && x.h - needs(x.r.u, x.side) >= needs(u, x.side) && canSplit(planIn(D, x.floor), x.r.id, fr)).sort((p, o) => (p.r.u === 'server') - (o.r.u === 'server') || o.h - needs(o.r.u, o.side) - (p.h - needs(p.r.u, p.side))); // 都滿了，就從最寬裕的那間切一塊，機房最後才切
  const late = go(tries(idle)); if (late) return late;
  for (const x of big) { const p = planIn(D, x.floor), z = cutAt(p, x.side, x.i, fr, needs(x.r.u, x.side), needs(u, x.side)), a = start(p, x.side, x.i, fr); if (z - a < needs(x.r.u, x.side) - 0.01 || p[x.side][x.i].z - z < needs(u, x.side) - 0.01) continue; const got = split(D, x.floor, x.r.id, u); if (got) return { ...got, floor: x.floor, from: x.r }; }
  return null;
}
export function dropRoom(D, u, only) { const q = roomsIn(D, only).filter((x) => x.r.u === u).reduce((a, x) => (!a || (x.r.t || 0) >= (a.r.t || 0) ? x : a), null); if (!q) return null; const got = setUse(D, q.floor, q.r.id, 'empty'); return got && { ...got, floor: q.floor, id: q.r.id }; } // 最近加的先減

// 換房子大小：改過的隔間照比例搬過去
export function resizePlan(D, floor, size) {
  const a = frame(D.size), b = frame(size), mapped = (v, p, q) => { for (let i = 1; i < p.length; i++) if (v <= p[i] + 0.001 || i === p.length - 1) return q[i - 1] + ((v - p[i - 1]) / (p[i] - p[i - 1])) * (q[i] - q[i - 1]); }, stops = (f) => [0, f.zones.F[3], f.zones.B[1], r2(f.lift + 1.05), f.d], strip = (f) => [f.lift, f.bath, f.d], p = copy(D.plans[floor]);
  for (const r of p.L) r.z = r.u === 'garage' ? garageEnd(b) : r2(mapped(r.z, stops(a), stops(b))); for (const r of p.R) r.z = r2(mapped(r.z, strip(a), strip(b))); for (const l of [p.L, p.R]) for (let i = l.length - 2; i >= 0; i--) if (l[i].u !== 'garage') l[i].z = Math.min(l[i].z, r2((i === l.length - 2 ? b.d : l[i + 1].z) - MIN)); p.L.forEach((r, i) => { if (r.u === 'server') grow(p, 'L', i, needs('server', 'L'), b); }); return apply(D, floor, p, { to: size });
}

// 樓層叫什麼：跟某個現成格局一樣就用它的名字，不然挑最重要的一兩間
const kinds = (p) => [...p.L, p.N, ...p.R].map((r) => r.u + (r.n || '')).sort().join(), CLASSIC = { garage: 'cargym', ai: 'lab', play: 'movie', bed: 'suite', live: 'family' }, NAMES = new Map();
const known = (D, floor) => { const fr = frame(D.size), key = D.size + floor; if (!NAMES.has(key)) NAMES.set(key, [...presetsFor(floor).map((p) => [kinds(cleanPlan(p.f(fr), floor, fr)), p]), ...Object.entries(CLASSIC).map(([f, id]) => [kinds(classicPlan(f, fr)), PRESETS.find((p) => p.id === id)])]); return NAMES.get(key).find(([k]) => k === kinds(D.plans[floor]))?.[1]; };
export function floorName(D, floor, short) {
  if (floor === 'pool') return null; if (isBlank(D.plans[floor])) return short ? '空的' : '空的樓層'; const q = known(D, floor); if (q && (!short || q.s)) return short ? q.s : q.n;
  const p = D.plans[floor], seen = new Set(), list = [...p.L, ...p.R, p.N].filter((r) => r.n || USES[r.u].v > 0.9 || p.L.includes(r)).map((r, i) => ({ r, k: USES[r.u].v * (p.N === r ? 0.4 : 1) + (r.n ? 1 : 0) - i * 0.01 })).sort((x, y) => y.k - x.k).filter((q, i) => q.k > (i ? 0.95 : 0.4)).map((q) => q.r.n || (short && USES[q.r.u].s) || USES[q.r.u].n).filter((n) => !seen.has(n) && seen.add(n));
  if (!list.length) return short ? '其他' : '其他空間'; return short ? list[0] : list.slice(0, 2).join('與');
}
