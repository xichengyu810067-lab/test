// 每個月要付多少：電費挑最省的一種算法，水、瓦斯、網路照現在的價目表，保養照行情抓。單位是元。純計算。
import { TARIFF, STEPS, DAYTYPE, SELL, WATER, GASFEE, NET, DIESEL, CARE } from './tariff.js';
import { ITEMS } from './catalog.js';
import { FLOOR_LIST } from './replan.js';
import { ledger, feedOf, blackout, gasUse, DAYS } from './use.js';
import { utilNow, taps, lit } from './util.js';
import { yardSize } from './yard.js';

const sum = (l, f = (x) => x) => l.reduce((n, x, i) => n + f(x, i), 0), H = Array.from({ length: 24 }, (_, h) => h), TREE = new Set('shade cherry maple bigtree palm frangi fruit pine bamboo hedge bush topiary'.split(' ')), up = (table, v) => (table.find(([to]) => v <= to) || table.at(-1))[1];
// 時間電價：平日、週六、週日照一年裡的天數混在一起，每個小時平均一度多少
const mix = (plan, s, kind) => { const days = DAYTYPE[kind][s === 's' ? 0 : 1], all = sum(days); return H.map((h) => sum(plan[s], (d, i) => d.find(([to]) => h < to)[1] * days[i]) / all); };
export const stepped = (kwh, s) => { let from = 0, out = 0; for (const [to, a, b] of STEPS) { const q = Math.min(kwh, to ?? Infinity) - from; if (q <= 0) break; out += q * (s === 's' ? a : b); from = to; } return out; }; // 一般家庭的電費：用得越多，後面的越貴
// 電費。每一種能申請的算法都算一次，挑最便宜的。太陽能的電可以先自己用，也可以全部賣掉，哪個划算用哪個
export function powerBill(D, C, L = ledger(D, C)) {
  const F = feedOf(D, L), high = F.id === 'high', kind = high ? 'high' : 'low', cap = Math.max(1, Math.ceil(F.need * 0.85)), load = [0, 1, 2].map((s) => H.map((h) => sum(Object.values(L.day[s]), (a) => a[h]))), sell = SELL.find(([to]) => to == null || C.sun < to)[1], months = high ? [[0, 4, 's'], [1, 1, 's'], [1, 4, 'o'], [2, 3, 'o']] : [[0, 4, 's'], [1, 5, 'o'], [2, 3, 'o']]; // cap：跟台電約定幾千瓦，抓最高的八成五。months：[哪一季的用電, 幾個月, 夏月還是其他]
  const ask = (id, own) => { const p = TARIFF[id], year = sum(months, ([i, n, s]) => { const use = load[i].map((v, h) => (own ? Math.max(0, v - L.shine[i][h]) : v)), sold = sum(L.shine[i], (v, h) => (own ? Math.max(0, v - load[i][h]) : v)) * DAYS, kwh = sum(use) * DAYS, r = p && mix(p, s, kind); return n * ((p ? sum(use, (v, h) => v * r[h]) * DAYS + Math.max(0, kwh - 2000) * (p.over || 0) + (Array.isArray(p.fee) ? p.fee[F.id === 'single' ? 0 : 1] : p.fee) + (p.kw ? p.kw[s === 's' ? 0 : 1] * cap : 0) : stepped(kwh, s)) - sold * sell); }); return { id, own, n: p?.n || '一般家用', cap: p?.kw ? cap : 0, yuan: year / 12 }; };
  const ids = high ? ['high2', 'high3'] : F.id === 'three' && F.need >= 100 ? ['low2', 'low3'] : ['home', 'simple2', 'simple3', 'standard2', 'standard3'];
  return { ...ids.flatMap((id) => (C.sun ? [ask(id, true), ask(id, false)] : [ask(id, false)])).sort((a, b) => a.yuan - b.yuan)[0], pick: !F.auto && F.id !== F.best }; // pick：接法是自己挑的，不是最剛好的那一種
}
export function waterBill(m3) { const [, p, less] = WATER.steps.find(([to]) => to == null || m3 <= to), use = Math.max(0, m3 * p - less); return use + WATER.base[m3 > 150 ? 1 : 0] + (use / 1.05) * WATER.add + m3 * WATER.clean; }
export function gasBill(D, C) { // 天然氣看地點是哪一家的，桶裝看燒掉幾桶
  const u = utilNow(D).gas, m3 = u === 'none' || !taps(D).some((t) => t.on) ? 0 : gasUse(D, C); if (!m3) return null; if (u === 'tank') { const n = m3 / GASFEE.tank[1]; return { n: `${n < 10 ? Math.round(n * 10) / 10 : Math.round(n)} 桶`, yuan: n * GASFEE.tank[0] }; }
  const who = GASFEE.who[D.area]; return { n: `${m3} 度${who ? `，${who}` : ''}`, yuan: m3 * GASFEE.yuan[who || '欣中'] + GASFEE.base[lit(D, 'pool') ? 1 : 0] };
}
// 每個月的帳單：[代號, 名字, 說明, 幾元]
export function monthly(D, C) {
  const L = ledger(D, C), P = powerBill(D, C, L), W = L.water, G = gasBill(D, C), out = [...D.items.yard, ...D.items.pool], gens = out.filter((i) => ITEMS[i.t].gen), high = feedOf(D, L).id === 'high', size = yardSize(D), grass = sum(Object.entries(size.G), ([k, v]) => (v === 'grass' ? size.area[k] : 0)), plants = out.filter((i) => CARE.plant[i.t]), robot = out.some((i) => i.t === 'robotmower'), mow = grass > 1 ? CARE.mow * (1 + Math.max(0, grass - 30) / 60) * (robot ? 0.3 : 1) : 0, trim = sum(plants, (i) => CARE.plant[i.t]) / 12 + mow, n0 = (v) => Math.round(v).toLocaleString('en-US');
  const rows = [P.yuan < 0 ? ['power', '賣電給台電', '太陽能賣的錢，扣掉自己的電費', P.yuan] : ['power', '電費', `${n0(L.avg)} 度`, P.yuan], ['water', '水費', `${n0(W.month)} 度水`, waterBill(W.month)], G && ['gas', utilNow(D).gas === 'tank' ? '桶裝瓦斯' : '瓦斯費', G.n, G.yuan], ['net', '網路', C.racks ? '光纖，機房用固定 IP 的' : '光纖，家裡用的', C.racks ? NET.server : NET.home],
    gens.length && ['gen', '發電機保養', `${gens.length} 台，攤到每個月`, sum(gens, (i) => CARE.gen * Math.sqrt(ITEMS[i.t].gen / 40)) / 12], high && ['hv', '高壓電設備檢查', '找電機技術人員來看', up(CARE.hv, feedOf(D, L).need)], trim > 50 && ['trim', '照顧花草', [grass > 1 && (robot ? '修機器人割不到的邊邊' : '割草'), plants.some((i) => TREE.has(i.t)) && '修樹', plants.some((i) => !TREE.has(i.t)) && '換花、種菜', plants.length > 0 && '施肥'].filter(Boolean).join('、'), trim]].filter(Boolean);
  return { rows, plan: P, total: sum(rows, (r) => r[3]), kwh: L.avg, sip: blackout(D, C, L).sip * DIESEL, racks: FLOOR_LIST.some((f) => D.items[f].some((i) => ITEMS[i.t].kw)) }; // sip：停電的時候，發電機一小時喝掉幾元的柴油
}
