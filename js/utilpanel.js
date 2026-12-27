// 水電那一站：用多少電、誰最會吃電、台電怎麼接、發電機幾瓦、水塔幾噸、瓦斯接到哪裡。這裡不談錢。
import { ITEMS, GENS, TANKS, zh, gapTo } from './catalog.js';
import { gearNow, cleanGear } from './gear.js';
import { ledger, feedOf, blackout, gasUse, boilGas, genFor, KINDS, SEASONS } from './use.js';
import { gasBill } from './bill.js';
import { GAS, FEED, CIST, BACK, HABIT, utilNow, habitNow, boilerNow, taps, routes, cleanUtil } from './util.js';
import { addAt } from './design.js';
import { yardFrame, jams } from './yard.js';
import { tabNow, tabBar, onward } from './stations.js';
import { stat, fact, range, val } from './numbers.js';
import { n0, n1, tie, head, sec, seg, few, row, btn, stepper, counts } from './ui.js';

export const kw = (v) => (v < 0.95 ? `${n0(v * 1000)} 瓦` : `${v >= 100 ? n0(v) : n1(v)} 千瓦`);
const lasts = (m) => (m >= 90 ? `${n1(m / 60)} 小時` : `${n0(m)} 分鐘`), days = (h) => (h >= 48 ? `${n1(h / 24)} 天` : `${n1(h)} 小時`); // 電池撐幾分鐘、油撐幾小時
const sum = (l, f = (x) => x) => l.reduce((n, x) => n + f(x), 0), OUTS = ['pool', 'yard'], count = (D, t) => sum(OUTS, (f) => D.items[f].filter((i) => i.t === t).length), has = (D, t) => count(D, t) > 0;
const clock = (h) => (h < 5 ? `凌晨 ${h || 12} 點` : h < 12 ? `早上 ${h} 點` : h < 13 ? `中午 ${h} 點` : h < 18 ? `下午 ${h - 12} 點` : `晚上 ${h - 12} 點`);
export const flip = (id, act, v, on, name, note, no) => `<li><span><b>${name}</b><small>${note}</small></span><button id="${id}" class="flip" role="switch" aria-checked="${!!on}" aria-label="${name}" data-do="${act}" data-v="${v}"${no ? ' disabled' : ''}><i></i></button></li>`;

// ---------- 用電 ----------
const grid = (max) => { const p = 10 ** Math.floor(Math.log10(max / 4)), s = [1, 2, 2.5, 5, 10].map((k) => k * p).find((v) => v >= max / 4); return { s, top: Math.ceil(max / s - 1e-9) * s }; }; // 四格左右、好唸的刻度
export function day24(D, C, ui) { // 一天 24 小時，各種東西平均用幾千瓦
  const L = ledger(D, C), s = +ui.season || 0, keys = Object.keys(KINDS).filter((k) => !(ui.quiet && k === 'rack') && L.day[s][k].some((v) => v > 0.0005)), all = Array.from({ length: 24 }, (_, h) => sum(keys, (k) => L.day[s][k][h])), max = Math.max(0.1, ...all), { s: step, top } = grid(max), at = all.indexOf(Math.max(...all)); return { L, s, keys, all, step, top, at, of: (k, h) => L.day[s][k][h] };
}
export function chart24(D, C, ui) {
  const Q = day24(D, C, ui), { keys, all, step, top, at } = Q, ticks = []; for (let v = 0; v <= top + 1e-9; v += step) ticks.push(v);
  const main = keys.map((k) => [k, sum(all.map((_, h) => Q.of(k, h))) / sum(all)]).sort((a, b) => b[1] - a[1])[0];
  return `<p class="soft">最忙的是<b>${clock(at)}</b>，平均 ${kw(all[at])}。${main?.[0] === 'rack' && main[1] > 0.7 ? `機房就佔了 ${n0(main[1] * 100)}%，按「不看機房」才看得清楚別的。` : ''}</p>
    ${keys.length > 1 ? `<ul class="legend">${keys.map((k) => `<li><i class="k-${k}"></i>${KINDS[k]}</li>`).join('')}</ul>` : ''}
    <div class="day24" id="day24" role="slider" tabindex="0" aria-label="一天裡每個小時的用電，用左右鍵一個一個看" aria-valuemin="0" aria-valuemax="23" aria-valuenow="${at}" aria-valuetext="${clock(at)}，${kw(all[at])}">
      <div class="ticks" aria-hidden="true">${ticks.map((v, i) => `<span style="--y:${((v / top) * 100).toFixed(2)}%"><u>${v ? (step < 1 ? v.toFixed(step < 0.1 ? 2 : 1) : n1(v)) : 0}</u>${i === ticks.length - 1 ? '<em>千瓦</em>' : ''}</span>`).join('')}</div>
      <div class="cols" aria-hidden="true">${all.map((_, h) => `<i>${keys.map((k) => [k, (Q.of(k, h) / top) * 100]).filter(([, v]) => v > 0.3).map(([k, v]) => `<b class="k-${k}" style="height:${v.toFixed(2)}%"></b>`).join('')}</i>`).join('')}</div>
      <div class="hours" aria-hidden="true">${[0, 6, 12, 18, 24].map((h) => `<span style="--x:${(h / 24) * 100}%">${h} 點</span>`).join('')}</div><div class="tip24" id="tip24" hidden></div>
    </div>`;
}
const table24 = (D, C, ui) => { const Q = day24(D, C, ui), f = (v) => (v >= 100 ? n0(v) : v.toFixed(v < 1 ? 2 : 1)); return `<div class="wide" tabindex="0" role="group" aria-label="每個小時的用電表格"><table><caption class="said">${SEASONS[Q.s]}每個小時平均用幾千瓦</caption><thead><tr><th>幾點</th><th>一共</th>${Q.keys.map((k) => `<th>${KINDS[k]}</th>`).join('')}</tr></thead><tbody>${Q.all.map((v, h) => `<tr><th>${h}</th><td>${f(v)}</td>${Q.keys.map((k) => `<td>${f(Q.of(k, h))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; };
const spell = (h) => (h >= 0.95 ? `${n1(h)} 小時` : h * 60 >= 1 ? `${n0(h * 60)} 分鐘` : '不到 1 分鐘');
const used = (r) => `${r.h >= 23.5 && !r.hot ? `整天開著，平均 ${kw(r.w)}` : `開著 ${kw(r.w)}，${r.hot ? '夏天' : ''}一天 ${spell(r.h)}`}${r.max > r.w * 1.15 ? `，最多 ${kw(r.max)}` : ''}${r.idle >= 0.95 ? '，幾乎都是待機吃掉的' : r.idle > 0.3 ? `，待機吃掉 ${n0(r.idle * 10)} 成` : ''}`; // 幾瓦、一天幾小時，乘起來就是那個度數
export function eaters(D, C, ui) { // 誰最會吃電
  const { rows } = ledger(D, C), list = ui.every ? rows : rows.slice(0, 8), rest = rows.slice(list.length), top = rows[0]?.avg || 1;
  return `<ol class="watts">${list.map((r) => `<li><b>${r.n}${r.q > 1 && r.id !== 'light' ? ` × ${n0(r.q)}` : ''}</b><output>${r.avg < 0.5 ? '不到 1' : n0(r.avg)} 度</output><i class="k-${r.g}" style="--w:${Math.max(0.6, (r.avg / top) * 100).toFixed(2)}%"></i><small>${used(r)}</small></li>`).join('')}</ol>${rest.length ? `<p class="soft">還有 ${rest.length} 樣小東西，加起來 ${n0(sum(rest, (r) => r.avg))} 度。</p>` : ''}${rows.length > 8 ? row(btn('every-watt', 'utilShow', 'every', ui.every ? '只看前八名' : '全部列出來', false, ` aria-expanded="${!!ui.every}"`)) : ''}`;
}
function useTab(D, C, ui) {
  const L = ledger(D, C), h = habitNow(D), n = (l) => sum(['garage', ...D.order, 'pool', 'yard'], (f) => D.items[f].filter((i) => l.includes(i.t)).length), sun = L.sunAvg, cut = sun / L.avg;
  return `${sec('一個月用多少電', `<div class="sum">${stat('一年平均，一個月', 'kwh', D, C, ui)}${stat('大約是幾戶人家的量', 'homes', D, C, ui)}${stat('全部打開，最多同時用', 'peak', D, C, ui)}</div><p class="soft" data-out="seasons">${val('seasons', D, C, ui)}</p><p class="soft">不會每一樣都同時開到底，所以「最多」比下面一項一項加起來少。</p>${sun ? `<p class="soft">太陽能板一個月會發 ${n0(sun)} 度${cut >= 1.05 ? '，比這棟用掉的還多' : cut >= 0.95 ? '，跟這棟用掉的差不多' : cut > 0.095 ? `，大約是用電的 ${n0(cut * 10)} 成` : ''}。</p>` : ''}`)}
    ${sec('一天裡什麼時候最忙', `${seg('se', 'season', SEASONS.map((v, i) => [i, v]), +ui.season || 0, '哪個季節')}${C.kw ? seg('qr', 'utilShow', [['noisy', '全部一起看'], ['quiet', '不看機房']], ui.quiet ? 'quiet' : 'noisy', '要不要算機房') : ''}<div id="live24">${chart24(D, C, ui)}</div>${row(btn('tb24', 'utilShow', 'table', ui.table ? '收起表格' : '看成表格', false, ` aria-expanded="${!!ui.table}"`))}${ui.table ? table24(D, C, ui) : ''}`)}
    ${sec('誰最會吃電', `<div id="live-eat">${eaters(D, C, ui)}</div>`, '一年平均，一個月幾度。想少一點，從最上面那幾樣開始。')}
    ${sec('你們怎麼過日子', `${range('hb-people', '家裡住幾個人', 'habit.people', h.people, HABIT.people, 'people', D, C, ui)}${L.rows.some((r) => r.g === 'ac') ? range('hb-cool', `夏天一天吹幾小時${gearNow(D).ac === 'fan' ? '電風扇' : '冷氣'}`, 'habit.cool', h.cool, HABIT.cool, 'cool', D, C, ui) : ''}${C.kw ? range('hb-busy', '機櫃平均多忙', 'habit.busy', h.busy, HABIT.busy, 'busy', D, C, ui, '全速訓練模型就拉到底，只是放著就拉低。') : ''}${n(['car']) ? range('hb-km', '每台車一個月開多遠', 'habit.km', h.km, HABIT.km, 'km', D, C, ui) : ''}${n(['tub', 'outtub']) ? range('hb-soak', '一週泡幾次澡', 'habit.soak', h.soak, HABIT.soak, 'soak', D, C, ui) : ''}`, '拉一拉，上面的數字和圖會馬上跟著變。')}`;
}

// ---------- 供電和發電 ----------
const DRIVE = { gen5: '冰箱、電燈和 Wi-Fi', gen10: '再加兩三台冷氣', gen20: '一般透天厝全部照常', genset: '五層樓加電梯', gen50: '再加泳池和電動車', gen100: '一間小機房', gen200: '一整層機房', gen500: '小型醫院的等級' };
export const spotNow = (ui, k) => ui.put?.[k] || { gen: 'yard', tank: 'pool', sun: 'pool' }[k], groupOf = (t) => (ITEMS[t].ton ? 'tank' : ITEMS[t].pv ? 'sun' : 'gen');
const where = (ui, k, n) => seg(`at-${k}`, 'putAt', [[`${k}.pool`, '放屋頂'], [`${k}.yard`, '放院子']], `${k}.${spotNow(ui, k)}`, `新的${n}放哪裡`);
const split = (D, l) => { const [a, b] = OUTS.map((f) => D.items[f].filter((i) => l.includes(i.t)).length); return a && b ? `屋頂 ${a} 台、院子 ${b} 台。` : ''; };
const names = (l) => { const kinds = [...new Set(l)], q = (t) => { const n = l.filter((x) => x === t).length; return n > 1 ? `${n} 台` : '一台'; }; return kinds.length > 1 ? `${kinds.map((t) => `${q(t)} ${ITEMS[t].gen} 千瓦`).join('和')}的發電機` : kinds.map((t) => `${q(t)}${gapTo(ITEMS[t].n)}`).join(''); };
export function outage(D, C, B) { // 停電會怎樣，用一句話說
  const what = { all: '整棟', rack: '機房', home: '家裡' }[B.k], batt = B.min >= 1 && B.batt ? `UPS 和電池先撐 ${lasts(B.min)}` : '';
  if (!B.kw) return `${batt ? `${batt}，之後就靠手電筒。` : '一停電就全黑，先準備手電筒。'}`; if (B.short > 0.5) return `${what}全開要 ${kw(B.need)}，發電機只有 ${kw(B.kw)}，還差 ${kw(B.short)}。`; return `${!C.kw || B.k === 'all' ? '停電也照常' : B.k === 'rack' ? '停電的時候機房照常，家裡先點蠟燭' : '停電的時候家裡照常，機房先睡'}，油加滿可以撐 ${days(B.hours)}。${!batt ? '' : B.min >= 60 ? `發電機睡過頭也沒關係，${batt.replace('先撐', '可以先撐')}。` : `發電機醒來以前，${batt}。`}`;
}
function powerTab(D, C, ui) {
  const L = ledger(D, C), F = feedOf(D, L), B = blackout(D, C, L), u = utilNow(D), want = B.short > 0.5 ? genFor(B.short) : [], hv = has(D, 'hvbox');
  return `${sec('台電怎麼接', `${few('fd', 'feed', [['auto', '自動挑剛好的', FEED[F.best].n], ...Object.entries(FEED).map(([k, f]) => [k, f.n, `撐得住 ${n0(f.max)} 千瓦`])], u.feed, '台電怎麼接', 'two')}<div class="sum">${fact('全部打開，最多同時用', kw(F.need))}${fact('這樣接，撐得住', kw(FEED[F.id].max))}</div>${F.ok ? `<p class="soft">${FEED[F.id].say}${F.spot ? '用這麼多電，台電會在附近放一座變壓器給你，有時候會跟你借一小塊地。' : ''}</p>` : `<p class="flag">全部一起開會跳電。${F.id === F.best ? '這已經是最大的了，台電也嚇到，少放幾櫃吧。' : ''}</p>${F.id === F.best ? '' : row(btn('feed-fix', 'feed', 'auto', '幫我挑剛好的', true))}`}${F.box && !hv ? `<p class="soft">高壓電要先經過自己的受電箱，才能變成家裡能用的電。</p>${row(btn('hv-on', 'utilMore', 'hvbox', '在院子放一座受電箱', true))}` : hv && !F.box ? `<p class="soft">院子裡有一座高壓受電箱，現在這樣接用不到它。</p>${row(btn('hv-off', 'utilLess', 'hvbox', '收掉受電箱'))}` : ''}`)}
    ${sec('停電的時候', `${C.kw ? seg('bk', 'back', Object.entries(BACK), B.k, '停電要顧哪裡') : ''}<div class="sum four quad">${fact('要撐住', kw(B.need))}${B.kw ? fact('發電機一共', kw(B.kw)) : fact('發電機', '還沒有')}${B.hours ? fact('油可以撐', days(B.hours)) : fact('發電機的油', '還沒有')}${B.batt && B.min < 5e4 ? fact('電池先撐', lasts(B.min)) : fact('電池', '還沒有')}</div><p class="${B.kw && B.short > 0.5 ? 'flag' : 'soft'}">${outage(D, C, B)}</p>${want.length ? row(btn('gen-fill', 'genFill', '', `加${gapTo(names(want))}`, true)) : ''}`)}
    ${sec('發電機要幾瓦', `${where(ui, 'gen', '發電機')}${counts(GENS.map((t) => stepper(`k-${t}`, ['utilLess', 'utilMore'], t, count(D, t), ITEMS[t].n, { note: DRIVE[t], unit: '台' })))}${B.kw ? `<p class="${B.short > 0.5 ? 'flag' : 'soft'}">${split(D, GENS)}要撐住 ${kw(B.need)}，現在一共 ${kw(B.kw)}，${B.short > 0.5 ? `還差 ${kw(B.short)}。` : '夠了。'}</p>` : ''}`, '可以混著加，也可以在圖上搬位置。千瓦越大，機器越大台。')}
    ${sec('油要備多少', `${counts([stepper('k-oiltank', ['utilLess', 'utilMore'], 'oiltank', count(D, 'oiltank'), '儲油槽', { note: '一座多裝 1,000 公升柴油', unit: '座' })])}<p class="soft">${B.kw ? `現在一共 ${n0(B.oil)} 公升，一起轉的時候一小時喝掉 ${n1(B.sip)} 公升。` : '先加一台發電機，油才用得到。'}</p>`)}
    ${sec('太陽能板', `${where(ui, 'sun', '太陽能板')}${counts([stepper('k-solar', ['utilLess', 'utilMore'], 'solar', count(D, 'solar'), '太陽能板', { note: `一片一個月大約發 ${n0(ITEMS.solar.pv * 100)} 度電`, unit: '片' })])}`, '放屋頂的話，前幾片會裝在樓梯間的屋頂上，不會佔到露台。')}`;
}

// ---------- 水 ----------
const HOTTER = { gas: ['瓦斯', '一開就熱，一家人輪流洗也不會斷。'], heat: ['熱泵', '像反過來吹的冷氣，一度電搬三度的熱，放在後院。'], elec: ['電熱', '一大桶先燒好放著，洗太久的人會害下一個洗冷水。'] };
export function force(D, C, W) { // 最高那一間浴室的水強不強
  if (W.boost) return '加壓馬達會推一把，每一層的水都很有力。'; if (!W.roof) return '屋頂沒有水塔，水靠馬達一路推上去，停電就沒水。'; if (W.wash < 0) return ''; return `水塔比 ${W.wash + 1}F 的蓮蓬頭高 ${n1(W.head)} 公尺，${W.head < 4 ? '沖起來軟軟的，加壓會舒服很多。' : W.head < 7 ? '水壓還可以，想更強就加壓。' : '不用加壓也很好沖。'}`;
}
function waterTab(D, C, ui) {
  const W = ledger(D, C).water, u = utilNow(D), g = gearNow(D), b = boilerNow(D);
  return `${sec('一天用多少水', `<div class="sum">${fact('一天大約', `${n0(W.use)} 公升`)}${fact('停水可以撐', W.days >= 0.95 ? `${n1(W.days)} 天` : W.have ? `${n0(W.days * 24)} 小時` : '馬上沒水')}${fact('一個月', `${n0(W.month)} 度水`)}</div><p class="soft">${[`${W.people} 個人洗澡、沖馬桶、煮飯 ${n0(W.man)} 公升`, W.soak > 1 && `泡澡 ${n0(W.soak)} 公升`, W.pool > 1 && `補泳池和水景 ${n0(W.pool)} 公升`, W.green > 1 && `澆花 ${n0(W.green)} 公升`].filter(Boolean).join('，')}。${W.free > 1 ? `其中 ${n0(W.free)} 公升是接來的雨水。` : ''}${W.have ? `停水的時候大家會省著用，一天算 ${n0(W.save)} 公升。` : ''}</p>`)}
    ${sec('水塔要幾噸', `${where(ui, 'tank', '水塔')}${counts(TANKS.map((t) => stepper(`k-${t}`, ['utilLess', 'utilMore'], t, count(D, t), ITEMS[t].n, { note: `裝得下 ${n0(ITEMS[t].hold)} 公升，夠 ${Math.floor(ITEMS[t].hold / 250)} 個人用一天`, unit: '座' })))}<p class="soft">${split(D, TANKS).replaceAll('台', '座')}${force(D, C, W)}</p>`, '放越高，樓下的水就越有力。幾噸是店家的叫法，真的裝得下的會少一點。')}
    ${sec('地下蓄水池', few('cs', 'cist', CIST.map((v) => [v, v ? `${v} 噸` : '不挖']), u.cist, '地下蓄水池幾噸'), '挖在一樓地板下面，平常看不到，停水的時候最想念它。')}
    ${sec('水要多好用', `<ul class="gear">${flip('boost', 'utilFlip', 'boost', u.boost, '加壓馬達', '頂樓的蓮蓬頭也像飯店。')}${flip('gear-water', 'gear', `water:${g.water ? 0 : 1}`, g.water, '全棟淨水', '連洗澡水都過濾過。')}${flip('gear-rain', 'gear', `rain:${g.rain ? 0 : 1}`, g.rain, '雨水回收', '下雨就存起來，拿去澆花和沖馬桶。')}</ul>`)}
    ${sec('洗澡水誰來燒', `${few('bo', 'boiler', Object.entries(HOTTER).map(([k, [n]]) => [k, n]), b, '熱水器')}<p class="soft">${HOTTER[b][1]}</p>`)}`;
}

// ---------- 瓦斯 ----------
const NONE = { stove: '現在沒有廚房。', dry: '現在沒有洗衣機。', bbq: '屋頂和院子都還沒有戶外廚房。', fire: '還沒有放火盆。', pool: '現在沒有泳池。' };
function gasTab(D, C, ui) {
  const u = utilNow(D), T = taps(D), on = T.filter((t) => t.on), m = routes(D, C).m.gas, spots = sum(on, (t) => t.at.length), use = gasUse(D, C), rack = has(D, 'gasrack');
  return `${sec('瓦斯從哪裡來', `${few('gs', 'gasFrom', Object.entries(GAS).map(([k, q]) => [k, q.n]), u.gas, '瓦斯從哪裡來')}<p class="soft">${GAS[u.gas].say}${u.gas === 'none' && gearNow(D).boiler === 'gas' ? '熱水器先換成熱泵了。' : ''}</p>${u.gas === 'tank' ? row(rack ? btn('rack-off', 'utilLess', 'gasrack', '收掉瓦斯櫃') : btn('rack-on', 'utilMore', 'gasrack', '在院子放一座瓦斯櫃')) : rack ? `<p class="soft">有一座桶裝瓦斯櫃放在外面，現在用不到它。</p>${row(btn('rack-off', 'utilLess', 'gasrack', '收掉瓦斯櫃'))}` : ''}`)}
    ${u.gas === 'none' ? sec('都用電', '<p>家裡沒有火，煮飯、洗澡和烘衣服都插電。</p>') : `${sec('管子接到哪裡', `<ul class="gear">${T.map((t) => flip(`tap-${t.id}`, 'tap', t.id, t.on, `${t.n}${t.at.length > 1 ? ` × ${t.at.length}` : ''}`, t.at.length ? t.say : NONE[t.id], !t.at.length)).join('')}</ul>`, '爐台、熱水器和乾衣機關掉，就改用電。')}
    ${sec('一個月用多少瓦斯', `<div class="sum">${fact('一個月大約', use >= 1 ? gasBill(D, C).n.split('，')[0] : '沒在用')}${fact('接到幾個地方', `${spots} 個`)}${fact('管子一共', on.length ? `${n0(m)} 公尺` : '0 公尺')}</div>${T.find((t) => t.id === 'pool').on && boilGas(ledger(D, C)) < 1 ? '<p class="soft">泳池的熱現在還夠，鍋爐先休息。</p>' : ''}`)}`}`;
}
const LEAD = { use: '每一樣東西幾瓦、一天開幾小時，一項一項加起來。', power: '電從哪裡進來、停電的時候靠誰。', water: '水塔幾噸、停水撐幾天、洗澡水誰來燒。', gas: '接天然氣、用桶裝，或乾脆都用電。' };
export function utilPanel(D, C, ui) {
  const tab = tabNow(D, ui); return `${head(ui, '水電', LEAD[tab])}${tabBar(D, ui)}${{ use: useTab, power: powerTab, water: waterTab, gas: gasTab }[tab](D, C, ui)}${onward(D, ui)}`;
}

// ---------- 按鈕和圖表 ----------
export function utiler(app) { // app：{ D(), C(), ui, change, toast, draw }
  const { ui, change, toast, draw } = app, save = (part) => change((D) => { D.util = cleanUtil({ ...utilNow(D), ...part }); }), name = (f) => ({ pool: '屋頂', yard: '院子' }[f]);
  const jammed = (D) => { const fr = yardFrame(D); return D.items.yard.filter((i) => jams(fr, i)).length; }; // 幾件東西擋在車道中間
  const more = (t, to) => { const k = groupOf(t), own = ['hvbox', 'gasrack'].includes(t), f = to || (own ? 'yard' : spotNow(ui, k)), was = jammed(app.D()), other = f === 'pool' ? 'yard' : 'pool'; ui.sel = null; if (!change((D) => { addAt(D, f, t); })) toast(`${name(f)}放不下${gapTo(ITEMS[t].n)}了。`, ITEMS[t].at.includes(other === 'pool' ? 'r' : 'y') ? { act: ['putAt', `改放${name(other)}`, `${own ? 'own' : k}.${other}.${t}`] } : {}); else { speak(); if (jammed(app.D()) > was) toast('只剩車道放得下，車子會開不出去喔。', { back: '復原' }); } };
  const speak = () => { const e = document.getElementById('said'), a = [app.D(), app.C(), ui]; if (e) e.textContent = tie(`${val('head', ...a)}，${val('headnote', ...a)}`); }; // 加一台、減一台以後，唸出現在夠不夠
  const show = (h) => { // 把某一個小時的細目秀出來；h 是 null 就收掉
    const box = document.getElementById('day24'), tip = document.getElementById('tip24'); if (!box || !tip) return; const cols = box.querySelectorAll('.cols>i'); cols.forEach((c, i) => c.classList.toggle('on', i === h)); tip.hidden = h == null; if (h == null) return; const Q = day24(app.D(), app.C(), ui), keys = [...Q.keys].reverse().filter((k) => Q.of(k, h) > 0.0005);
    box.setAttribute('aria-valuenow', h); box.setAttribute('aria-valuetext', tie(`${clock(h)}，一共 ${kw(Q.all[h])}。${keys.map((k) => `${KINDS[k]} ${kw(Q.of(k, h))}`).join('，')}`)); tip.innerHTML = tie(`<p>${clock(h)}到 ${(h + 1) % 12 || 12} 點</p><p><b>${kw(Q.all[h])}</b>${Q.keys.length > 1 ? '一共' : ''}</p>${Q.keys.length > 1 ? keys.map((k) => `<p><i class="k-${k}"></i><b>${kw(Q.of(k, h))}</b>${KINDS[k]}</p>`).join('') : ''}`); tip.classList.toggle('left', h > 11); tip.style.setProperty('--x', ((h + (h > 11 ? 0 : 1)) / 24).toFixed(4));
    tip.style.marginLeft = ''; const r = tip.getBoundingClientRect(), s = panel.getBoundingClientRect(), over = Math.max(0, s.left + 8 - r.left) || Math.min(0, s.right - 8 - r.right); if (over) tip.style.marginLeft = `${over.toFixed(1)}px`; // 螢幕太窄，卡片會超出去，推回來
  };
  const panel = document.getElementById('panel'), hourAt = (e) => { const c = e.target.closest?.('#day24')?.querySelector('.cols'); if (!c) return null; const r = c.getBoundingClientRect(), k = Math.floor(((e.clientX - r.left) / r.width) * 24); return k >= 0 && k < 24 ? k : null; };
  for (const n of ['pointermove', 'pointerdown']) panel.addEventListener(n, (e) => { if (e.target.closest?.('#day24')) show(hourAt(e)); else if (n === 'pointerdown' || e.pointerType === 'mouse') { const t = document.getElementById('tip24'); if (t && !t.hidden && document.activeElement?.id !== 'day24') show(null); } }); panel.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && document.activeElement?.id !== 'day24') show(null); });
  panel.addEventListener('keydown', (e) => { const b = e.target; if (b.id !== 'day24') return; const now = +b.getAttribute('aria-valuenow'), to = { ArrowLeft: now - 1, ArrowDown: now - 1, ArrowRight: now + 1, ArrowUp: now + 1, Home: 0, End: 23, PageUp: now + 6, PageDown: now - 6 }[e.key]; if (e.key === 'Escape') return show(null); if (to == null) return; e.preventDefault(); show(Math.min(23, Math.max(0, to))); });
  panel.addEventListener('focusin', (e) => { if (e.target.id === 'day24' && e.target.matches(':focus-visible')) show(+e.target.getAttribute('aria-valuenow')); }); panel.addEventListener('focusout', (e) => { if (e.target.id === 'day24') show(null); });
  return {
    season: (v) => { ui.season = +v; draw(); }, utilShow: (v) => { if (v === 'table') ui.table = !ui.table; else if (v === 'every') ui.every = !ui.every; else ui.quiet = v === 'quiet'; draw({ free: v === 'table' || v === 'every' }); },
    feed: (v) => save({ feed: v }), back: (v) => save({ back: v }), cist: (v) => save({ cist: +v }), utilFlip: (k) => save({ [k]: utilNow(app.D())[k] ? 0 : 1 }),
    putAt: (v) => { const [k, f, t] = v.split('.'); if (k !== 'own') ui.put = { ...ui.put, [k]: f }; if (t) more(t, f); else draw(); }, utilMore: (t) => more(t),
    utilLess: (t) => { const k = groupOf(t), f = spotNow(ui, k); ui.sel = null; change((D) => { for (const p of [f, ...OUTS]) { const i = D.items[p].findLastIndex((q) => q.t === t); if (i >= 0) { D.items[p] = D.items[p].filter((_, n) => n !== i); return; } } }); speak(); }, // 先收選到的那一邊，沒有再收另一邊
    genFill: () => { const L = ledger(app.D(), app.C()), want = genFor(blackout(app.D(), app.C(), L).short), f = spotNow(ui, 'gen'), was = jammed(app.D()); let n = 0; const ok = change((D) => { for (const t of want) if (addAt(D, f, t) || addAt(D, f === 'pool' ? 'yard' : 'pool', t)) n++; }); toast(!ok ? '屋頂和院子都沒有位子放發電機了。先收掉一兩樣。' : n < want.length ? '能放的都放了，還差一點點。' : zh`${n > 1 ? '發電機都' : '發電機'}裝好了，${{ rack: '停電的時候機房照常', home: '停電的時候家裡照常' }[blackout(app.D(), app.C(), ledger(app.D(), app.C())).k] || '停電也照常開趴'}。${jammed(app.D()) > was ? '不過車道被擋住了，車子會開不出去。' : ''}`, { back: ok ? '復原' : '' }); },
    boiler: (v) => { let back = false; if (change((D) => { D.gear = cleanGear({ ...D.gear, boiler: v }); if (v === 'gas' && utilNow(D).gas === 'none') { D.util = cleanUtil({ ...utilNow(D), gas: 'pipe' }); back = true; } })) { if (back) toast('順便把天然氣接回來了。', { back: '復原' }); } },
    gasFrom: (v) => { const was = boilerNow(app.D()); if (save({ gas: v }) && v === 'none' && was === 'gas') toast(`不接瓦斯了，熱水器換成熱泵${taps(app.D()).find((t) => t.id === 'stove').at.length ? '，爐子換成電磁爐' : ''}。`, { back: '復原' }); },
    tap: (k) => { if (k !== 'heat') return save({ tap: { ...utilNow(app.D()).tap, [k]: taps(app.D()).find((t) => t.id === k).on ? 0 : 1 } }); change((D) => { D.gear = cleanGear({ ...D.gear, boiler: boilerNow(D) === 'gas' ? 'heat' : 'gas' }); }); },
  };
}
