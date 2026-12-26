// 這棟房子的設計資料：示範屋、空屋，以及把讀回來的存檔整理成安全可用的樣子。
import { SIZES, FLOORS, DEFAULT_ORDER, frame, roofItems, cleanPool } from './plan.js';
import { ITEMS } from './catalog.js';
import { blocks, issues, freeSpot, roofSpot, snap } from './fit.js';
import { classicPlan, blankPlan, cleanPlan, lay, spotsOf } from './rooms.js';
import { cleanDeco, cleanPaint, plain, cleanHues } from './paint.js';
import { furnishAll } from './arrange.js';
import { resizePlan, FLOOR_LIST } from './replan.js';
import { STYLES } from './styles.js';
import { cleanGear } from './gear.js';
import { YARDS } from './sim.js';
import { upgrade } from './migrate.js';
import { AREA_IDS } from './places.js';

export const FLOOR_KEYS = Object.keys(FLOORS), GRADES = ['basic', 'mid', 'high'], LEVELS = ['low', 'mid', 'high'];
const J = JSON.stringify, MANY = 140; // MANY：一層最多幾件
const num = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const pick = (v, list, d) => (list.includes(v) ? v : d);

const base = (size) => ({ v: 2, at: 0, size, order: [...DEFAULT_ORDER], style: 'warm', grade: 'mid', grades: {}, pool: { kind: 'lane', len: 6, depth: 1.2 }, plans: {}, items: {}, deco: {}, paint: {}, stash: {}, gear: {}, area: null, yard: 'm', level: 'mid', skip: {} });
export function defaults(size = 'm', kind = 'lane') { // 示範屋：五層都擺好了
  const D = base(size), bare = frame(size); for (const f of FLOOR_LIST) D.plans[f] = cleanPlan(classicPlan(f, bare), f, bare); D.pool.kind = kind;
  const fr = frame(size, D.plans); for (const f of FLOOR_LIST) D.items[f] = furnishAll(f, fr); D.items.pool = roofItems(fr, kind); return D;
}
export function hollow(size = 'm') { // 空屋：從一樓開始自己來
  const D = base(size), fr = frame(size); for (const f of FLOOR_LIST) { D.plans[f] = cleanPlan(blankPlan(fr), f, fr); D.items[f] = []; } D.items.pool = []; D.pool.kind = 'none'; return D;
}

function cleanItems(list, floor, fr) {
  const seen = new Set(), out = [], roof = floor === 'pool';
  for (const i of list.slice(0, MANY)) {
    if (!i || typeof i.t !== 'string' || !Object.hasOwn(ITEMS, i.t) || ITEMS[i.t].fix || !Number.isFinite(i.x) || !Number.isFinite(i.z) || !allowed(i.t, roof)) continue;
    let id = (typeof i.id === 'string' ? i.id : '').replace(/[^\w-]/g, '').slice(0, 24) || floor + 'x'; while (seen.has(id)) id += 'b'; seen.add(id);
    out.push({ id, t: i.t, x: num(i.x, 0, fr.w, 1), z: num(i.z, 0, fr.d, 1), r: ((Math.round(num(i.r, -720, 720, 0)) % 360) + 360) % 360, ...cleanHues(i) });
  }
  return out;
}
export const allowed = (t, roof) => (roof ? !ITEMS[t].hang && ITEMS[t].g !== '機房' : ITEMS[t].g !== '熱泵與電'); // 要吊天花板的和機房設備不上屋頂；熱泵、太陽能板和發電機只放屋頂
const wetIds = (f, fr) => spotsOf(lay(f, fr)).map((r) => r.id);

// 不管存檔是舊版、手改過或壞掉，都能回到可用的設計
export function clean(x, deep = true) {
  if (!x || typeof x !== 'object') return defaults(); if (x.v !== 2) x = upgrade(x);
  const size = pick(x.size, Object.keys(SIZES), 'm'), pool = cleanPool(x.pool), { kind } = pool, bare = frame(size), D = base(size);
  for (const f of FLOOR_LIST) D.plans[f] = (x.plans && Object.hasOwn(x.plans, f) && cleanPlan(x.plans[f], f, bare)) || cleanPlan(classicPlan(f, bare), f, bare);
  const fr = frame(size, D.plans); for (const f of FLOOR_KEYS) { const l = x.items?.[f]; D.items[f] = Array.isArray(l) ? cleanItems(l, f, fr) : f === 'pool' ? roofItems(fr, kind) : furnishAll(f, fr); }
  if (Array.isArray(x.order) && x.order.length === 4 && DEFAULT_ORDER.every((k) => x.order.includes(k))) D.order = [...x.order];
  D.at = num(x.at, 0, 1e14, 0); D.style = pick(x.style, Object.keys(STYLES), 'warm'); D.grade = pick(x.grade, GRADES, 'mid'); for (const f of FLOOR_LIST) if (GRADES.includes(x.grades?.[f])) D.grades[f] = x.grades[f];
  D.pool = pool;
  D.deco = cleanDeco(x.deco); D.paint = cleanPaint(x.paint, (f) => wetIds(f, fr)); D.gear = cleanGear(x.gear); D.area = pick(x.area, AREA_IDS, null); D.yard = pick(x.yard, Object.keys(YARDS), 'm'); D.level = pick(x.level, LEVELS, 'mid');
  if (x.skip && typeof x.skip === 'object') for (const k of Object.keys(x.skip).slice(0, 200)) if (x.skip[k] === true && /^[\w.-]{1,40}$/.test(k)) D.skip[k] = true;
  for (const f of FLOOR_LIST) { const s = x.stash?.[f]; if (!s || typeof s !== 'object' || !Array.isArray(s.items)) continue; const z = pick(s.size, Object.keys(SIZES), size), b = frame(z), plan = cleanPlan(s.plan, f, b); if (!plan) continue; const c = frame(z, { [f]: plan }); D.stash[f] = { size: z, plan, items: cleanItems(s.items, f, c), paint: cleanPaint({ [f]: s.paint }, () => wetIds(f, c))[f] || null }; }
  if (Array.isArray(x.more)) for (const t of x.more) addRoof(D, t); if (deep && x.spare && typeof x.spare === 'object' && x.spare.v === 2) D.spare = lean(clean(x.spare, false)); return D; // 收起來的另一棟只留一層，不會一棟包一棟
}
const lean = ({ stash, spare, at, ...d }) => ({ ...d, stash: {}, at: 0 });
// 整棟重來：現在這棟先收起來，換上另一棟。空的房子不用收
export function trade(D, kind) {
  const now = lean(JSON.parse(J(D))), next = kind === 'spare' ? D.spare : kind === 'hollow' ? hollow(D.size) : defaults(D.size); if (!next) return D; const keep = kind === 'spare' || Object.values(D.items).some((l) => l.length); return { ...JSON.parse(J(next)), at: D.at, ...(keep ? { spare: now } : D.spare ? { spare: D.spare } : {}) };
}
export function addRoof(D, t) { const s = Object.hasOwn(ITEMS, t) && roofSpot(t, frame(D.size, D.plans), D.items.pool, D.pool); if (!s) return null; const i = { id: fresh(t, D.items.pool), t, ...s }; D.items.pool = [...D.items.pool, i]; return i; }
export const fresh = (t, list) => { for (let n = 1; ; n++) { const id = `${t}-${n}`; if (!list.some((i) => i.id === id)) return id; } }; // 新家具的代號

// 換房子大小或屋頂做法時，把屋頂的家具搬過去：
// 沒動過的換成新的預設位置；自己擺過的照比例搬，卡到就找最近的空位；刪掉的不會跑回來；新的預設才有的補進來
function carry(list, was, now, move, fr, pool) {
  const old = new Map(was.map((i) => [i.id, J(i)])), next = new Map(now.map((i) => [i.id, i])), bl = blocks('pool', fr, pool), out = [], mine = [];
  for (const i of list) { if (old.get(i.id) === J(plain(i))) { if (next.has(i.id)) out.push({ ...next.get(i.id), ...cleanHues(i) }); } else mine.push(i); } // 只換過顏色的，也跟著換到新位置
  for (const i of now) if (!old.has(i.id) && !list.some((j) => j.id === i.id)) out.push({ ...i });
  for (const i of mine) {
    const p = move(i), j = { ...i, ...snap(i, p.x, p.z, fr) };
    if (issues([...out, j], bl, fr)[j.id]) Object.assign(j, freeSpot(j.t, 'pool', fr, out, bl, j)); out.push(j);
  }
  return out;
}

export function resize(D, size) {
  const a = frame(D.size), b = frame(size), kind = D.pool.kind; if (a.key === b.key) return;
  const move = (i) => ({ x: i.x <= a.f ? (i.x / a.f) * b.f : b.f + i.x - a.f, z: (i.z / a.d) * b.d }); // 左邊照比例，右邊那條寬度不變
  const gone = FLOOR_LIST.flatMap((f) => resizePlan(D, f, size)?.gone || []); D.size = size; // 泳道長度照原本填的留著，放不下的部分 poolBox 會先縮短
  D.items.pool = carry(D.items.pool, roofItems(a, kind), roofItems(b, kind), move, b, D.pool); return { gone };
}

export function setPool(D, kind) {
  const fr = frame(D.size), was = D.pool.kind; if (was === kind) return; const own = D.items.pool.length > 0; D.pool.kind = kind;
  D.items.pool = carry(D.items.pool, roofItems(fr, was), own ? roofItems(fr, kind) : [], (i) => i, fr, D.pool);
}
