// 這棟房子的設計資料：示範屋、空屋，以及把讀回來的存檔整理成安全可用的樣子。
import { SIZES, FLOORS, DEFAULT_ORDER, frame, roofItems, tankOn, cleanPool } from './plan.js';
import { ITEMS, LATER, kin } from './catalog.js';
import { blocks, issues, clash, freeSpot, nearSpot, roofSpot, yardSpot, snap } from './fit.js';
import { outs } from './nav.js';
import { USES, classicPlan, blankPlan, cleanPlan, lay, spotsOf } from './rooms.js';
import { cleanDeco, cleanPaint, plain, cleanHues } from './paint.js';
import { furnishAll } from './arrange.js';
import { resizePlan, FLOOR_LIST } from './replan.js';
import { STYLES } from './styles.js';
import { cleanGear } from './gear.js';
import { cleanYard, yardItems, yardFrame, zonesOf, reach, shiftYard } from './yard.js';
import { cleanUtil, cleanHabit } from './util.js';
import { upgrade } from './migrate.js';
import { AREA_IDS } from './places.js';

export const FLOOR_KEYS = [...Object.keys(FLOORS), 'yard'], GRADES = ['basic', 'mid', 'high'], LEVELS = ['low', 'mid', 'high'];
const OLD = { 'ai.line': 'feed', 'roof.solar': 'sun', 'roof.genset': 'gen', gate: ['yard.gate', 'yard.wall'], yard: ['yard.ground', 'yard.plant', 'yard.item'] }; // 估價單換過代號的那幾項，有的拆成好幾項
const J = JSON.stringify, MANY = 140, HOLD = 300, WIDE = { box: [-60, -60, 60, 60] }; // MANY：一層最多幾件。HOLD：最多收起來幾件。WIDE：收起來的家具，位置照原本的記著
const num = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const pick = (v, list, d) => (list.includes(v) ? v : d);

const base = (size) => ({ v: 2, at: 0, size, order: [...DEFAULT_ORDER], style: 'warm', grade: 'mid', grades: {}, pool: { kind: 'lane', len: 6, depth: 1.2 }, plans: {}, items: {}, deco: {}, paint: {}, stash: {}, gear: {}, area: null, yard: 'm', lot: {}, ground: {}, wall: {}, gate: 'none', util: {}, habit: {}, away: {}, cut: {}, level: 'mid', skip: {} });
export function defaults(size = 'm', kind = 'lane') { // 示範屋：五層都擺好了
  const D = base(size), bare = frame(size); for (const f of FLOOR_LIST) D.plans[f] = cleanPlan(classicPlan(f, bare), f, bare); D.pool.kind = kind;
  const fr = frame(size, D.plans); for (const f of FLOOR_LIST) D.items[f] = furnishAll(f, fr); D.items.pool = roofItems(fr, kind); D.items.yard = yardItems(fr, reach(D)); return D;
}
export function hollow(size = 'm') { // 空屋：從一樓開始自己來
  const D = base(size), fr = frame(size); for (const f of FLOOR_LIST) { D.plans[f] = cleanPlan(blankPlan(fr), f, fr); D.items[f] = []; } D.items.pool = []; D.items.yard = []; D.pool.kind = 'none'; return D;
}

function cleanItems(list, floor, fr, most = MANY) {
  const seen = new Set(), out = [], [x0, z0, x1, z1] = fr.box || [0, 0, fr.w, fr.d], place = placeCode(floor);
  for (const i of list.slice(0, most)) {
    if (!i || typeof i.t !== 'string' || !Object.hasOwn(ITEMS, i.t) || ITEMS[i.t].fix || !Number.isFinite(i.x) || !Number.isFinite(i.z) || !allowed(i.t, place)) continue;
    let id = (typeof i.id === 'string' ? i.id : '').replace(/[^\w-]/g, '').slice(0, 24) || floor + 'x'; while (seen.has(id)) id += 'b'; seen.add(id);
    out.push({ id, t: i.t, x: num(i.x, x0, x1, 1), z: num(i.z, z0, z1, 1), r: ((Math.round(num(i.r, -720, 720, 0)) % 360) + 360) % 360, ...cleanHues(i) });
  }
  return out;
}
export const placeCode = (f) => (f === 'pool' ? 'r' : f === 'yard' ? 'y' : 'f'), allowed = (t, place) => { const i = ITEMS[t]; return i.at ? i.at.includes(place) : place === 'f' || (!i.hang && i.g !== '機房'); }; // 要吊天花板的和機房設備不放外面；有寫 at 的，只能放寫的那幾個地方
const cleanAway = (l, f) => (Array.isArray(l) ? l.slice(0, HOLD).filter((w) => w && typeof w.room === 'string' && Object.hasOwn(USES, w.u)).map((w) => ({ i: cleanItems([w.i], f, WIDE)[0], room: w.room.slice(0, 4), u: w.u })).filter((w) => w.i) : []); // 放不下、先收起來的家具
const wetIds = (f, fr) => spotsOf(lay(f, fr)).map((r) => r.id);

// 不管存檔是舊版、手改過或壞掉，都能回到可用的設計
export function clean(x, deep = true) {
  if (!x || typeof x !== 'object') return defaults(); if (x.v !== 2) x = upgrade(x);
  const size = pick(x.size, Object.keys(SIZES), 'm'), pool = cleanPool(x.pool), { kind } = pool, bare = frame(size), D = base(size);
  for (const f of FLOOR_LIST) D.plans[f] = (x.plans && Object.hasOwn(x.plans, f) && cleanPlan(x.plans[f], f, bare)) || cleanPlan(classicPlan(f, bare), f, bare);
  Object.assign(D, cleanYard(x), { yard: pick(x.yard, ['s', 'm', 'l'], 'm'), util: cleanUtil(x.util), habit: cleanHabit(x.habit) });
  const fr = frame(size, D.plans); for (const f of FLOOR_KEYS) { if (f === 'yard') continue; const l = x.items?.[f]; D.items[f] = Array.isArray(l) ? cleanItems(l, f, fr) : f === 'pool' ? roofItems(fr, kind) : furnishAll(f, fr); }
  const lived = Object.values(D.items).some((l) => l.length), y = x.items?.yard; D.items.yard = Array.isArray(y) ? cleanItems(y, 'yard', yardFrame(D)) : lived ? yardItems(fr, reach(D)) : []; // 舊的存檔沒有院子的家具：照原本畫在那裡的樹和花台補上
  if (x.util === undefined && lived && !D.items.pool.some((i) => kin(i.t) === 'tank')) D.items.pool.push(tankOn(fr)); // 也還沒有水塔，先裝一座兩噸的
  if (Array.isArray(x.order) && x.order.length === 4 && DEFAULT_ORDER.every((k) => x.order.includes(k))) D.order = [...x.order];
  D.at = num(x.at, 0, 1e14, 0); D.style = pick(x.style, Object.keys(STYLES), 'warm'); D.grade = pick(x.grade, GRADES, 'mid'); for (const f of FLOOR_LIST) if (GRADES.includes(x.grades?.[f])) D.grades[f] = x.grades[f];
  D.pool = pool;
  D.deco = cleanDeco(x.deco); D.paint = cleanPaint(x.paint, (f) => wetIds(f, fr)); D.gear = cleanGear(x.gear); D.area = pick(x.area, AREA_IDS, null); D.level = pick(x.level, LEVELS, 'mid');
  if (x.skip && typeof x.skip === 'object') for (const k of Object.keys(x.skip).slice(0, 400)) if (x.skip[k] === true && /^[\w.-]{1,40}$/.test(k)) for (const q of /^ai\.\w+$/.test(k) && !OLD[k] ? FLOOR_LIST.map((f) => `${k}.${f}`) : [OLD[k] || k].flat()) D.skip[q] = true; // 機房的每一樣都分樓層記，以前沒分的就五層都關
  for (const f of FLOOR_LIST) { const s = x.stash?.[f]; if (!s || typeof s !== 'object' || !Array.isArray(s.items)) continue; const z = pick(s.size, Object.keys(SIZES), size), b = frame(z), plan = cleanPlan(s.plan, f, b); if (!plan) continue; const c = frame(z, { [f]: plan }), put = cleanAway(s.away, f); D.stash[f] = { size: z, plan, items: cleanItems(s.items, f, c), paint: cleanPaint({ [f]: s.paint }, () => wetIds(f, c))[f] || null, ...(put.length && { away: put }) }; }
  for (const f of FLOOR_LIST) { const keep = cleanAway(x.away?.[f], f); if (keep.length) D.away[f] = keep; }
  for (const f of ['pool', 'yard']) if (Array.isArray(x.cut?.[f])) { const l = [...new Set(x.cut[f])].filter((k) => typeof k === 'string' && /^\+?(pool|yard)-[a-z]{1,12}\d{0,2}$/.test(k)).slice(0, 80); if (l.length) D.cut[f] = l; }
  if (Array.isArray(x.away?.yard)) { const keep = cleanItems(x.away.yard, 'yard', WIDE, HOLD); if (keep.length) D.away.yard = keep; } if (!Array.isArray(y)) tidyYard(D);
  if (Array.isArray(x.more)) for (const t of x.more) addRoof(D, t); if (deep && x.spare && typeof x.spare === 'object' && x.spare.v === 2) D.spare = lean(clean(x.spare, false)); return D; // 收起來的另一棟只留一層，不會一棟包一棟
}
const lean = ({ stash, spare, at, ...d }) => ({ ...d, stash: {}, at: 0 });
// 整棟重來：現在這棟先收起來，換上另一棟。空的房子不用收
export function trade(D, kind) {
  const now = lean(JSON.parse(J(D))), next = kind === 'spare' ? D.spare : kind === 'hollow' ? hollow(D.size) : defaults(D.size); if (!next) return D; const keep = kind === 'spare' || (Object.values(D.items).some((l) => l.length) && J(now) !== J(lean(clean(defaults(D.size), false)))); return { ...JSON.parse(J(next)), at: D.at, ...(keep ? { spare: now } : D.spare ? { spare: D.spare } : {}) };
}
export function addRoof(D, t) { const s = Object.hasOwn(ITEMS, t) && roofSpot(t, frame(D.size, D.plans), D.items.pool, D.pool); if (!s) return null; const i = { id: fresh(t, D.items.pool), t, ...s }; D.items.pool = [...D.items.pool, i]; return i; }
export function addAt(D, f, t) { // 水電設備放屋頂或院子
  if (D.items[f].length >= MANY || !allowed(t, placeCode(f))) return null; if (f === 'pool') return addRoof(D, t); const s = yardSpot(t, yardFrame(D), D.items.yard, null, zonesOf(D), outs(D)); if (!s) return null; const i = { id: fresh(t, yardAll(D)), t, ...s }; D.items.yard = [...D.items.yard, i]; return i;
}
export const fresh = (t, list) => { for (let n = 1; ; n++) { const id = `${t}-${n}`; if (!list.some((i) => i.id === id)) return id; } }; // 新家具的代號
const set = (id) => id.replace(/\d+$/, ''), whole = (old, have) => (i) => { const g = old.filter((j) => set(j.id) === set(i.id)); return g.length ? g.every((j) => have.has(j.id)) : ![...have].some((id) => set(id) === set(i.id)); }; // 換大小的時候，新的預設多出來的要不要補：同一組（後牆的花台、兩棵樹）一座都沒刪過才補
// 一開始就有的那幾件，換大小之前先記下來：留著的前面加 +，沒有 + 的是刪掉的。回傳：新的大小才有的這一件要不要補
const recall = (D, f, old, have) => {
  const m = new Map((D.cut?.[f] || []).map((k) => [k.replace('+', ''), k[0] === '+'])), full = whole(old, have); for (const i of old) { const on = have.has(i.id); if (m.get(i.id) && !on) for (const k of m.keys()) if (set(k) === set(i.id) && !have.has(k)) m.set(k, false); m.set(i.id, on); } // 這次才刪掉的，同一組看不到的也不補
  D.cut = { ...D.cut, [f]: [...m].map(([k, on]) => (on ? '+' : '') + k) }; return (i) => m.get(i.id) ?? full(i);
};
export const yardAll = (D) => [...D.items.yard, ...(D.away.yard || [])]; // 院子裡的，加上先收起來的

// 換房子大小或屋頂做法時，把屋頂的家具搬過去：
// 沒動過的換成新的預設位置；自己擺過的照比例搬，卡到就找最近的空位；刪掉的不會跑回來；新的預設才有的補進來
function carry(list, was, now, move, fr, pool, floor = 'pool', shut = null, own = null) { // shut：有給的話，真的塞不下的放這裡，不硬擺。own：沒搬過、但要當成自己的東西來搬的
  const old = new Map(was.map((i) => [i.id, J(i)])), next = new Map(now.map((i) => [i.id, i])), bl = blocks(floor, fr, pool), out = [], mine = [], no = new Set(); // no：已經知道塞不下的種類，不用再找一遍
  for (const i of list) { const n = next.get(i.id); if (old.get(i.id) === J(plain(i)) && !own?.(i, n)) { if (n) out.push({ ...n, ...cleanHues(i) }); } else mine.push(i); } // 只換過顏色的，也跟著換到新位置
  for (const i of now) if (!old.has(i.id) && !list.some((j) => j.id === i.id)) out.push({ ...i });
  for (const i of mine) {
    const p = move(i), j = { ...i, ...snap(i, p.x, p.z, fr) };
    if (clash(j, out, bl, fr)) { const s = no.has(j.t) ? null : shut ? nearSpot(j.t, fr, out, bl, j) : freeSpot(j.t, floor, fr, out, bl, j); if (!s) { no.add(j.t); shut.push(j); continue; } Object.assign(j, s); } out.push(j);
  }
  return out;
}

export function resize(D, size) {
  const a = frame(D.size), b = frame(size), kind = D.pool.kind, yard = { ...a, ...reach(D) }; if (a.key === b.key) return;
  const move = (i) => ({ x: i.x <= a.f ? (i.x / a.f) * b.f : b.f + i.x - a.f, z: (i.z / a.d) * b.d }); // 左邊照比例，右邊那條寬度不變
  const got = FLOOR_LIST.map((f) => resizePlan(D, f, size)).filter(Boolean), gone = got.flatMap((g) => g.gone), swap = got.flatMap((g) => g.swap); D.size = size; // 泳道長度照原本填的留著，放不下的部分 poolBox 會先縮短
  const old = roofItems(a, kind), have = new Set(D.items.pool.map((i) => i.id)), back = recall(D, 'pool', old, have);
  D.items.pool = carry(D.items.pool, old, roofItems(b, kind).filter((i) => old.some((j) => j.id === i.id) || back(i)), move, b, D.pool); moveYard(D, yard); return { gone, swap };
}

// 別台裝置要是還開著舊版的頁面，存出來的設計會少掉院子、水電和這一版才有的東西。從這台記得的那份（mine）補回去；不是舊版存的就回傳 null
export function mend(x, mine) {
  if (!x || x.v !== 2 || x.util !== undefined || !mine?.util || !Object.hasOwn(SIZES, x.size)) return null; const M = JSON.parse(J(mine)), y = { ...x, items: { ...x.items }, away: {} }; resize(M, x.size);
  if (x.yard !== M.yard && ['s', 'm', 'l'].includes(x.yard)) { const was = yardWas(M); M.yard = x.yard; M.lot = {}; moveYard(M, was); } for (const k of ['yard', 'lot', 'ground', 'wall', 'gate', 'util', 'habit', 'cut']) y[k] = M[k]; y.items.yard = M.items.yard; if (M.away.yard) y.away.yard = M.away.yard;
  for (const f of [...FLOOR_LIST, 'pool']) { const l = Array.isArray(x.items?.[f]) ? x.items[f] : null; if (!l) continue; const back = M.items[f].filter((i) => LATER.has(i.t) && !l.some((j) => j?.id === i.id)); if (back.length) y.items[f] = [...l, ...back]; if (M.away[f] && J(x.plans?.[f]) === J(M.plans[f])) y.away[f] = M.away[f]; } return y;
}
// 院子換了大小或圍牆：東西照前院、側院、後院各自的比例搬。was：改之前的尺寸。塞不下的收在 D.away.yard，之後夠大就自己擺回來
export const yardWas = (D) => ({ ...frame(D.size), ...reach(D) });
export function moveYard(D, was) {
  const now = yardWas(D); if (J(now) === J(was)) return; const fr = yardFrame(D), list = D.items.yard, kept = D.away.yard || [], a = yardItems(was, was), move = shiftYard(was, now), shut = [], have = new Set(yardAll(D).map((i) => i.id)), any = a.some((i) => have.has(i.id));
  const full = whole(a, have), back = recall(D, 'yard', a, have), next = yardItems(now, now).filter((i) => !kept.some((j) => j.id === i.id) && (a.some((j) => j.id === i.id) || (any && back(i))));
  D.items.yard = carry(list, a, next, move, fr, null, 'yard', shut, (i, n) => { const dyed = i.c || i.c2; return n ? dyed && n.t !== i.t : dyed || !full(i); }); tidyYard(D, shut, kept.map((i) => ({ ...i, ...move(i) })));
}
export const edges = (D) => { const fr = yardFrame(D); return J([fr.box, fr.bl]); }; // 院子的邊界和不能放東西的地方：變了才需要整理
export function tidyYard(D, shut = [], wait = D.away.yard || []) { // 圍牆變厚、多一道門、多一台室外機：只動被擠到的那幾件。wait：之前收起來的，放得下就擺回來
  const fr = yardFrame(D), bl = blocks('yard', fr), list = D.items.yard, bad = issues(list, bl, fr), out = list.filter((i) => !bad[i.id]), at = new Map(list.map((i, k) => [i.id, k])), name = (id, l) => { while (l.some((i) => i.id === id)) id += 'b'; return id; }, no = new Set(), find = (i) => { const s = no.has(i.t) ? null : nearSpot(i.t, fr, out, bl, i); if (!s) no.add(i.t); return s; };
  const fit = (i) => { const j = { ...i, ...snap(i, i.x, i.z, fr) }, s = clash(j, out, bl, fr) ? find(i) : {}; return s && { ...j, ...s }; };
  for (const i of list) if (bad[i.id]) { const j = fit(i); if (j) out.push(j); else shut.push(i); } out.sort((p, q) => at.get(p.id) - at.get(q.id)); const still = [];
  for (const i of wait) { const j = out.length < MANY && fit({ ...i, id: name(i.id, out) }); if (j) out.push(j); else still.push(i); } for (const i of shut) still.push({ ...i, id: name(i.id, still) });
  D.items.yard = out; const { yard: _, ...rest } = D.away; D.away = still.length ? { ...rest, yard: still.slice(0, HOLD) } : rest;
}

export function backIn(D) { const T = { ...D, items: { ...D.items } }; tidyYard(T); return (T.away.yard || []).length < (D.away.yard || []).length; } // 收起來的，現在有沒有哪一件放得下

export function setPool(D, kind) {
  const fr = frame(D.size), was = D.pool.kind; if (was === kind) return; const own = D.items.pool.length > 0, old = roofItems(fr, was), back = recall(D, 'pool', old, new Set(D.items.pool.map((i) => i.id))); D.pool.kind = kind;
  D.items.pool = carry(D.items.pool, old, own ? roofItems(fr, kind).filter((i) => old.some((j) => j.id === i.id) || back(i)) : [], (i) => i, fr, D.pool);
}
