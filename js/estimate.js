// 估價：把設計好的房子一項一項拆開，乘上市場單價。單位是萬元。純計算，要不要算進去由使用者一項一項決定。
import { WORK, STUFF, LAND, POWER } from './prices.js';
import { ITEMS, kin, RACKS } from './catalog.js';
import { LEVEL, placeOf, titleOf } from './stations.js';
import { FLOOR_LIST } from './replan.js';
import { GRADE_NAME } from './words.js';
import { measure, WET, LOUD, ROUGH } from './measure.js';
import { PLACES } from './places.js';
import { GEAR, gearNow } from './gear.js';
import { POOLS } from './plan.js';
import { power } from './sim.js';

export const TIER = { low: '便宜抓', mid: '均價', high: '貴一點' }, TEA = 65; // TEA：一杯珍奶幾元
const AT = { low: 0, mid: 1, high: 2 }, sum = (l, f = (x) => x) => l.reduce((n, x) => n + f(x), 0);
const FLOOR = { basic: 'base_basic', mid: 'base_mid', high: 'base_high' };

// 一行：id 名字 數量 單位 單價。f 是哪一層（0 到 5，null 是整棟）。sub 是展開以後看到的細項
export function estimate(D, C, tier = D.level, M = measure(D, C)) {
  const k = AT[tier] ?? 1, W = (id) => WORK[id][k], S = (t) => STUFF[t][k], skip = D.skip || {}, g = gearNow(D), groups = [];
  const cell = (id, n, q, unit, p, more = {}) => ({ id, n, q, unit, p, v: q * p, ...more }), group = (id, n, lines) => { const l = lines.filter((x) => x && x.v > 0.004).map((x) => { const off = !!skip[x.id], sub = x.sub?.map((s) => ({ ...s, off: !!skip[s.id] })); return { ...x, off, sub, full: x.v, v: off ? 0 : sub ? sum(sub, (s) => (s.off ? 0 : s.v)) : x.v }; }); if (l.length) groups.push({ id, n, lines: l, v: sum(l, (x) => x.v), full: sum(l, (x) => x.full) }); };
  const nest = (id, n, sub, more = {}) => { const l = sub.filter((s) => s && s.v > 0.004); return l.length ? { id, n, sub: l, v: sum(l, (s) => s.v), ...more } : null; };

  const land = D.area && LAND[D.area]; if (land) group('land', '土地', [cell('land', PLACES[D.area].n, C.lot.use, '坪', land[k])]);

  const lane = D.pool.kind === 'lane', jet = D.pool.kind === 'jet', P = C.pool, shell = M.built * W('rc'), wet = lane ? W('pool_base') + W('pool_m2') * P.area + W('pool_beam') * M.beam : jet ? W('jet') + W('pool_beam') * M.beam : 0, skin = M.out * W(`out_${M.face[0]}`), lift = W(`lift_${g.lift}`);
  group('house', '蓋房子', [cell('rc', '鋼筋混凝土結構', M.built, '坪', W('rc'), { note: '五層加陽台和屋頂的樓梯間，水電管線、防水、一般門窗都在裡面。' }), cell('design', '建築師和簽證', W('design'), '％', (shell + wet + skin + lift) / 100, { say: `工程費的 ${W('design')}％` }), cell('survey', '鑽探、請照、接水電', 1, '次', W('survey')), cell('gate', '大門和圍牆', 1, '套', W('gate')), cell('yard', '前後院鋪面和植栽', M.yard, '坪', W('yard'))]);
  const roof = D.items.pool, many = (l) => { const n = new Map(); for (const i of l) n.set(i.t, (n.get(i.t) || 0) + 1); return [...n]; }, heat = ITEMS.hp_s.g, U = { hp_s: '台', hp_m: '台', hp_l: '台', solar: '片', genset: '台' };
  group('roof', '屋頂', [
    lane && nest('pool', `泳池 ${+P.len.toFixed(1)} × ${+P.w.toFixed(1)} 公尺`, [cell('pool.base', '過濾、幫浦、管線和燈', 1, '套', W('pool_base')), cell('pool.m2', '池體、防水和磁磚', P.area, '平方公尺', W('pool_m2')), cell('pool.beam', '把樓板和梁柱加粗', M.beam, '噸', W('pool_beam'))], { f: 5 }),
    jet && nest('pool', POOLS.jet.name, [cell('pool.jet', '一體成型的池子，吊上去裝好', 1, '座', W('jet')), cell('pool.beam', '把樓板和梁柱加粗', M.beam, '噸', W('pool_beam'))], { f: 5 }),
    P.area ? cell('deck', '泳池旁的木平台', M.roof, '坪', W('deck'), { f: 5 }) : roof.length > 0 && cell('garden', '木平台、花台和防水', M.roof, '坪', W('garden') / 20, { f: 5 }),
    P.area > 0 && C.give > 0 && cell('hex', '把機房的熱送上來的管子', 1, '套', W('hex'), { f: 5 }),
    ...many(roof.filter((i) => ITEMS[i.t].g === heat)).map(([t, n]) => cell(`roof.${t}`, ITEMS[t].n, n, U[t] || '台', S(t), { f: 5 }))]);

  group('skin', '外牆和窗戶', [cell('face', `外牆（${M.face[1]}）`, M.out, '坪', W(`out_${M.face[0]}`)), g.window === 'quiet' && cell('quiet', '換成隔音窗', M.glass, '平方公尺', W('windows') - 0.7, { note: '一般氣密窗已經算在結構裡，這裡只算多出來的。' }), g.curtain !== 'none' && cell('curtain', g.curtain === 'auto' ? '電動窗簾' : '窗簾', Math.round(sum(M.floors, (q) => q.drapes)), '窗', W(g.curtain === 'auto' ? 'curtain_e' : 'curtain')), g.shutter !== 'none' && M.gate > 0 && cell('shutter', g.shutter === 'fancy' ? '木紋車庫門' : '電動車庫門', 1, '樘', W(g.shutter === 'fancy' ? 'garage_fancy' : 'garage') * M.gate)]);
  group('lift', '電梯', [cell('lift', GEAR[0].o[g.lift], 1, '座', lift)]);

  const wash = []; const fit = M.floors.map((q) => { // 每一層的裝潢
    if (q.bare) return null; const i = placeOf(D, q.f), id = (x) => `fit.${q.f}.${x}`, grade = D.grades[q.f] || D.grade, racked = new Set(C.rooms.filter((r) => r.floor === q.f && r.racks && r.u === 'server').map((r) => r.id)), live = q.rooms.filter((r) => r.u !== 'empty' && r.u !== 'pipe'), done = live.filter((r) => !ROUGH.includes(r.u) && !racked.has(r.id) && !(q.f === 'garage' && r.id === 'hall')), dry = live.filter((r) => !WET.includes(r.u) && !racked.has(r.id)), by = (l, key, amount) => { const m = new Map(); for (const r of l) { const [kind, name] = r[key], o = m.get(name) || { kind, name, q: 0 }; o.q += amount(r); m.set(name, o); } return [...m.values()].filter((o) => o.q > 0.05); };
    const baths = live.filter((r) => WET.includes(r.u)), loud = live.filter((r) => LOUD.includes(r.u)), pipes = live.filter((r) => r.u === 'kitchen' || r.u === 'laundry'); wash.push(...pipes);
    const bath = sum(baths, (r) => W('bath') * (1 + Math.max(0, r.a - 1.5) * 0.25) + Math.max(0, W(`floor_${r.floor[0]}`) - W('floor_tile')) * r.a);
    return nest(`fit.${q.f}`, `${LEVEL[i]} ${titleOf(D, q.f)}`, [
      cell(id('base'), `天花板、燈和木作（${GRADE_NAME[grade]}）`, sum(done, (r) => r.a), '坪', W(FLOOR[grade])),
      ...by(dry, 'floor', (r) => r.a).map((o) => cell(id(`fl-${o.kind}`), o.name, o.q, '坪', W(`floor_${o.kind}`))),
      ...by(dry, 'wall', (r) => r.m2 / 3.3058).map((o) => cell(id(`wa-${o.kind}`), `牆面（${o.name}）`, o.q, '坪', W(`wall_${o.kind}`))),
      cell(id('glass'), '玻璃隔間', q.part.glass, '公尺', W('part_glass')), cell(id('light'), '隔間牆', q.part.light, '公尺', W('part_light')), cell(id('low'), '矮牆', q.part.low, '公尺', W('part_low')), cell(id('door'), '房門升級', q.doors, '樘', W('door')),
      baths.length && { ...cell(id('bath'), '衛浴磁磚和施工', baths.length, '間', bath / baths.length) }, loud.length && cell(id('loud'), '隔音', sum(loud, (r) => r.a), '坪', W('sound')), i < 5 && cell(id('stair'), '樓梯扶手和踏板', 1, '段', W('stairfin'))], { f: i });
  });
  if (wash.length > 2) fit.push(cell('fit.pipes', '多出來的廚房和洗衣管線', wash.length - 2, '間', W('wetroom')));
  group('fit', '各樓層裝潢', fit);

  const cool = M.floors.flatMap((q) => q.cool), small = cool.filter((a) => a <= 9).length, big = cool.length - small, duct = Math.ceil(sum(cool) / 10);
  group('gear', '全棟設備', [
    g.ac === 'fan' ? cell('ac', '電風扇', cool.length, '台', W('fan')) : g.ac === 'duct' ? cell('ac', '藏在天花板的冷氣', duct, '台', W('ac_duct')) : nest('ac', '壁掛冷氣', [cell('ac.s', '小房間', small, '台', W('ac_s')), cell('ac.l', '大空間', big, '台', W('ac_l'))]),
    cell('boiler', g.boiler === 'heat' ? '熱泵熱水器' : '瓦斯熱水器', 1, '台', W(g.boiler === 'heat' ? 'boiler' : 'gasboiler')), g.lock && cell('lock', '電子鎖', 1, '組', W('lock')), g.cam && cell('cam', '監視器', g.cam, '支', W('cam') / 8), g.robot && cell('robot', '掃地機器人', g.robot, '台', W('robot')), g.dehumid && cell('dehumid', '除濕機', g.dehumid, '台', W('dehumid')),
    g.wifi && cell('wifi', '全棟 Wi-Fi', 1, '套', W('wifi')), g.smart && cell('smart', '智慧燈光', 1, '套', W('smart')), g.erv && cell('erv', '換氣系統', 1, '套', W('erv')), g.water && cell('water', '全棟淨水', 1, '套', W('water')), g.rain && cell('rain', '雨水回收', 1, '套', W('rain'))]);

  const T = D.items, tech = (t) => ITEMS[t].g === '機房', each = (f, l) => nest(`it.${f}`, f === 'pool' ? '屋頂' : `${LEVEL[placeOf(D, f)]} ${titleOf(D, f)}`, many(l).map(([t, n]) => cell(`it.${f}.${t}`, ITEMS[t].n, n, '件', S(t))).sort((a, b) => b.v - a.v), { f: placeOf(D, f) });
  group('stuff', '家具家電', [...FLOOR_LIST].sort((a, b) => placeOf(D, a) - placeOf(D, b)).map((f) => each(f, T[f].filter((i) => !tech(i.t)))).concat(each('pool', roof.filter((i) => ITEMS[i.t].g !== heat))));

  const all = FLOOR_LIST.flatMap((f) => T[f].map((i) => ({ ...i, f }))), racks = all.filter((i) => kin(i.t) === 'rack'), rooms = C.rooms.filter((q) => q.racks), real = rooms.filter((q) => q.u === 'server'), kw = C.kw + sum(C.rooms, (q) => q.aid), on = (l) => { const s = new Set(l.map((i) => i.f)); return s.size === 1 ? placeOf(D, [...s][0]) : null; }, kit = (t, unit) => { const l = all.filter((i) => i.t === t); return l.length > 0 && cell(`ai.${t}`, ITEMS[t].n, l.length, unit, S(t), { f: on(l) }); };
  group('ai', '機房', [...RACKS.map((t) => kit(t, '櫃')), kit('crac', '台'), kit('cdu', '台'), kit('ups', '台'), kit('battery', '台'), kit('gas', '支'), kit('panel', '組'),
    real.length > 0 && cell('ai.room', '機房改裝：高架地板、線槽、隔音門', real.length, '間', W('room'), { f: on(real.map((q) => ({ f: q.floor }))) }), racks.length > real.length && cell('ai.wire', '每多一櫃的地板和線路', racks.length - real.length, '櫃', W('perrack'), { f: on(racks) }), kw > 10 && cell('ai.line', '向台電加大供電', Math.ceil((kw - 10) / 10), '份', W('line'), { say: `多要 ${Math.ceil((kw - 10) / 10) * 10} 千瓦` })]);

  const total = sum(groups, (x) => x.v), by = LEVEL.map((n, f) => ({ f, n, title: titleOf(D, f === 5 ? 'pool' : f ? D.order[f - 1] : 'garage'), v: sum(groups, (x) => sum(x.lines, (l) => (l.f === f ? l.v : 0))), bare: f < 5 && M.floors.find((q) => placeOf(D, q.f) === f).bare })), floors = [...by, { f: null, n: '整棟共用', title: '', v: total - sum(by, (x) => x.v) }];
  return { tier, groups, total, floors, none: !land, M, off: sum(groups, (x) => x.full - x.v) };
}
// 每個月電費幾元：用得越多，越貴的那一段越長
export function bill(D, C) { const p = power(D, C), n = Math.max(0, p.net); return { ...p, yuan: Math.round((Math.min(n, 2000) * POWER.first + Math.max(0, n - 2000) * POWER.over + POWER.fee) / 10) * 10 }; }
// 同一棟搬到別的地方要多少，由低到高
export const elsewhere = (D, C, e, k = AT[e.tier]) => { const rest = e.total - (e.groups.find((x) => x.id === 'land')?.v || 0); return Object.keys(PLACES).map((id) => ({ id, n: PLACES[id].n, land: LAND[id][k] * C.lot.use, v: rest + (D.skip?.land ? 0 : LAND[id][k] * C.lot.use) })).sort((a, b) => a.v - b.v); };
