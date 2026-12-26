// 這棟房子的設計資料：預設值，以及把讀回來的存檔整理成安全可用的樣子。
import { SIZES, FLOORS, DEFAULT_ORDER, POOLS, frame, defaultItems } from './plan.js';
import { ITEMS } from './catalog.js';
import { blocks, issues, snap, freeSpot } from './fit.js';
import { cleanPlan, lay } from './rooms.js';
import { cleanDeco, cleanPaint, cleanHues, plain } from './paint.js';
import { starter } from './arrange.js';
import { resizePlan } from './replan.js';
import { STYLES } from './styles.js';
import { A, typicalZone } from './cost.js';

export const FLOOR_KEYS = Object.keys(FLOORS);
export const RACKS = [1, 2, 4];
const J = JSON.stringify;
const num = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const pick = (v, list, d) => (list.includes(v) ? v : d);

export const LIMITS = {
  landPrice: [15, 300, 1], rc: [12, 40, 0.5], len: [4, 12, 0.5], w: [2, 4.4, 0.1], depth: [1, 1.2, 0.05], temp: [10, 42, 1], tub: [34, 43, 1],
  have: [0, 5000, 50], years: [1, 25, 1], ret: [0, 8, 0.5], grow: [0, 8, 0.5],
};

export function defaults(size = 'm', kind = 'lane') {
  const fr = frame(size), items = {}; for (const f of FLOOR_KEYS) items[f] = defaultItems(f, fr, kind);
  return {
    v: 1, at: 0, size, area: A.start.area, landPrice: null, zone: typicalZone(A.start.area), rc: A.start.rc, order: [...DEFAULT_ORDER], style: 'warm', grade: 'mid', racks: 2,
    pool: { kind, len: 6, depth: 1.2 }, later: [], plans: {}, deco: {}, paint: {}, items, money: { have: 100, years: 10, ret: 4, grow: 4 }, done: {}, kept: {},
  };
}

function cleanItems(list, floor, fr, kind) {
  if (!Array.isArray(list)) return starter(floor, fr, kind);
  const seen = new Set(), out = [];
  for (const i of list.slice(0, 80)) {
    if (!i || !Object.hasOwn(ITEMS, i.t) || ITEMS[i.t].fix || !Number.isFinite(i.x) || !Number.isFinite(i.z)) continue;
    let id = String(i.id ?? '').replace(/[^\w-]/g, '').slice(0, 24) || floor + 'x'; while (seen.has(id)) id += 'b'; seen.add(id);
    out.push({ id, t: i.t, x: num(i.x, 0, fr.w, 1), z: num(i.z, 0, fr.d, 1), r: ((Math.round(num(i.r, -720, 720, 0)) % 360) + 360) % 360, ...cleanHues(i) });
  }
  return out;
}

// 改過隔間的樓層。機房一棟只留一間
function cleanPlans(all, fr) {
  const out = {}; if (!all || typeof all !== 'object') return out; for (const f of ['garage', ...DEFAULT_ORDER]) { const p = Object.hasOwn(all, f) && cleanPlan(all[f], f, fr); if (p) out[f] = p; }
  let server = out.ai ? 0 : 1; for (const p of Object.values(out)) for (const r of p.L) if (r.u === 'server' && server++) r.u = 'empty'; return out; // 原本的格局，機房在 ai 那一層
}

// 不管存檔是舊版、手改過或壞掉，都能回到可用的設計
export function clean(x) {
  if (!x || typeof x !== 'object') return defaults();
  const size = pick(x.size, Object.keys(SIZES), 'm'), p = x.pool || {}, kind = pick(p.kind, Object.keys(POOLS), 'lane'), plans = cleanPlans(x.plans, frame(size)), fr = frame(size, plans), d = defaults(size, kind), L = LIMITS, m = x.money || {};
  const order = Array.isArray(x.order) && x.order.length === 4 && DEFAULT_ORDER.every((k) => x.order.includes(k)) ? [...x.order] : d.order;
  const items = {}; for (const f of FLOOR_KEYS) items[f] = cleanItems(x.items?.[f], f, fr, kind);
  const area = pick(x.area, A.areas.map((a) => a.id), d.area), done = {}; if (x.done && typeof x.done === 'object') for (const k of Object.keys(x.done).slice(0, 80)) if (x.done[k] === true && /^[\w-]{1,24}$/.test(k)) done[k] = true;
  const kept = {}; for (const a of A.areas) { const k = a.id !== area && x.kept?.[a.id]; if (!k || typeof k !== 'object') continue; const price = k.price == null ? null : num(k.price, L.landPrice[0], L.landPrice[1], null), zone = pick(k.zone, a.zones, a.zones[0]); if (price != null || zone !== a.zones[0]) kept[a.id] = { price, zone }; }
  return {
    v: 1, at: num(x.at, 0, 1e14, 0), size, area, landPrice: x.landPrice == null ? null : num(x.landPrice, L.landPrice[0], L.landPrice[1], null),
    zone: pick(x.zone, A.areas.find((a) => a.id === area).zones, typicalZone(area)), rc: num(x.rc, L.rc[0], L.rc[1], d.rc), order, style: pick(x.style, Object.keys(STYLES), 'warm'), grade: pick(x.grade, Object.keys(A.grades), 'mid'), racks: pick(x.racks, RACKS, 2),
    pool: { kind, len: num(p.len, L.len[0], L.len[1], 6), depth: num(p.depth, L.depth[0], L.depth[1], 1.2), ...(p.w > 0 && { w: num(p.w, L.w[0], L.w[1], 2) }), ...Object.fromEntries(['temp', 'tub'].filter((k) => Number.isFinite(p[k])).map((k) => [k, Math.round(num(p[k], ...L[k].slice(0, 2)))])) }, later: DEFAULT_ORDER.filter((f) => Array.isArray(x.later) && x.later.includes(f)), plans, deco: cleanDeco(x.deco), paint: cleanPaint(x.paint, (f) => lay(f, fr).all.map((r) => r.id)), items,
    money: { have: num(m.have, ...L.have.slice(0, 2), d.money.have), years: num(m.years, ...L.years.slice(0, 2), d.money.years), ret: num(m.ret, ...L.ret.slice(0, 2), d.money.ret), grow: num(m.grow, ...L.grow.slice(0, 2), d.money.grow) }, done, kept,
  };
}

// 換房子大小或屋頂做法時，把這一層的家具搬過去：
// 沒動過的換成新的預設位置；自己擺過的照比例搬，卡到就找最近的空位；刪掉的不會跑回來；新的預設才有的補進來
function carry(list, was, now, move, floor, fr, racks, pool, top) {
  const old = new Map(was.map((i) => [i.id, J(i)])), next = new Map(now.map((i) => [i.id, i])), bl = blocks(floor, fr, racks, pool, top), out = [], mine = [];
  for (const i of list) { if (old.get(i.id) === J(plain(i))) { if (next.has(i.id)) out.push({ ...next.get(i.id), ...cleanHues(i) }); } else mine.push(i); } // 只換過顏色的，也跟著換到新位置
  for (const i of now) if (!old.has(i.id) && !list.some((j) => j.id === i.id)) out.push({ ...i });
  for (const i of mine) {
    const p = move(i), j = { ...i, ...snap(i, p.x, p.z, fr) };
    if (issues([...out, j], bl, fr)[j.id]) Object.assign(j, freeSpot(j.t, floor, fr, out, bl, j)); out.push(j);
  }
  return out;
}
const isTop = (D, floor) => D.order[3] === floor;

// 換地區：分區和開價換成那裡最常見的。自己改過的先記在 kept，換回來還在
export function setArea(D, id) {
  if (D.area === id) return; if (D.landPrice != null || D.zone !== typicalZone(D.area)) D.kept[D.area] = { price: D.landPrice, zone: D.zone };
  const k = D.kept[id]; delete D.kept[id]; D.area = id; D.landPrice = k ? k.price : null; D.zone = k ? k.zone : typicalZone(id);
}

export function resize(D, size) {
  const a = frame(D.size), b = frame(size), kind = D.pool.kind; if (a.key === b.key) return;
  const move = (i) => ({ x: i.x <= a.f ? (i.x / a.f) * b.f : b.f + i.x - a.f, z: (i.z / a.d) * b.d }); // 左邊照比例，右邊那條寬度不變
  for (const f of Object.keys(D.plans)) resizePlan(D, f, size); D.size = size; // 泳道長度照原本填的留著，放不下的部分 poolBox 會先縮短
  for (const f of FLOOR_KEYS) if (!D.plans[f]) D.items[f] = carry(D.items[f], defaultItems(f, a, kind), defaultItems(f, b, kind), move, f, b, D.racks, D.pool, isTop(D, f));
}

export function setPool(D, kind) {
  const fr = frame(D.size), was = D.pool.kind; if (was === kind) return; D.pool.kind = kind;
  D.items.pool = carry(D.items.pool, defaultItems('pool', fr, was), defaultItems('pool', fr, kind), (i) => i, 'pool', fr, D.racks, D.pool, false);
}
