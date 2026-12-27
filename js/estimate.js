// 估價：把設計好的房子一項一項拆開，乘上市場單價。單位是萬元。純計算，要不要算進去由使用者一項一項決定。
import { WORK, STUFF, LAND } from './prices.js';
import { ITEMS, kin, zh, RACKS, GENS, TANKS } from './catalog.js';
import { LEVEL, placeOf, titleOf } from './stations.js';
import { FLOOR_LIST } from './replan.js';
import { GRADE_NAME } from './words.js';
import { measure, acsOf, WET, LOUD, ROUGH } from './measure.js';
import { PLACES } from './places.js';
import { GEAR, gearNow } from './gear.js';
import { POOLS, PING, hasCar } from './plan.js';
import { ledger, feedOf } from './use.js';
import { nameOf } from './paint.js';
import { FEED, utilNow, boilerNow, taps, routes } from './util.js';
import { yardSize, ZONES, SIDES, SOIL, FENCE, GATES } from './yard.js';

export const TIER = { low: '便宜抓', mid: '均價', high: '貴一點' }, TEA = 65; // TEA：一杯珍奶幾元
const AT = { low: 0, mid: 1, high: 2 }, sum = (l, f = (x) => x) => l.reduce((n, x) => n + f(x), 0), n0 = (v) => Math.round(v).toLocaleString('en-US');
const FLOOR = { basic: 'base_basic', mid: 'base_mid', high: 'base_high' }, HV = [100, 200, 500, 1000];
const many = (l) => { const n = new Map(); for (const i of l) n.set(i.t, (n.get(i.t) || 0) + 1); return [...n]; }; // 同一種的合成一行：[是什麼, 幾件]
const utility = (i) => ITEMS[i.t].g === ITEMS.hp_s.g, machine = (i) => ITEMS[i.t].g === ITEMS.rack.g; // 水電設備和機房設備各自有一類，不跟家具算在一起

// 一行：id 名字 數量 單位 單價。f 是哪一層（0 到 5，院子是 6，null 是整棟）。sub 是展開以後看到的細項
export function estimate(D, C, tier = D.level, M = measure(D, C)) {
  const k = AT[tier] ?? 1, W = (id) => WORK[id][k], S = (t) => STUFF[t][k], skip = D.skip || {}, g = gearNow(D), groups = [], T = D.items;
  const cell = (id, n, q, unit, p, more = {}) => ({ id, n, q, unit, p, v: q * p, ...more }), some = (l) => l.filter((x) => x && x.v > 0.004);
  const nest = (id, n, sub, more = {}) => { const l = some(sub); return l.length ? { id, n, sub: l, v: sum(l, (s) => s.v), ...more } : null; };
  const group = (id, n, lines, note = '') => {
    const l = some(lines).map((x) => { const off = !!skip[x.id], sub = x.sub?.map((s) => ({ ...s, off: !!skip[s.id] })); return { ...x, off, sub, full: x.v, v: off ? 0 : sub ? sum(sub, (s) => (s.off ? 0 : s.v)) : x.v }; });
    if (l.length) groups.push({ id, n, note, lines: l, v: sum(l, (x) => x.v), full: sum(l, (x) => x.full) });
  };

  const land = D.area && LAND[D.area]; if (land) group('land', '土地', [cell('land', PLACES[D.area].n, C.lot.use, '坪', land[k])]);

  // 蓋房子、屋頂、外牆、電梯
  const lane = D.pool.kind === 'lane', jet = D.pool.kind === 'jet', P = C.pool, shell = M.built * W('rc'), wet = lane ? W('pool_base') + W('pool_m2') * P.area + W('pool_beam') * M.beam : jet ? W('jet') + W('pool_beam') * M.beam : 0, skin = M.out * W(`out_${M.face[0]}`), lift = W(`lift_${g.lift}`), works = shell + wet + skin + lift;
  const beam = cell('pool.beam', '加粗樓板和梁柱，撐住水和池子', M.beam, '噸', W('pool_beam'));
  group('house', '蓋房子', [cell('rc', '鋼筋混凝土結構', M.built, '坪', W('rc'), { note: '五層加陽台和屋頂的樓梯間。屋裡的水管、電線、防水和一般門窗都在裡面。' }), cell('design', '建築師設計和監工', W('design'), '％', works / 100, { say: `${['結構', wet && '泳池', '外牆', '電梯'].filter(Boolean).join('、')}共 ${n0(works)} 萬的 ${W('design')}％` }), cell('survey', '地質鑽探、測量、請照', 1, '次', W('survey'))]);
  group('roof', '屋頂', [
    lane && nest('pool', `泳池 ${+P.len.toFixed(1)} × ${+P.w.toFixed(1)} 公尺`, [cell('pool.base', '過濾、幫浦、管線和燈', 1, '套', W('pool_base')), cell('pool.m2', '池體、防水和磁磚', P.area, '平方公尺', W('pool_m2')), beam], { f: 5 }),
    jet && nest('pool', POOLS.jet.name, [cell('pool.jet', '一體成型的池子，吊上去裝好', 1, '座', W('jet')), beam], { f: 5 }),
    P.area ? cell('deck', '泳池旁的木平台', M.roof, '坪', W('deck'), { f: 5 }) : cell('garden', '木平台和防水', M.roof, '坪', W('garden') / 20, { f: 5 }),
    P.area > 0 && C.give > 0 && cell('hex', '機房的熱水管，接到泳池', 1, '套', W('hex'), { f: 5 }),
    ...many(T.pool.filter((i) => ITEMS[i.t].heat)).map(([t, n]) => cell(`roof.${t}`, ITEMS[t].n, n, '台', S(t), { f: 5 }))]);
  group('skin', '外牆和窗戶', [cell('face', `外牆（${M.face[1]}）`, M.out, '坪', W(`out_${M.face[0]}`)), g.window === 'quiet' && cell('quiet', '換成隔音窗', M.panes, '平方公尺', W('windows') - 0.7, { note: '一般氣密窗已經算在結構裡，這裡只算多出來的。' }), g.curtain !== 'none' && cell('curtain', g.curtain === 'auto' ? '電動窗簾' : '窗簾', Math.round(sum(M.floors, (q) => q.drapes)), '窗', W(g.curtain === 'auto' ? 'curtain_e' : 'curtain')), g.shutter !== 'none' && M.gate > 0 && cell('shutter', g.shutter === 'fancy' ? '木紋車庫門' : '電動車庫門', 1, '樘', W(g.shutter === 'fancy' ? 'garage_fancy' : 'garage') * M.gate),
    WORK[`balcony_${D.deco.balcony}`] && cell('balcony', `陽台擺${nameOf(D.deco.balcony)}`, 4, '層', W(`balcony_${D.deco.balcony}`)), D.deco.string && cell('strings', '外牆和陽台的燈串', 1, '組', W('strings'))]);
  group('lift', '電梯', [cell('lift', GEAR[0].o[g.lift], 1, '座', lift)]);

  // 每一層的裝潢。放機櫃的那幾間，地板和天花板算在機房那一類，牆照算；自己另外挑了地板的，地板也照算
  const wash = [], fit = M.floors.map((q) => {
    const i = placeOf(D, q.f), id = (x) => `fit.${q.f}.${x}`, grade = D.grades[q.f] || D.grade, racked = new Set(C.rooms.filter((r) => r.floor === q.f && r.racks && r.u === 'server').map((r) => r.id)), live = q.rooms.filter((r) => r.u !== 'empty' && r.u !== 'pipe'), done = live.filter((r) => !ROUGH.includes(r.u) && !racked.has(r.id) && !(q.f === 'garage' && r.id === 'hall'));
    const dry = q.rooms.filter((r) => r.u !== 'pipe' && !WET.includes(r.u) && ((r.u !== 'empty' && !q.bare) || r.own)), at = (key) => dry.filter((r) => (r.u !== 'empty' && !q.bare && !(key === 'f' && racked.has(r.id))) || r.own?.[key]), by = (l, key, amount) => { const m = new Map(); for (const r of l) { const [kind, name] = r[key], o = m.get(kind) || { kind, names: new Set(), q: 0 }; o.q += amount(r); o.names.add(name); m.set(kind, o); } return [...m.values()].filter((o) => o.q > 0.05).map((o) => ({ ...o, name: o.names.size > 2 ? zh`${[...o.names][0]}等 ${o.names.size} 種` : [...o.names].join('、') })); };
    const baths = live.filter((r) => WET.includes(r.u)), loud = live.filter((r) => LOUD.includes(r.u)), pipes = live.filter((r) => r.u === 'kitchen' || r.u === 'laundry'); wash.push(...pipes);
    const bath = sum(baths, (r) => W('bath') * (1 + Math.max(0, r.a - 1.5) * 0.25) + Math.max(0, W(`floor_${r.floor[0]}`) - W('floor_tile')) * r.a + Math.max(0, W(`wall_${r.wall[0]}`) - W('wall_subway')) * r.m2 / PING);
    return nest(`fit.${q.f}`, `${LEVEL[i]} ${titleOf(D, q.f)}`, [
      !q.bare && cell(id('base'), `天花板、燈和木作（${GRADE_NAME[grade]}）`, sum(done, (r) => r.a), '坪', W(FLOOR[grade])),
      ...by(at('f'), 'floor', (r) => r.a).map((o) => cell(id(`fl-${o.kind}`), o.name, o.q, '坪', W(`floor_${o.kind}`))),
      ...by(at('w'), 'wall', (r) => r.m2 / PING).map((o) => cell(id(`wa-${o.kind}`), `牆面（${o.name}）`, o.q, '坪', W(`wall_${o.kind}`))),
      ...(q.bare ? [] : [cell(id('glass'), '玻璃隔間', q.part.glass, '公尺', W('part_glass')), cell(id('light'), '隔間牆', q.part.light, '公尺', W('part_light')), cell(id('low'), '矮牆', q.part.low, '公尺', W('part_low')), cell(id('door'), '房門升級', q.doors, '扇', W('door')),
        baths.length && cell(id('bath'), '衛浴磁磚和施工', baths.length, '間', bath / baths.length), loud.length && cell(id('loud'), '隔音', sum(loud, (r) => r.a), '坪', W('sound')), i < 5 && cell(id('stair'), '樓梯扶手和踏板', 1, '段', W('stairfin'))])], { f: i });
  });
  if (wash.length > 2) fit.push(cell('fit.pipes', '多出來的廚房和洗衣管線', wash.length - 2, '間', W('wetroom')));
  group('fit', '各樓層裝潢', fit);

  // 水電和瓦斯：從馬路接進來、停電停水的時候用的、燒熱水的
  const out = [...T.pool, ...T.yard], count = (t) => out.filter((i) => i.t === t).length, u = utilNow(D), F = feedOf(D, ledger(D, C)), need = Math.min(F.need, FEED[F.id].max), cap = Math.ceil(need * 0.85), high = F.id === 'high', box = Math.max(high ? 1 : 0, count('hvbox')); // cap：跟台電約定幾千瓦
  const hv = (kw) => { const i = Math.max(0, Math.min(HV.length - 2, HV.findIndex((v) => v >= kw) - 1)), j = kw > HV.at(-1) ? HV.length - 2 : i, a = W(`hv${HV[j]}`), b = W(`hv${HV[j + 1]}`); return a + (b - a) * Math.max(0, (kw - HV[j]) / (HV[j + 1] - HV[j])); }; // 中間的照比例抓
  const lines = taps(D).filter((t) => t.on), spots = sum(lines, (t) => t.at.length), hose = lines.length ? routes(D, C).m.gas : 0, lit = (id) => lines.some((t) => t.id === id), b = boilerNow(D), fires = lines.find((t) => t.id === 'fire')?.at.length || 0;
  group('util', '水電和瓦斯', [
    nest('feed', `接台電的電（${FEED[F.id].n}）`, [cell('feed.in', '電表、進屋的主線和總開關', 1, '套', W('feed1')), F.id !== 'single' && cell('feed.three', '三相電的配電盤和粗電纜', 1, '套', W('feed3') * (high ? 1 : 1 + 0.0159 * Math.max(0, need - 50))), cell('feed.hv', '自己的高壓受電設備', box, '套', hv(high ? need : 200)), (high || (F.id === 'three' && F.need >= 100)) && cell('feed.fee', '台電的線路費', cap, '千瓦', W(high ? 'linehv' : 'linefee'))], { note: high || (F.id === 'three' && F.need >= 100) ? `全部打開要 ${Math.round(need).toLocaleString('en-US')} 千瓦，跟台電約定八成五就好，超過的機會很小。` : '' }),
    nest('gen', '發電機', [...GENS.map((t) => cell(`gen.${t}`, ITEMS[t].n, count(t), '台', S(t))), cell('gen.oil', ITEMS.oiltank.n, count('oiltank'), '座', S('oiltank'))], { note: '底座、排煙管、自動切換、吊車和接線都算進去了。' }),
    cell('sun', ITEMS.solar.n, count('solar'), '片', S('solar')),
    nest('tank', '水塔和蓄水池', [...TANKS.map((t) => cell(`tank.${t}`, ITEMS[t].n, count(t), '座', S(t))), u.cist > 0 && cell('tank.cist', `地下 ${u.cist} 噸的蓄水池`, 1, '座', W(`cist${u.cist}`)), cell('tank.pump', '把水抽上樓的馬達', 1, '台', W('pump_up')), u.boost && cell('tank.boost', '加壓馬達', 1, '台', W('pump_boost'))]),
    nest('pipe', '接自來水和污水', [cell('pipe.in', '自來水，從馬路接到水表', 1, '次', W('waterjoin')), cell('pipe.out', '污水，接到下水道', 1, '次', W('sewer'))]),
    lines.length > 0 && nest('gas', u.gas === 'tank' ? '桶裝瓦斯和管線' : '天然氣和管線', [u.gas === 'pipe' ? cell('gas.in', '天然氣，從馬路接到瓦斯表', 1, '次', W('gasjoin')) : !count('gasrack') && cell('gas.loose', '調整器和固定架', 1, '套', W('lpgloose')), cell('gas.m', '瓦斯管', hose, '公尺', W('gaspipe')), cell('gas.tap', '接到要用火的地方', spots, '處', W('gastap')), cell('gas.safe', '漏氣警報和自動關閉', 1, '組', W('gassafe')), lit('pool') && cell('gas.pool', '泳池鍋爐', 1, '台', W('poolgas')), cell('gas.fire', '火盆換成點瓦斯的', fires, '座', Math.max(0, W('firegas') - S('firepit')))]),
    cell('gasrack', ITEMS.gasrack.n, count('gasrack'), '座', S('gasrack')),
    cell('boiler', { heat: '熱泵熱水器', gas: '瓦斯熱水器', elec: '電熱水器' }[b], 1, '台', W({ heat: 'boiler', gas: 'gasboiler', elec: 'eh' }[b])), g.water && cell('water', '全棟淨水', 1, '套', W('water')), g.rain && cell('rain', '雨水回收', 1, '套', W('rain'))], '這裡算從馬路接進來的，還有停電停水的時候用的。屋裡的水管和電線已經算在蓋房子裡。');

  // 設備、家具、機房
  const N = acsOf(M.floors.flatMap((q) => q.cool), g.ac);
  group('gear', '全棟設備', [
    g.ac === 'fan' ? cell('ac', '電風扇', N.fan, '台', W('fan')) : g.ac === 'duct' ? cell('ac', '藏在天花板的冷氣', N.duct, '台', W('ac_duct')) : nest('ac', '壁掛冷氣', [cell('ac.s', '房間的', N.s, '台', W('ac_s')), cell('ac.l', '大空間的', N.l, '台', W('ac_l'))]),
    g.lock && cell('lock', '電子鎖', 1, '組', W('lock')), g.cam && cell('cam', '監視器', g.cam, '支', W('cam') / 8), g.robot && cell('robot', '掃地機器人', g.robot, '台', W('robot')), g.dehumid && cell('dehumid', '除濕機', g.dehumid, '台', W('dehumid')),
    g.wifi && cell('wifi', '全棟 Wi-Fi', 1, '套', W('wifi')), g.smart && cell('smart', '智慧燈光', 1, '套', W('smart')), g.erv && cell('erv', '換氣系統', 1, '套', W('erv'))], Object.keys(D.gear).length ? '' : '這幾樣一開始就先裝好了，不想要可以拿掉。');
  const list = (id, l, unit = '件') => many(l).map(([t, n]) => cell(`${id}.${t}`, ITEMS[t].n, n, unit, S(t))).sort((x, y) => y.v - x.v), each = (f, l) => nest(`it.${f}`, f === 'pool' ? '屋頂' : `${LEVEL[placeOf(D, f)]} ${titleOf(D, f)}`, list(`it.${f}`, l), { f: placeOf(D, f) });
  group('stuff', '家具、家電和車', [...FLOOR_LIST].sort((x, y) => placeOf(D, x) - placeOf(D, y)).map((f) => each(f, T[f].filter((i) => !machine(i)))).concat(each('pool', T.pool.filter((i) => !utility(i)))));

  const all = FLOOR_LIST.flatMap((f) => T[f].map((i) => ({ ...i, f }))), racks = all.filter((i) => kin(i.t) === 'rack'), real = C.rooms.filter((q) => q.racks && q.u === 'server'), split = (id, n, l, unit, p) => { const at = [...new Set(l.map((i) => i.f))]; return at.map((f) => cell(`${id}.${f}`, at.length > 1 ? `${LEVEL[placeOf(D, f)]} ${n}` : n, l.filter((i) => i.f === f).length, unit, p, { f: placeOf(D, f) })); }, kit = (t, unit) => split(`ai.${t}`, ITEMS[t].n, all.filter((i) => i.t === t), unit, S(t)), puff = FLOOR_LIST.map((f) => { const l = all.filter((i) => i.t === 'gas' && i.f === f), n = Math.max(1, real.filter((q) => q.floor === f).length); return [l.slice(0, n), l.slice(n)]; }); // puff：滅火鋼瓶。一間機房裝一整套，再多的只加瓶子
  group('ai', racks.length || real.length ? '機房' : '機房設備', [...RACKS.flatMap((t) => kit(t, '櫃')), ...kit('crac', '台'), ...kit('cdu', '台'), ...kit('ups', '台'), ...kit('battery', '台'), ...split('ai.gas', '氣體滅火，整套裝好', puff.flatMap((p) => p[0]), '套', S('gas')), ...split('ai.gasmore', '多加的滅火鋼瓶', puff.flatMap((p) => p[1]), '支', W('gasmore')), ...kit('panel', '組'), ...split('ai.split', '小機房的壁掛冷氣', real.filter((q) => q.mini > 0.05).map((q) => ({ f: q.floor })), '台', W('ac_s')),
    ...split('ai.room', '機房改裝：高架地板、線槽、隔音門', real.map((q) => ({ f: q.floor })), '間', W('room')), ...split('ai.wire', '每多一櫃的地板和線路', FLOOR_LIST.flatMap((f) => racks.filter((i) => i.f === f).slice(real.filter((q) => q.floor === f).length)), '櫃', W('perrack'))]);

  // 院子：地面一塊一塊算，圍牆一面一面算，矮一點的牆便宜一點
  const Y = yardSize(D, C.fr), car = hasCar(C.fr), plant = (i) => ITEMS[i.t].g === ITEMS.cherry.g, mine = T.yard.filter((i) => !utility(i)), door = D.gate, y = { f: 6 };
  group('yard', '院子', [
    nest('yard.ground', '地面', Object.keys(ZONES).map((z) => cell(`yard.ground.${z}`, `${ZONES[z]}鋪${SOIL[Y.G[z]].n}`, Y.area[z], '坪', W(`g_${Y.G[z]}`))), y),
    nest('yard.wall', '圍牆', Object.keys(SIDES).filter((s) => Y.long[s] > 0).map((s) => cell(`yard.wall.${s}`, `${SIDES[s]}的${FENCE[Y.W[s]].n}`, Y.long[s], '公尺', W(`w_${Y.W[s]}`) * (0.35 + (0.65 * Y.W.h) / 1.8))), y),
    door !== 'none' && nest('yard.gate', '大門', [door === 'torii' ? cell('yard.gate.main', GATES.torii.n, 1, '座', W('gate_torii')) : door === 'wood' ? cell('yard.gate.main', GATES.wood.n, 1, '座', W('gate_wood') * (car ? 1 : 0.6)) : car && cell('yard.gate.main', GATES[door].n, 1, '座', W(`gate_${door}`)), door !== 'torii' && door !== 'wood' && cell('yard.gate.side', '走路進出的小門', 1, '扇', W('gate_side')), door !== 'torii' && cell('yard.gate.bell', '有畫面的門鈴，每層一台', 1, '套', W('intercom'))], y),
    nest('yard.plant', '花和樹', list('yard.plant', mine.filter(plant)), y), nest('yard.item', '擺在院子的東西', list('yard.item', mine.filter((i) => !plant(i))), y)]);

  const total = sum(groups, (x) => x.v), by = LEVEL.map((n, f) => ({ f, n, title: f === 6 ? '' : titleOf(D, f === 5 ? 'pool' : f ? D.order[f - 1] : 'garage', f === 5), v: sum(groups, (x) => sum(x.lines, (l) => (l.f === f ? l.v : 0))), bare: f < 5 && M.floors.find((q) => placeOf(D, q.f) === f).bare })), floors = [...by, { f: null, n: '整棟共用', title: '', v: total - sum(by, (x) => x.v) }];
  return { tier, groups, total, floors, none: !land, M, off: sum(groups, (x) => x.full - x.v) };
}
// 同一棟搬到別的地方要多少，由低到高。土地先不算的時候，總價都一樣，就照土地排
export const elsewhere = (D, C, e, k = AT[e.tier]) => { const rest = e.total - (e.groups.find((x) => x.id === 'land')?.v || 0); return Object.keys(PLACES).map((id) => { const land = LAND[id][k] * C.lot.use; return { id, n: PLACES[id].n, land, v: rest + (D.skip?.land ? 0 : land) }; }).sort((a, b) => a.v - b.v || a.land - b.land); };
