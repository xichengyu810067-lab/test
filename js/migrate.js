// 舊版存檔（v1）搬到現在的樣子：固定的衛浴和機房設備變成一般家具，「先空著」變成空屋，套餐機櫃拆成一櫃一櫃。
import { frame, showerZ, cleanPool, solarOn } from './plan.js';
import { lay, classicPlan, blankPlan, cleanPlan } from './rooms.js';
import { settleAll, FLOOR_LIST } from './replan.js';
import { ITEMS } from './catalog.js';
import { enough, compute } from './sim.js';

const r2 = (n) => Math.round(n * 100) / 100;
// 舊版每層固定的衛浴、廚具、洗衣機：[款式, 區域, x 比例, x 偏移, z 比例, z 偏移, 角度]
const TWO = [['toilet', 'W', 1, -0.38, 0, 0.6, 270], ['basin', 'W', 1, -0.27, 0, 1.6, 270]], WET = [...TWO, ['shower', 'W', 0, 0.65, 1, -0.58, 180]];
const FIX = { garage: WET, ai: TWO, play: WET, bed: [...TWO, ['washer', 'U', 1, -0.38, 0.5, 0, 270], ['tub', 'B', 0.5, 0, 1, -0.75, 180], ['vanity', 'B', 0, 1.02, 0, 0.37, 0], ['shower', 'B', 0, 0.55, 0, 2.15, 90]], live: [...WET, ['kitchen', 'B', 0, 1.42, 1, -0.36, 180]] };
const fixtures = (floor, fr) => FIX[floor].map(([t, z, fx, ox, fz, oz, r], k) => { const [x0, z0, x1, z1] = fr.zones[z]; return { id: `${floor}-old${k}`, t, x: r2(x0 + (x1 - x0) * fx + ox), z: r2(z0 + (z1 - z0) * fz + oz), r }; });
// 舊版的機房：一排機櫃站在中段，配電盤和不斷電在電力間；沒有電力間就靠機房後面的牆
const KINDS = { 1: ['rackm'], 2: ['rack4', 'rackd'], 4: ['rack', 'rackd', 'rackn', 'rack0'] };
function gear(floor, fr, kinds) {
  const { L, R } = lay(floor, fr), list = [], S = L.find((r) => r.u === 'server'), P = [...L, ...R].find((r) => r.u === 'power'), add = (t, x, z, r) => list.push({ id: `${floor}-g${list.length}`, t, x: r2(x), z: r2(z), r });
  if (S && S.b - S.a > 3.2) {
    const { a, b, c } = S, z = c && c[1] < b - 0.3 ? Math.max(a + 1.85, Math.min(c[1] + 0.55, b - 1.45)) : a + 1.85, W = c && c[0] < z + 0.54 && c[1] > z - 0.54 ? S.main[2] : fr.f, n = Math.min(kinds.length, Math.max(1, Math.floor((W - 1.96) / 0.66 + 1e-6)));
    for (let i = 0; i <= n; i++) add(i < n ? kinds[i] : 'crac', 0.45 + i * 0.66, z, 180);
    if (c && c[1] < b - 0.6) add('gas', fr.f - 0.28, c[1] + 0.45, 0); else if (c && c[0] > a + 0.6) add('gas', fr.f - 0.28, c[0] - 0.35, 0); else add('gas', S.main[2] - 0.28, S.door?.axis === 'z' && S.door.a < a + 1.2 ? b - 0.3 : a + 0.3, 0);
    if (!P && b - z >= 2.25) { add('ups', 0.8, b - 0.48, 180); add('panel', 2, b - 0.16, 180); }
  }
  if (P) { const [x0, , x1, z1] = P.main, side = P.side === 'R', v = !!P.via; if (S) { if (side) add('ups', v ? x0 + 0.48 : x1 - 0.48, z1 - 0.73, v ? 90 : 270); else add('ups', x0 + 0.8, z1 - 0.48, 180); } add('panel', side && !v ? x0 + 0.55 : x1 - 0.6, z1 - 0.16, 180); }
  return list;
}

export function upgrade(x) {
  const size = ['s', 'm', 'l'].includes(x.size) ? x.size : 'm', base = frame(size), late = Array.isArray(x.later) ? x.later : [], order = Array.isArray(x.order) ? x.order : [], plans = {}, items = {}, stash = {}, paint = { ...(x.paint && typeof x.paint === 'object' && x.paint) }, own = (p) => { for (const r of [...p.L, p.N, ...p.R]) r.own = 1; return p; };
  const had = {}; for (const f of FLOOR_LIST) had[f] = x.plans && Object.hasOwn(x.plans, f) ? cleanPlan(x.plans[f], f, base) : null; let seen = had.ai ? 0 : 1; for (const f of FLOOR_LIST) if (had[f]) for (const r of had[f].L) if (r.u === 'server' && seen++) r.u = 'empty'; // 舊版一棟只有一間機房
  const kinds = (typeof x.racks === 'number' && KINDS[x.racks]) || KINDS[2], good = (l) => (Array.isArray(l) ? l.filter((i) => i && typeof i.t === 'string' && Object.hasOwn(ITEMS, i.t) && !ITEMS[i.t].fix && Number.isFinite(i.x) && Number.isFinite(i.z)).map((i) => (Number.isFinite(i.r) ? i : { ...i, r: 0 })) : null);
  for (const f of FLOOR_LIST) {
    const plan = had[f] || own(classicPlan(f, base)), fr = frame(size, { [f]: plan }), mine = good(x.items?.[f]), tools = gear(f, fr, kinds), all = mine && [...mine, ...(had[f] ? [] : fixtures(f, fr)), ...tools]; // 沒有家具清單的樓層，之後會照用途重擺
    if (!mine) { plans[f] = plan; continue; } const full = settleAll(f, fr, all, order[3] === f).items;
    if (!late.includes(f)) { plans[f] = plan; items[f] = full; continue; } stash[f] = { size, plan, items: full, paint: paint[f] || null }; delete paint[f]; const server = plan.L.some((r) => r.u === 'server'), blank = cleanPlan(blankPlan(base), f, base);
    if (server) { blank.L = [{ id: 'a', u: 'empty', z: base.zones.B[1], w: 'open' }, { id: 'b', u: 'server', z: base.d, w: 'glass', own: 1 }]; plans[f] = blank; items[f] = gear(f, frame(size, { [f]: blank }), kinds); } else { plans[f] = blank; items[f] = []; } // 先空著的樓層：機房照樣留著，其他的收起來
  }
  const roof = good(x.items?.pool); if (roof) items.pool = [...roof, { id: 'pool-outshower', t: 'outshower', x: r2(base.w - 0.6), z: showerZ(base), r: 270 }, ...solarOn(base)];
  const p = cleanPool(x.pool), out = { ...x, v: 2, size, plans, items, stash, paint, area: x.area === 'z14' && x.landPrice == null ? null : x.area };
  if (roof && p.temp > 17 && p.kind !== 'none') { const D = { ...out, pool: p, items: { ...Object.fromEntries([...FLOOR_LIST, 'yard'].map((f) => [f, []])), ...items } }; out.more = enough(compute(D).short); } // 原本指定的水溫，換成夠力的熱泵；位置在 design.js 找
  return out;
}
