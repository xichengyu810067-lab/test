// 這棟房子會怎樣：機房熱不熱、池水幾度、停電撐多久、地要多大。加一台少一台馬上重算，不算錢。純計算，單位是公尺、千瓦、度。
import { PING, frameOf, poolBox } from './plan.js';
import { ITEMS, kin } from './catalog.js';
import { lay } from './rooms.js';
import { FLOOR_LIST, home } from './replan.js';
import { gearNow } from './gear.js';
import { lotFor } from './yard.js';
import { burner } from './util.js';

export const HEAT = { cold: 17, nice: 28, hot: 42, tub: 41, perM2: 0.167, recover: 0.7, cop: 5, room: 2.5 }; // cold：冬天沒加熱的池水。perM2：每平方公尺水面要幾千瓦才有 nice 度。recover：機房的熱收得回幾成。cop：熱泵用一度電搬幾度的熱。room：普通房間的冷氣順便壓得住幾千瓦
const sum = (l, f = (x) => x) => l.reduce((n, x) => n + f(x), 0);

// 還壓不住幾千瓦的話，要加哪幾台：差一點用機房空調，差很多用水冷主機
export const chill = (kw) => { const { crac, cdu } = ITEMS; return kw > crac.cool * 3 ? Array(Math.ceil(kw / cdu.cool)).fill('cdu') : Array(Math.ceil(kw / crac.cool)).fill('crac'); };
// 每一間有機櫃的房間：裡面多熱、冷氣壓不壓得住
export function heatRooms(D, fr = frameOf(D)) {
  const out = []; for (const floor of FLOOR_LIST) {
    const list = D.items[floor].filter((i) => ITEMS[i.t].kw != null || ITEMS[i.t].cool); if (!list.length) continue; const lo = lay(floor, fr), by = new Map();
    for (const i of list) { const r = home(lo, i); let q = by.get(r.sp); if (!q) { by.set(r.sp, (q = { floor, id: r.id, u: r.u, racks: 0, kw: 0, cracs: 0, air: 0, wet: 0 })); out.push(q); } if (r.u === 'server' && q.u !== 'server') Object.assign(q, { id: r.id, u: r.u }); if (ITEMS[i.t].cool) { q.cracs++; q[i.t === 'cdu' ? 'wet' : 'air'] += ITEMS[i.t].cool; } else { q.racks++; q.kw += ITEMS[i.t].kw; } }
  }
  for (const q of out) { q.cool = q.air + q.wet; const cap = q.cool + (gearNow(D).ac === 'fan' ? 0 : HEAT.room), over = q.kw - cap; q.temp = Math.round(over <= 0 ? 21 + (4 * q.kw) / (cap || 1) : Math.min(62, Math.max(30, 25 + over * 3.2))); q.more = over > 0.01 ? chill(over) : []; q.give = Math.min(q.kw, q.cool) * HEAT.recover; const w = Math.min(q.kw, q.wet); q.aid = w / 12 + Math.min(q.kw - w, q.air) / 3.2; q.mini = Math.min(cap - q.cool, Math.max(0, q.kw - q.cool)); } // more：還要加哪幾台才夠。aid：冷卻本身吃幾千瓦，水冷省很多。mini：一般冷氣幫忙壓掉幾千瓦
  return out;
}
// 池水能到幾度。share 是「給得出的熱」除以「維持 28 度要的熱」
const warmBy = (share) => (share < 1 ? HEAT.cold + (HEAT.nice - HEAT.cold) * share : HEAT.nice + (share - 1) * 5), needFor = (t) => (t <= HEAT.nice ? (t - HEAT.cold) / (HEAT.nice - HEAT.cold) : 1 + (t - HEAT.nice) / 5);

export function compute(D) {
  const fr = frameOf(D), lot = lotFor(D), rooms = heatRooms(D, fr), b = poolBox(fr, D.pool), all = FLOOR_LIST.flatMap((f) => D.items[f].map((i) => ({ ...i, f }))).concat(...['pool', 'yard'].map((f) => D.items[f].map((i) => ({ ...i, f })))), kw = sum(rooms, (q) => q.kw), give = sum(rooms, (q) => q.give), pumps = all.filter((i) => ITEMS[i.t].heat), push = sum(pumps, (i) => ITEMS[i.t].heat);
  const pool = b ? { kind: D.pool.kind, len: b.len, w: b.w, depth: b.depth, area: b.w * b.len, m3: D.pool.kind === 'jet' ? 6.8 : b.w * b.len * b.depth } : { kind: 'none', len: 0, w: 0, depth: 0, area: 0, m3: 0 }, full = HEAT.perM2 * pool.area, fire = full ? burner(D) : 0;
  const auto = D.pool.temp == null, top = full ? Math.min(HEAT.hot, warmBy((give + push + fire) / full)) : 0, low = full ? Math.max(8, HEAT.cold - (11 * push) / full) : 0, water = !full ? 0 : auto ? Math.max(Math.min(HEAT.nice, top), Math.min(HEAT.hot, warmBy((give + push) / full))) : Math.min(top, Math.max(low, D.pool.temp)), free = full ? Math.min(HEAT.hot, warmBy(give / full)) : 0, want = full * needFor(water), run = !full ? 0 : want < 0 ? -want : Math.min(push, Math.max(0, want - give)), burn = want > 0 ? Math.max(0, want - give - push) : 0; // top、low：現在的設備最熱、最冷做得到幾度。free：只靠機房幾度。run：熱泵實際要出幾千瓦。burn：不夠的由瓦斯鍋爐補，沒指定幾度的話只補到 nice 度
  const kwh = sum(all, (i) => ITEMS[i.t].kwh || 0), server = [...rooms].sort((p, q) => q.kw - p.kw || q.racks - p.racks).find((q) => q.racks)?.floor || null, short = full && !auto && D.pool.temp > top + 0.5 ? full * needFor(D.pool.temp) - give - push - fire : 0; // short：想要的溫度還差幾千瓦
  return {
    fr, lot, floor: fr.area / PING, floors: (fr.area / PING) * 5, pool, rooms, racks: sum(rooms, (q) => q.racks), kw, give, server, pumps, push, top, low, free, water, tub: D.pool.tub ?? HEAT.tub, short, heat: { auto, run, burn, fire, want, full, share: !give || !full ? 0 : want > 0 ? Math.min(1, give / want) : 1 },
    power: { kwh, min: kw ? (kwh / kw) * 60 : Infinity, gen: sum(all, (i) => ITEMS[i.t].gen || 0) }, sun: sum(all, (i) => ITEMS[i.t].pv || 0),
  };
}
// 還差幾千瓦的話，建議加哪幾台
export const enough = (kw) => { const out = []; while (kw > 0.05) { const t = kw > ITEMS.hp_m.heat ? 'hp_l' : kw > ITEMS.hp_s.heat ? 'hp_m' : 'hp_s'; out.push(t); kw -= ITEMS[t].heat; } return out; };
export const racksIn = (D, floor) => D.items[floor].filter((i) => ITEMS[i.t] && kin(i.t) === 'rack').length;
