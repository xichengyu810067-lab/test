// 七個步驟的面板。輸入設計 D、試算 C、畫面狀態 ui，輸出 HTML；會跟著滑桿跳的數字集中在 val() 和 wid()。
import { SIZES, FLOORS, FH, TANK, POOLS, floorName, floorTitle, roomsOf } from './plan.js';
import { ITEMS, GROUPS } from './catalog.js';
import { STYLES } from './styles.js';
import { A, areaOf, zoneOf, lotFor, landCost, poolFor, trims, trimmed, saveIf, compute } from './cost.js';
import { LIMITS } from './design.js';
import { POOL_RULE, ROUTES, lookups, BUILD_STEPS, contract, FIT_TIPS, ALONE, moveIn, SOURCES } from './facts.js';

export const STAGES = [['dream', '全貌'], ['land', '買地'], ['plan', '格局'], ['build', '蓋房'], ['fit', '裝潢'], ['furnish', '家具'], ['live', '入住']].map(([id, name]) => ({ id, name }));
const LEVEL = ['1F', '2F', '3F', '4F', '5F', '屋頂'], ZH = ['一', '二', '三', '四', '五'];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const n0 = (v) => Math.round(v).toLocaleString('en-US'), n1 = (v) => (Math.round(v * 10) / 10).toLocaleString('en-US');
export const tie = (s) => s.replace(/(\d) (?=[萬億坪年個台樓噸倍元筆層成月日戶度次條公平吋小天])/g, '$1\u00a0').replace(/(年|約|共|要|存|剩) (?=\d)/g, '$1\u00a0'); // 數字和單位不拆到兩行
export const wan = (v) => { const a = Math.abs(v); if (a >= 9995) return `${(v / 10000).toFixed(2)} 億`; if (a >= 1000) return `${n0(Math.round(v / 10) * 10)} 萬`; return `${a >= 20 ? n0(v) : n1(v)} 萬`; };
const yuan = (v) => `${n0(Math.round(v / 100) * 100)} 元`; // 小額用元
const span = (m) => { const y = Math.floor(m / 12), r = Math.round(m % 12); return y ? (r ? `${y} 年 ${r} 個月` : `${y} 年`) : `${r} 個月`; };
const keyOf = (D, i) => (i === 5 ? 'pool' : i === 0 ? 'garage' : D.order[i - 1]);
const rise = () => 5 * FH + TANK; // 電梯從一樓到泳池甲板的行程

const till = (S) => (S.after == null ? '' : S.pinch.id === 'land' ? '買地前' : `前 ${span(S.pinch.t)}`); // 分兩段存的時候，前一段到哪裡為止
const monthly = (S) => (!S.month ? '不用再多存' : `${till(S)}每月存 ${wan(S.month)}${S.after == null ? '' : S.after ? `，之後每月 ${wan(S.after)}` : '，之後不用再存'}`);
const off = (D, f) => D.later.includes(f);

// ---------- 會即時跳動的數字 ----------
const OUT = {
  head: (D, C, ui) => (ui.focus != null ? floorTitle(ui.focus, keyOf(D, ui.focus), D.pool) : ui.stage !== 'live' ? wan(C.total) : C.save.month ? `每月存 ${wan(C.save.month)}` : '現在的存款就夠'),
  headnote: (D, C, ui) => (ui.focus != null ? (ui.focus === 5 ? (C.pool.area ? `${C.pool.kind === 'jet' ? '池體' : '水面'} ${n1(C.pool.len)} × ${n1(C.pool.w)} 公尺，${n1(C.pool.m3)} 噸水` : '結構先留好，加泳池要另外申請') : `${n1(C.floor)} 坪`) : ui.stage === 'build' ? stepAt(ui.k, D.pool.kind).name : ui.stage === 'live' ? `約 ${wan(C.total)}，自備 ${wan(C.own)}` : `從找地到入住約 ${span(C.months)}`),
  total: (D, C) => wan(C.total), own: (D, C) => wan(C.own), months: (D, C) => span(C.months), loan: (D, C) => wan(C.loan), pay: (D, C) => wan(C.pay), income: (D, C) => wan(C.pay / A.incomeShare),
  land: (D, C) => wan(C.land), landcash: (D, C) => wan(landDay(C)), landday: (D, C) => `這是今天的價格，現金已經扣掉銀行先貸的 4 成。${D.money.grow ? `照每年漲 ${n1(D.money.grow)}%，${D.money.years} 年後買地那天要拿出約 ${wan(C.save.first)}。` : ''}`, price: (D, C) => `每坪 ${n0(C.price)} 萬`, pricenote: (D, C) => { const a = areaOf(D), d = C.lot.use * a.mid - C.land; return C.price >= a.lo && C.price <= a.hi ? '' : `這比${a.name}大部分的成交${d > 0 ? '便宜' : '貴'}，照中間的每坪 ${n0(a.mid)} 萬算，土地會${d > 0 ? '多' : '少'} ${wan(Math.abs(d))}。`; }, lot: (D, C) => `${n1(C.lot.use)} 坪`,
  rc: (D) => `每坪 ${n1(D.rc)} 萬`, shell: (D, C) => wan(C.shell), contract: (D, C) => wan(C.build), poolcost: (D, C) => wan(C.rows.find((r) => r.id === 'pool').v), design: (D, C) => wan(C.design), spare: (D, C) => wan(C.spare),
  len: (D, C) => `${n1(C.pool.len)} 公尺`, depth: (D) => `${D.pool.depth.toFixed(2)} 公尺`, hold: (D, C) => `${n0(C.pool.hold)} 噸`, load: (D, C) => `池底每平方公尺 ${n0(C.pool.load)} 公斤`, cars: (D, C) => `${n0(C.pool.hold / 2)} 台`,
  roof: (D, C) => (C.roof.over ? `超過上限了：泳池加樓梯間、電梯間共 ${n1(C.roof.used)} 平方公尺，規定不能超過建築面積的三成，也就是 ${n1(C.roof.cap)} 平方公尺。${C.roof.best >= LIMITS.len[0] ? `這種寬度最長 ${n1(C.roof.best)} 公尺。` : '這個大小的房子放不下能游的泳池。'}` : `泳池加樓梯間、電梯間共 ${n1(C.roof.used)} 平方公尺，沒有超過建築面積三成的上限（${n1(C.roof.cap)} 平方公尺）。`),
  heat: (D, C) => heatLine(C), step: (D, C, ui) => stepAt(ui.k, D.pool.kind).name, stepnote: (D, C, ui) => stepAt(ui.k, D.pool.kind).note, progress: (D, C, ui) => `${OUT.month(D, C, ui)}，${OUT.step(D, C, ui)}`, month: (D, C, ui) => `第 ${Math.max(1, Math.ceil(ui.k * A.phases.find((p) => p[0] === 'build')[2]))} 個月`,
  billed: (D, C) => `${n0(C.billed)} 坪 × ${n1(D.rc)} 萬`, fit: (D, C) => wan(C.fit), rest: (D, C) => wan(C.rest), restnote: (D, C) => (C.rest ? `以後補裝的 ${D.later.length} 層照今天的價格約 ${wan(C.rest)}，還沒算進來。` : ''), stuff: (D, C) => wan(C.stuff), have: (D) => wan(D.money.have), years: (D) => `${D.money.years} 年後`, ret: (D) => `每年 ${n1(D.money.ret)}%`, grow: (D) => `每年 ${n1(D.money.grow)}%`,
  save: (D, C) => (C.save.month ? wan(C.save.month) : '不用再存'), headline: (D, C) => (C.save.month ? `照這個版本，${till(C.save)}每月要存 ${wan(C.save.month)}` : '照這個版本，現在的存款就夠'),
  pinch: (D, C) => { const S = C.save, tight = S.pinch && `最緊的是${PINCH[S.pinch.id]}，存款剛好用完。`; return `${D.money.years} 年後買地，再過 ${span(S.end - S.t0)}入住，${!S.month ? '中間不用再多存。' : S.after == null ? `要一直存到那時候。${tight}` : `${tight}${S.after ? `之後每月存 ${wan(S.after)}就夠，存到入住。` : '之後不用再存。'}`}`; },
  cashnote: (D, C) => `照今天的價格要自備 ${wan(C.own)}${D.money.grow ? `，算進漲價，到時候實際要付 ${wan(C.save.cash)}` : ''}。`, when: (D, C) => (C.when.every((x) => !x.month) ? `換成 ${C.when.map((x) => x.years).join('、')} 年後買地，現在的存款也都夠。` : `換個時間買地，每月要存的也不一樣：${C.when.map((x) => `${x.years} 年後買${x.month ? `是 ${wan(x.month)}${x.after == null ? '' : `（${till(x)}）`}` : '就不用再存'}`).join('，')}。`),
  ifs: (D, C) => { const m = D.money, list = [[`價格每年漲 ${A.growHigh}%`, m.grow < A.growHigh && { grow: A.growHigh }], [`存款全部放定存`, m.ret > A.safeRet && { ret: A.safeRet }]].filter((x) => x[1]).map(([t, x]) => [t, saveIf(D, C, x)]).filter(([, s]) => s.month); return list.length ? `估得保守一點：${list.map(([t, s]) => `${t}，${till(s)}每月要存 ${wan(s.month)}`).join('；')}。` : ''; },
  futureloan: (D, C) => wan(C.save.loan), futurepay: (D, C) => wan(C.save.pay), futureincome: (D, C) => wan(C.save.pay / A.incomeShare), loannote: (D, C) => `${D.money.grow ? `這三個數字照每年漲 ${n1(D.money.grow)}% 算到那時候。用今天的價格，貸款是 ${wan(C.loan)}，每月還 ${wan(C.pay)}。` : ''}年利率 ${A.rate * 100}%、${A.loanYears} 年本息平均攤還。`,
  yearly: (D, C) => wan(C.year.total), monthly: (D, C) => wan((C.year.total * C.save.up) / 12 + C.save.pay), // up：入住那年的物價
  monthnote: (D, C) => `長條和一年合計是今天的價格。${D.money.grow ? `每月固定支出照每年漲 ${n1(D.money.grow)}% 算到那時候，用今天的價格是 ${wan(C.year.total / 12 + C.pay)}。` : ''}`,
  group: (D, C, ui) => ({ garage: '車庫', ai: '工作', play: '影音', bed: '臥室', live: '客廳', pool: '屋頂' })[keyOf(D, ui.focus ?? 4)],
};
export function val(key, D, C, ui) {
  const [k, id] = key.split(':'); if (k === 'row') return wan(C.rows.find((r) => r.id === id).v); if (k === 'yr') return wan(C.year.rows.find((r) => r.id === id).v); return OUT[k] ? OUT[k](D, C, ui) : '';
}
export function wid(key, D, C) {
  const [k, id] = key.split(':'), list = k === 'yr' ? C.year.rows : C.rows, max = Math.max(...list.map((r) => r.v)); return (100 * list.find((r) => r.id === id).v) / max;
}
const heatLine = (C) => { const s = C.heat.share; return !C.heat.need ? '機房的熱可以拿來燒熱水，圖上先不接管子' : s >= 1 ? '機房的熱在一月就夠讓蓋著保溫蓋的池水維持 28 度' : `機房的熱一月大約補得到 ${n0(s * 100)}%，其餘靠${C.pool.kind === 'jet' ? '池體內建的電熱' : '熱泵'}`; };
const stepAt = (k, kind) => { const s = BUILD_STEPS.reduce((a, x) => (k >= x.k ? x : a), BUILD_STEPS[0]), of = (v) => (typeof v === 'string' ? v : v[kind]); return { name: of(s.name), note: of(s.note) }; }; // 屋頂三種做法，工序不一樣
const landDay = (C) => C.land * (1 - A.landLoanBefore) + C.fees - C.interest - A.moving; // 買地當天的現金：地價扣掉先撥的貸款，加上仲介和代書
const mine = (D) => !(D.money.have === 100 && D.money.years === 10); // 存款和年數換成自己的了沒

// ---------- 共用零件 ----------
const out = (k, D, C, ui) => `<output data-out="${k}" aria-live="off">${val(k, D, C, ui)}</output>`;
const live = (k, D, C, ui, cls = 'soft') => `<p class="${cls}" data-out="${k}">${val(k, D, C, ui)}</p>`; // 整句話跟著滑桿變
const stat = (label, k, D, C, ui) => `<p><b data-out="${k}">${val(k, D, C, ui)}</b><span>${label}</span></p>`;
const sec = (h, body, note = '') => `<section><h3>${h}</h3>${note ? `<p class="soft">${note}</p>` : ''}${body}</section>`;
const top = (h, lead) => `<div><h2 tabindex="-1">${h}</h2><p class="lead">${lead}</p></div>`;
const range = (id, label, path, v, [lo, hi, st], k, D, C, ui, note = '') => `<div class="range"><label for="${id}">${label}</label>${out(k, D, C, ui)}<input type="range" id="${id}" data-set="${path}" data-k="${k}" min="${lo}" max="${hi}" step="${st}" value="${v}"${note ? ` aria-describedby="${id}-note"` : ''}>${note ? `<small id="${id}-note">${note}</small>` : ''}</div>`;
const seg = (id, act, list, now) => `<div class="seg" role="group">${list.map(([v, n]) => `<button id="${id}-${v}" data-do="${act}" data-v="${v}" aria-pressed="${String(v) === String(now)}">${n}</button>`).join('')}</div>`;
// 哪幾層先不裝，會讓剛搬進去的日子過不下去
const lack = (D) => { const bed = off(D, 'bed'), live = off(D, 'live'), no = [bed && off(D, 'play') && '地方睡', live && '廚房', bed && '洗衣機'].filter(Boolean); return no.length ? { what: `剛搬進去會沒有${no.length > 2 ? `${no[0]}，也沒有${no[1]}和${no[2]}` : no.join('，也沒有')}`, which: bed && live ? '主臥和客餐廚' : live ? '客餐廚' : '主臥' } : null; };
const bare = (D) => { const k = lack(D); return k ? notes([[0, `${k.what}。${k.which}先裝好比較方便，其他層可以慢慢來。`]]) : ''; };
const lived = (D) => { const k = lack(D); if (!k) return ''; const c = compute({ ...D, later: D.later.filter((f) => f !== 'bed' && f !== 'live') }); return notes([[0, `照現在的選擇，${k.what}。${k.which}也先裝好，就要 ${wan(c.total)}，${monthly(c.save)}。`]]); }; // 要裝到能住，得花多少
// 清單裡還沒打勾的，最前面兩項
const upNext = (D, C) => { for (const [id, list] of [['land', lookups(C)], ['build', contract(C)], ['live', moveIn(C)]]) { const left = list.filter(([k]) => !D.done[k]); if (left.length) return sec('下一步', `<p>「${STAGES.find((s) => s.id === id).name}」的清單還有 ${left.length} 項沒打勾，排在前面的是「${left.slice(0, 2).map((x) => x[1]).join('」和「')}」。</p><div class="row"><button class="btn" id="see-next" data-do="see" data-v="${id}:do-${left[0][0]}">打開清單</button></div>`); } return ''; };
const notes = (list) => `<ul class="notes">${list.map(([kind, t]) => `<li class="${['warn', 'ok', 'tip'][kind]}">${t}</li>`).join('')}</ul>`; // 0 要小心、1 沒問題、2 單純提醒
const undoBtn = (ui, text) => `<button class="btn" id="undo" data-do="undo"${ui.undo ? '' : ' disabled'}>${text}</button>`;
const todo = (list, D) => `<ul class="todo">${list.map(([id, t, more, url]) => `<li><label for="do-${id}"><input type="checkbox" id="do-${id}" data-done="${id}"${D.done[id] ? ' checked' : ''}><span>${t}<small>${more}${url ? ` <a href="${url[1]}" target="_blank" rel="noopener">${url[0]}</a>` : ''}</small></span></label></li>`).join('')}</ul>`;
const bars = (kind, list) => `<ul class="bars">${list.map((r) => `<li${r.v === Math.max(...list.map((x) => x.v)) ? ' class="hot"' : ''}><span>${r.name}</span><i data-w="${kind}:${r.id}"></i><output data-out="${kind}:${r.id}" aria-live="off"></output></li>`).join('')}</ul>`;
const next = (id) => { const i = STAGES.findIndex((s) => s.id === id), a = STAGES[i - 1], b = STAGES[i + 1]; return `<div class="next">${a ? `<button class="btn" id="to-${a.id}" data-do="go" data-v="${a.id}">回${a.name}</button>` : '<span></span>'}${b ? `<button class="btn go" id="to-${b.id}" data-do="go" data-v="${b.id}">接著${b.name}</button>` : ''}</div>`; };

// ---------- 樓層怎麼排 ----------
function trip(order) { const lv = { garage: 1, pool: 6 }; order.forEach((f, i) => { lv[f] = i + 2; }); const day = ['bed', 'live', 'ai', 'live', 'ai', 'live', 'pool', 'play', 'bed']; return day.slice(1).reduce((n, f, i) => n + Math.abs(lv[f] - lv[day[i]]), 0); }
export function advice(D) {
  const at = (f) => D.order.indexOf(f), ai = at('ai'), above = D.order[ai + 1], list = [], name = (i) => `${ZH[i + 1]}樓`, wet = D.pool.kind !== 'none';
  if (ai === 3) list.push([0, wet ? '機房就在泳池正下方。池水滲漏會直接滴到設備，這是最不建議的位置。' : '機房就在屋頂正下方。雨水、花台和按摩浴缸一漏就會滴到設備。']);
  else if (above === 'bed') list.push([0, '機房樓上是主臥的湯屋，浴缸和淋浴的水管都在機櫃正上方。']);
  else if (above === 'live') list.push([0, '機房樓上是廚房，水槽的排水管會經過機櫃正上方。']);
  else list.push([1, '機房正上方是劇院，沒有水管經過，漏水風險最低。']);
  if (ai === 0) list.push([1, `機房在二樓，路面淹水碰不到，${D.racks === 4 ? '一百多公斤的伺服器' : '機器'}也只要搬一層。`]); else if (ai < 3) list.push([0, `機房在${name(ai)}，機櫃和伺服器都要靠電梯運上去，樓板補強的位置也更高。`]);
  list.push(Math.abs(at('bed') - ai) === 1 ? [0, '主臥緊鄰機房。風扇和冷氣室外機整晚運轉，兩層之間的樓板要另外做隔音。'] : [1, '主臥和機房隔開了，晚上比較聽不到風扇。']);
  if (at('play') === 3 && wet) list.push([0, '劇院在泳池正下方。投影機和喇叭最怕漏水，天花板要做集水盤和漏水警報。']);
  if (at('bed') === 3 && wet) list.push([0, '主臥在泳池正下方，過濾幫浦的震動和漏水都會先影響睡覺的地方。']);
  if (at('live') === 3) list.push([1, `客餐廚就在屋頂下一層，${off(D, 'live') ? '裝好以後，' : ''}${wet ? '游完泳' : '從庭院'}下去就有浴室和冰箱，也是採光最好的一層。`]); else list.push([0, `客餐廚在${name(at('live'))}，從屋頂下去要搭 ${4 - at('live')} 層電梯才有熱食。`]);
  const t = trip(D.order), t0 = trip(['ai', 'play', 'bed', 'live']); list.push([1, `照起床、早餐、工作、午餐、工作、晚餐、${wet ? '游泳' : '上屋頂'}、看電影、睡覺的順序走，一天大約上下 ${t} 層樓${t === t0 ? '' : `，原本的排法是 ${t0} 層`}。`]);
  return list;
}

// ---------- 七個面板 ----------
export const PANELS = {
  dream: (D, C, ui) => {
    const wet = D.pool.kind !== 'none', Z = zoneOf(D), S = C.save, list = [
      [0, `地要夠大。五層共 ${n0(C.floors)} 坪，在${Z.name}（容積率 ${n0(Z.far * 100)}%）大約要 ${n1(C.lot.use)} 坪的地。容積率高的分區，地可以小很多。付訂金前先請建築師試算。`],
      [0, `電梯要不要停到屋頂。這一版會停，要走 ${n1(rise())} 公尺，超過家用電梯 15 公尺的上限，所以裝一般乘客電梯，約 ${wan(A.lift)}。只停到五樓就能選家用電梯，但車廂最大 1.1 平方公尺、載重 200 公斤，上屋頂也要走樓梯。`],
      [0, wet ? `泳池的重量現在就要算進結構。滿水時池底每平方公尺 ${n0(C.pool.load)} 公斤，一般屋頂只設計 ${A.pool.roofLoad} 公斤，蓋好以後加不上去。` : `屋頂的梁柱要不要照泳池的重量做。一般屋頂只設計每平方公尺 ${A.pool.roofLoad} 公斤，蓋好以後加不上去。`],
      [0, '機房的電、冷氣和樓板照你選的規格先做好，機器等入住前再買。同一款桌上型 AI 主機一年內從 9.8 萬漲到 22.6 萬，很難先估。'],
    ];
    return `${top(`台中五層電梯透天，有 AI 機房和屋頂${wet ? '泳池' : '庭院'}`, `從一樓往上是${['garage', ...D.order].map((f) => FLOORS[f].name).join('、')}，頂樓是${wet ? '泳池' : '庭院'}。${wet ? '泳池不一定能核准，先請建築師書面問市府。' : '每一步都能改，金額會跟著動。'}`)}
    <div><div class="sum">${stat(C.rest ? `先做的部分，${D.later.length} 層以後再裝` : '全部做好', 'total', D, C, ui)}${stat('其中要自備的現金', 'own', D, C, ui)}${stat(!S.month ? '現在的存款就夠' : S.after == null ? `每月存，共 ${span(S.end)}` : `${till(S)}每月存，之後${S.after ? `每月 ${wan(S.after)}` : '不用再存'}`, 'save', D, C, ui)}</div>${lived(D)}
    <p class="soft">前兩個是今天的價格。每月存款${mine(D) ? '照' : '先假設'}現在有 ${wan(D.money.have)}、${D.money.years} 年後買地${D.money.grow ? `、價格每年漲 ${n1(D.money.grow)}%` : ''}、存款每年賺 ${n1(D.money.ret)}%。${val('ifs', D, C, ui)}</p>
    <div class="row"><button class="btn" id="see-have" data-do="see" data-v="live:have">${mine(D) ? '調整存款和年數' : '換成我的存款和年數'}</button></div></div>
    ${wet ? `<section class="flag"><h3>最大的變數：屋頂泳池不一定能蓋</h3>${rule()}<div class="row"><button class="btn go" id="see-pool" data-do="see" data-v="plan:pool-lane">看屋頂的三種做法</button></div></section>` : sec('屋頂先鋪成庭院', '<p>泳池的重量已經算進結構，管線也留好。以後要加泳池還是得先申請，照目前的規定，一戶透天過不了。</p><div class="row"><button class="btn" id="see-pool" data-do="see" data-v="plan:pool-none">看屋頂的三種做法</button></div>')}
    ${upNext(D, C)}
    ${sec('錢花在哪', `${bars('row', C.rows)}<p class="soft">還沒算進去：${C.rest ? `以後補裝的 ${D.later.length} 層（約 ${wan(C.rest)}）、` : ''}${A.missing}</p>`, '用 2026 年底的中間行情估，誤差最大的是地價和造價。拿到報價後，到「買地」和「蓋房」把數字換掉。')}
    ${sec('找到地以後，先決定這四件事', notes(list))}${next('dream')}`;
  },
  land: (D, C, ui) => {
    const uses = A.zones.map((z) => lotFor(D, z).use), here = areaOf(D), city = !['tp', 'sl'].includes(here.id), less = C.total - C.ready, money = (t) => t.replace('{total}', `${wan(C.total)}${C.rest ? `，以後補裝的 ${D.later.length} 層另外算` : ''}`).replace('{buy}', wan(C.readyBuy)).replace('{ready}', wan(C.ready)).replace('{months}', span(C.months));
    const verdict = !city ? `表裡的現成透天是原市區的價格，和${here.name}的地不能直接比，要另外看當地的成交。` : less > 100 ? `照這樣算，買一樣大的現成透天大約少花 ${wan(less)}，也不用等 ${n0(C.months / 12)} 年。自己蓋多花的錢，換到的是機房、樓板和格局都照你的需要做。` : `照這樣算，自己蓋${less < -100 ? `大約省 ${wan(-less)}` : '和買現成的差不多'}，但要等 ${n0(C.months / 12)} 年，蓋的時候也要自己盯。`;
    return `${top('先找一塊蓋得下的地', `每層 ${n1(C.floor)} 坪、一共五層。同樣的房子，看分區，要的地從 ${n1(Math.min(...uses))} 到 ${n1(Math.max(...uses))} 坪都有。`)}
    ${sec('房子多大', `${seg('size', 'size', Object.entries(SIZES).map(([k, s]) => [k, s.label]), D.size)}<p class="soft">寬 ${SIZES[D.size].w} 公尺、深 ${SIZES[D.size].d} 公尺，五層共 ${n0(C.floors)} 坪。一個人住，「精簡」就已經很寬。</p>${C.roof.over ? `<p class="bad">${val('roof', D, C, ui)}</p>` : ''}`)}
    ${sec('想住哪裡', `<div class="opts">${A.areas.map((a) => { const x = landCost(D, a); return `<label for="area-${a.id}"><input type="radio" name="area" id="area-${a.id}" data-set="area" value="${a.id}"${D.area === a.id ? ' checked' : ''}><b>${a.name}</b><em>約 ${wan(x.v)}</em><small>${x.zone.name}要 ${n1(x.use)} 坪，每坪 ${n0(a.lo)} 到 ${n0(a.hi)} 萬。${a.note}</small></label>`; }).join('')}</div>${range('landPrice', '實際開價', 'landPrice', C.price, LIMITS.landPrice, 'price', D, C, ui, `看到喜歡的地，把開價拉進來。<span data-out="pricenote">${val('pricenote', D, C, ui)}</span>`)}`, A.areaNote)}
    ${sec('這塊地屬於哪種分區', `<div class="opts">${here.zones.map((id) => A.zones.find((z) => z.id === id)).map((z) => `<label for="zone-${z.id}"><input type="radio" name="zone" id="zone-${z.id}" data-set="zone" value="${z.id}"${D.zone === z.id ? ' checked' : ''}><b>${z.name}</b><em>要 ${n1(lotFor(D, z).use)} 坪</em><small>建蔽率 ${n0(z.cover * 100)}%、容積率 ${n0(z.far * 100)}%，${z.note}</small></label>`).join('')}</div>${farNote(D, C)}`, `這是${here.name}小塊地常見的分區，最上面的最多。實際是哪一種，要看土地使用分區證明。建蔽率是一樓最多能占地的幾成，容積率是各層加起來最多能蓋到地的幾倍。`)}
    <div><div class="sum">${stat('要買的地', 'lot', D, C, ui)}${stat('土地總價', 'land', D, C, ui)}${stat('買地當天的現金', 'landcash', D, C, ui)}</div>${live('landday', D, C, ui)}</div>
    ${sec('自己蓋，還是買蓋好的', `${versus({ ...ROUTES, rows: ROUTES.rows.map((r) => r.map(money)) })}<p>${verdict}</p>`)}
    ${sec('看地時逐項查', todo(lookups(C), D))}${next('land')}`;
  },
  plan: (D, C, ui) => {
    const rows = [[5, 'pool'], ...[3, 2, 1, 0].map((i) => [i + 1, D.order[i]]), [0, 'garage']];
    return `${top('二樓到五樓可以對調', '樓梯、電梯、衛浴和管線固定在右側同一條帶子裡，左邊整片可以自由換。')}
    ${sec('樓層順序', `<ul class="stack">${rows.map(([l, f]) => { const fixed = FLOORS[f].fixed, i = l - 1; return `<li${fixed ? ' class="lock"' : ''}><i>${l === 5 ? 'R' : l + 1}</i><span><b>${floorName(f, D.pool)}</b><small>${[...new Set(roomsOf(f, D.pool, D.size).filter((r) => r[4] !== 1).map((r) => r[0]))].join('、')}</small></span>${fixed ? '' : `<span class="mv"><button id="up-${f}" data-do="up" data-v="${i}" aria-label="${FLOORS[f].name}往上移"${i === 3 ? ' disabled' : ''}>↑</button><button id="down-${f}" data-do="down" data-v="${i}" aria-label="${FLOORS[f].name}往下移"${i === 0 ? ' disabled' : ''}>↓</button></span>`}</li>`; }).join('')}</ul>${notes(advice(D))}`)}
    ${sec('屋頂要哪一種', `<div class="opts">${Object.entries(POOLS).map(([k, p]) => { const q = poolFor(C.fr, { ...D.pool, kind: k }); return `<label for="pool-${k}"><input type="radio" name="pool" id="pool-${k}" data-set="pool.kind" value="${k}"${D.pool.kind === k ? ' checked' : ''}><b>${p.name}</b><em>約 ${wan(q.cost)}</em><small>${POOLTEXT[k](q)}</small></label>`; }).join('')}</div>${D.pool.kind === 'lane' ? `${range('poolLen', '長度', 'pool.len', C.pool.len, [LIMITS.len[0], C.fr.pool.maxL, LIMITS.len[2]], 'len', D, C, ui)}${range('poolDepth', '水深', 'pool.depth', D.pool.depth, LIMITS.depth, 'depth', D, C, ui)}` : ''}${D.pool.kind === 'none' ? '' : `<div class="sum">${stat('裝滿水的總重', 'hold', D, C, ui)}${stat('大約等於幾台休旅車', 'cars', D, C, ui)}</div><p class="${C.roof.over ? 'bad' : 'soft'}" data-out="roof">${val('roof', D, C, ui)}</p>${C.roof.over && D.pool.kind === 'lane' && C.roof.best >= LIMITS.len[0] ? `<div class="row"><button class="btn" id="fitpool" data-do="fitpool" data-v="${C.roof.best}">把泳道改成 ${n1(C.roof.best)} 公尺</button></div>` : ''}<p class="soft"><span data-out="load">${val('load', D, C, ui)}</span>，一般屋頂只設計 ${A.pool.roofLoad} 公斤，所以要專程加強梁柱。</p><div class="flag"><p><b>買地前先問清楚能不能設。</b></p>${rule()}</div>`}`)}
    ${sec('機房多大', `<div class="opts">${Object.entries(A.ai).map(([k, a]) => `<label for="racks-${k}"><input type="radio" name="racks" id="racks-${k}" data-set="racks" data-num value="${k}"${D.racks === +k ? ' checked' : ''}><b>${a.name}</b><em>${wan(a.gear + a.room)}</em><small>${a.what}。機器 ${wan(a.gear)}、機房工程 ${wan(a.room)}，電費每月約 ${yuan(a.bill)}。</small></label>`).join('')}</div><p class="soft"><span data-out="heat">${val('heat', D, C, ui)}</span>。${C.pool.area ? '圖上的珊瑚色管子就是這條熱水迴路。' : ''}電費是向台電申請時間電價以後的金額，沒申請會貴到兩倍左右。</p>`)}${next('plan')}`;
  },
  build: (D, C, ui) => {
    const tot = C.months, items = [['結構外殼', `<span data-out="billed">${val('billed', D, C, ui)}</span>。營造廠把外牆、陽台和屋頂樓梯間也算進去，所以比室內坪數多兩成`, C.shell, 'shell'], ['電梯', '一般乘客電梯，停六站', A.lift], C.pool.area ? ['泳池', D.pool.kind === 'jet' ? '一體成型池體、吊裝、專用電路和梁柱加強' : '池體、雙層防水、過濾、熱泵和梁柱加強，只找到一家舊報價，是估的', C.pool.cost] : ['屋頂庭院', '木平台、花台、防水隔熱，加上預留泳池的梁柱', C.pool.cost], ['設計監造', '建築師 8%、專案管理 3.5%、測量鑽探、鄰房鑑定', C.design, 'design'], ['預備金', '造價和裝潢的 15%', C.spare, 'spare']];
    return `${top(C.pool.area ? '從空地蓋到泳池放水' : '從空地蓋到屋頂庭院', `施工約 ${A.phases.find((p) => p[0] === 'build')[2]} 個月，拖動滑桿看每個階段。`)}
    <section><div class="range"><label for="k" data-out="step"></label><output data-out="month" aria-live="off"></output><input type="range" id="k" data-set="ui.k" data-k="progress" min="0" max="100" step="1" value="${Math.round(ui.k * 100)}"><small data-out="stepnote"></small></div><div class="row"><button class="btn" id="play" data-do="play">${ui.playing ? '停在這裡' : ui.k >= 0.99 ? '從頭播放' : '播放施工過程'}</button></div><p class="soft">圖上的柱子只是示意，位置以結構圖為準。</p></section>
    ${sec('整段要多久', `<ul class="gantt">${C.phases.map((p) => `<li><span>${p.name}</span><div><i style="left:${(p.from / tot) * 100}%;width:${(p.m / tot) * 100}%"></i></div><span class="m">${p.m} 個月</span></li>`).join('')}</ul>`, A.timeNote)}
    ${sec('蓋房子的錢', `${range('rc', '每坪造價', 'rc', D.rc, LIMITS.rc, 'rc', D, C, ui, A.rcNote)}<ul class="list">${items.map(([a, b, v, id]) => `<li><span class="nm"><b>${a}</b><small>${b}</small></span><b${id ? ` data-out="${id}"` : ''}>${wan(v)}</b></li>`).join('')}</ul>`)}
    ${sec('簽約前要談定', todo(contract(C), D))}${next('build')}`;
  },
  fit: (D, C, ui) => `${top('先選一種風格', '點一下，整棟房子的地板、牆面、家具和外牆會一起換。')}
    <div class="opts">${Object.values(STYLES).map((s) => `<label for="style-${s.id}"><input type="radio" name="style" id="style-${s.id}" data-set="style" value="${s.id}"${D.style === s.id ? ' checked' : ''}><b>${s.name}</b><small>${s.hint}</small><span class="sw">${[s.wall, s.wood, s.stone, s.fabric2, s.dark, s.accent].map((c) => `<i style="background:${c}"></i>`).join('')}</span></label>`).join('')}</div>
    ${sec('做到什麼程度', `${seg('grade', 'grade', Object.entries(A.grades).map(([k, g]) => [k, g.name]), D.grade)}<p class="soft">${C.grade.what}</p>`)}
    ${sec('哪幾層先裝', `<ul class="list">${[4, 3, 2, 1, 0].map((i) => { const f = keyOf(D, i), r = C.rooms.find((x) => x.k === f), n = FLOORS[f].name; return `<li><span class="nm"><b>${LEVEL[i]} ${n}</b><small>${!r.off ? `裝潢 ${wan(r.fit)}` : `${f === 'ai' ? '工作室先留毛胚，機房照裝' : '先留毛胚'}。以後補裝約 ${wan(r.rest)}`}</small></span>${f === 'garage' ? '' : `<div class="seg two" role="group" aria-label="${n}什麼時候裝">${[[0, '先裝'], [1, '以後']].map(([v, t]) => `<button id="${v ? 'later' : 'now'}-${f}" data-do="later" data-v="${f}:${v}" aria-pressed="${r.off === !!v}">${t}</button>`).join('')}</div>`}</li>`; }).join('')}</ul>${bare(D)}<div class="sum">${stat('裝潢合計', 'fit', D, C, ui)}${C.rest ? stat('以後補裝，含家具和預備金', 'rest', D, C, ui) : ''}</div>`, '一個人住不需要五層一次到位。先留毛胚的樓層，水電管線還是要先拉好。')}
    ${sec('動工前先知道', notes(FIT_TIPS(C).map((t) => [2, t])))}${next('fit')}`,
  furnish: (D, C, ui) => {
    const chips = `<div class="chips" role="group" aria-label="選樓層">${[5, 4, 3, 2, 1, 0].map((i) => `<button id="fl-${i}" data-do="floor" data-v="${i}" aria-pressed="${ui.focus === i}">${i === 5 ? 'R' : i + 1} ${floorName(keyOf(D, i), D.pool, 1)}</button>`).join('')}</div>`, sum = `<div class="sum">${stat('家具家電合計', 'stuff', D, C, ui)}</div><p class="soft">價格是 2026 年底的中價位估算。${A.applianceNote}</p>`;
    if (ui.focus == null) return `${top('家具自己擺', '選一層進去，拖曳家具就能移動。')}${chips}${sum}${next('furnish')}`;
    const f = keyOf(D, ui.focus), list = D.items[f], bad = Object.keys(ui.bad).length;
    if (D.later.includes(f)) return `${top('家具自己擺', '選一層進去，拖曳家具就能移動。')}${chips}<p>${f === 'ai' ? '工作室設定成以後再裝，現在是空的，伺服器機房照常。' : `${FLOORS[f].name}設定成以後再裝，所以現在是空的。`}</p><div class="row"><button class="btn go" id="now-here" data-do="later" data-v="${f}:0">現在就裝這層，約 ${wan(C.rooms.find((x) => x.k === f).rest)}</button></div>${sum}${next('furnish')}`;
    const kinds = GROUPS.map((g) => [g, Object.entries(ITEMS).filter(([, i]) => i.g === g && !i.fix)]);
    return `${top('家具自己擺', '在圖上拖曳，靠近牆會自動貼齊。選到之後可以轉向、複製或刪除，也能按箭頭一點一點移。')}${chips}
    ${sec(floorTitle(ui.focus, f, D.pool), `${bad ? `<p class="flag">有 ${bad} 件放不下或擋到路，清單裡標成橘色。</p>` : ''}<ul class="list">${list.map((i) => `<li><button id="it-${i.id}" data-do="pick" data-v="${i.id}" aria-pressed="${i.id === ui.sel}">${ITEMS[i.t].n}${ui.bad[i.id] ? `<small class="bad">${ui.bad[i.id]}</small>` : ''}</button><span>${size(i.t)}　${ITEMS[i.t].p ? wan(ITEMS[i.t].p) : '不計價'}</span></li>`).join('') || '<li>這層還沒有家具</li>'}</ul><div class="row">${undoBtn(ui, '復原')}<button class="btn" id="redo" data-do="redo"${ui.redo ? '' : ' disabled'}>重做</button><button class="btn" id="tidy" data-do="tidy">恢復這層原本的擺法</button></div>`)}
    ${sec('加一件', `<div class="chips" role="group" aria-label="家具分類">${kinds.map(([g]) => `<button id="g-${GROUPS.indexOf(g)}" data-do="group" data-v="${g}" aria-pressed="${g === ui.group}">${g}</button>`).join('')}</div><div class="pick">${(kinds.find(([g]) => g === ui.group) || kinds[0])[1].map(([t, i]) => `<button id="add-${t}" data-do="add" data-v="${t}">${i.n}<span>${i.p ? wan(i.p) : ''}</span><small>${size(t)}</small></button>`).join('')}</div>`)}
    ${sum}${next('furnish')}`;
  },
  live: (D, C, ui) => {
    const m = D.money, S = C.save, cuts = trims(D).map((t) => (t.done ? t : { ...t, ...saved(D, C, t) })).filter((t) => t.done || t.cut > 1);
    return `${top(`<span data-out="headline">${val('headline', D, C, ui)}</span>`, `<span data-out="pinch">${val('pinch', D, C, ui)}</span>`)}
    <section><h3>存款水位</h3><div class="chart" id="water"></div>
    ${range('have', '現在的存款', 'money.have', m.have, LIMITS.have, 'have', D, C, ui)}${range('years', '打算什麼時候買地', 'money.years', m.years, LIMITS.years, 'years', D, C, ui)}${range('ret', '存款的報酬', 'money.ret', m.ret, LIMITS.ret, 'ret', D, C, ui, `一年期定存約 ${A.safeRet}%。放越高代表風險越大。買地前兩年起，這裡改用定存利率算。`)}${range('grow', '地價和造價的漲幅', 'money.grow', m.grow, LIMITS.grow, 'grow', D, C, ui, A.growNote)}
    <p class="soft">${mine(D) ? '' : '存款和年數是先填的例子，換成你的數字才準。'}計算方式是每月固定存一筆，讓每一筆該付的現金都付得出來。<span data-out="cashnote">${val('cashnote', D, C, ui)}</span><span data-out="restnote">${val('restnote', D, C, ui)}</span></p>${live('when', D, C, ui)}${live('ifs', D, C, ui)}</section>
    ${sec('讓數字變小', `<div class="cuts">${cuts.map((t) => (t.done ? `<p id="trim-${t.id}" tabindex="-1"><b>${t.name}</b><em>已套用</em></p>` : `<button id="trim-${t.id}" data-do="trim" data-v="${t.id}"><b>${t.name}</b><em>省 ${wan(t.cut)}</em><small>${t.says}${t.but ? `。${t.but}` : ''}</small></button>`)).join('')}</div>${cuts.some((t) => !t.done) ? `<p class="soft">${least(D)}</p>` : ''}<div class="row">${undoBtn(ui, '復原上一步')}</div>`, '點一下就套用到整個設計，不喜歡就復原。')}
    ${sec('貸款', `<div class="sum">${stat('到時候的貸款總額', 'futureloan', D, C, ui)}${stat('入住後每月還款', 'futurepay', D, C, ui)}${stat('銀行要看到的月收入', 'futureincome', D, C, ui)}</div>${live('loannote', D, C, ui)}${notes([[2, '土地最多貸 5 成，動工前銀行只先撥 4 成，所以買地當天要拿出地價的 6 成。'], [2, '造價約貸 5 成，按工程進度分批撥款。電梯、泳池和裝潢不一定全部認列。'], luxury(D, C), [2, '這些是 2026 年 12 月 18 日起的規定，央行 9 月和 12 月才各改過一次。真的要買地那年，先重新問銀行。'], [2, '「青安 3.0」用不上：自己蓋的不適用，買現成的在台中也限 2,000 萬以下。']])}`)}
    ${sec('住進去以後每年要花', `${bars('yr', [...C.year.rows].sort((a, b) => b.v - a.v))}<div class="sum">${stat('一年合計', 'yearly', D, C, ui)}${stat('每月固定支出，含房貸', 'monthly', D, C, ui)}</div>${live('monthnote', D, C, ui)}${notes([[0, `機房的機器另外算。大約 ${A.gearYears} 年換一輪，平均每年約 ${wan(C.ai.gear / A.gearYears)}，不換就是 0。`], [2, '機房電費是向台電申請「簡易型二段式時間電價」以後的金額，沒申請會貴到兩倍左右。']])}`)}
    ${sec('一個人住五層樓', notes(ALONE.filter((x) => !x[2] || C.pool.area).map(([k, t]) => [k ? 2 : 0, t])))}
    ${sec('從完工到搬進去', bare(D) + todo(moveIn(C), D))}
    ${sec('帶走這份設計', `<div class="row"><button class="btn go" id="copy" data-do="copy">複製文字摘要</button></div><textarea id="plain" rows="8" readonly hidden aria-label="設計摘要"></textarea>`, '貼給建築師、營造廠或朋友看。')}
    ${sec('從頭來過', '<div class="row"><button class="btn" id="restart" data-do="restart">清掉修改，回到最初的設計</button></div>', '存款、格局、家具和打勾都會變回一開始的樣子。')}
    <details class="src" id="sources"><summary>資料來源和計算方式</summary><p>${A.method}</p><ul>${SOURCES.map(([t, u, d]) => `<li><a href="${u}" target="_blank" rel="noopener">${t}</a>${d ? `　${d}` : ''}</li>`).join('')}</ul></details>${next('live')}`;
  },
};
export const fitted = (f, was, C) => `${f === 'ai' ? '工作室' : FLOORS[f].name}改成現在就裝，總價從 ${wan(was)}變成 ${wan(C.total)}，${monthly(C.save)}。`;
// 套用某個省錢辦法以後，總價和每月存款各少多少
export function saved(D, C, t) {
  const c = trimmed(D, t), S = C.save, s = c.save, now = S.month - s.month, later = (S.after ?? S.month) - (s.after ?? s.month), a = till(S), b = till(s), split = a && b && a !== b, one = (v) => (v > 0 ? `每月少存 ${wan(v)}` : `每月多存 ${wan(-v)}`), small = (v) => Math.abs(v) < 0.5;
  return { cut: C.total - c.total, says: (!a && !b) || (Math.abs(now - later) < 0.5 && !small(now)) ? (now >= 0.05 ? one(now) : '每月要存的不變') : small(now) && small(later) ? '每月要存的不變' : `${split ? '一開始' : a || b}${small(now) ? '每月要存的不變' : one(now)}，${split ? '最後' : '之後'}${small(later) ? '不變' : one(later)}` };
}
const least = (D) => { let d = D; for (const t of trims(D)) if (!t.done && t.id !== 'area-old') d = trimmed(d, t).D; const c = compute(d); return `${D.area === 'sl' ? '' : '地選沙鹿、梧棲，'}其他也全部套用的話，總價約 ${wan(c.total)}，${c.save.month ? monthly(c.save) : '現在的存款就夠'}。`; }; // 沙鹿和南區只能選一個
const luxury = (D, C) => { // 完工轉房貸時會不會被當成高價住宅
  const deal = `到時候土地加造價約 ${wan(C.save.deal)}`, more = C.gapMonth >= 0.05 ? `，等於${!C.gapLater ? '' : C.save.pinch.id === 'land' ? '買地以後' : `${span(C.save.pinch.t)}以後`}每月多存 ${wan(C.gapMonth)}` : '';
  if (C.gap > 0) return [0, `${deal}，超過 5,000 萬。完工後轉長期房貸，銀行可能照高價住宅只貸 4 成，那就要再補 ${wan(C.gap)}${more}。買地前先請銀行書面回答，會不會照高價住宅算。`];
  return C.save.deal > A.luxury ? [2, `${deal}，超過 5,000 萬，但貸款本來就不到 4 成，不用再補。`] : [1, `${deal}，沒有超過 5,000 萬，完工後比較不會被當成高價住宅只貸 4 成。`];
};
// 屋頂三種做法的說明，q 是 poolFor 算出來的大小和重量
const POOLTEXT = {
  lane: (q) => `寬 ${n1(q.w)} 公尺，長度自己調，可以來回游。滿水約 ${n0(q.hold)} 噸，三種裡最重。`,
  jet: (q) => `${n1(q.w)} × ${n1(q.len)} 公尺，對著水流原地游。池體在工廠做好再吊上屋頂，滿水約 ${n1(q.hold)} 噸。`,
  none: (q) => `先鋪木平台和花台，放一座按摩浴缸。梁柱照 ${n1(q.lane)} 公尺泳道的重量留好，約占其中 ${wan(A.pool.beam * q.hold)}。以後要加泳池一樣得申請，條件也一樣，所以先拿到書面答覆，再決定要不要花這筆。`,
};
const farNote = (D, C) => { // 五層蓋不蓋得滿：先看放不放得下，再看容積率
  const L = C.lot, Z = zoneOf(D), pct = `${n0(Z.far * 100)}%`, less = (L.use - L.small) * C.price;
  return `<div class="flag"><p><b>五層蓋不蓋得滿，買地前就要算。</b></p>${L.tight ? `<p>光是放得下這棟房子，${n1(L.fit)} 坪就夠，但是容積不夠。五層共 ${n1(C.floors)} 坪，車庫 ${n1(L.garage)} 坪不計容積。${n1(L.use)} 坪的地，容積率 ${pct} 可以蓋 ${n1(L.allow)} 坪，機電空間再加一成，合起來才蓋得滿。</p>${L.use - L.small > 0.5 ? `<p>一樓左邊整片都做成停車位，地只要 ${n1(L.small)} 坪，少花約 ${wan(less)}，健身區要搬到別層。</p>` : ''}` : `<p>${n1(L.use)} 坪就放得下這棟房子，容積也夠：容積率 ${pct} 可以蓋 ${n1(L.allow)} 坪，五層共 ${n1(C.floors)} 坪。</p>`}<p>付訂金前先請建築師試算。${/^r1/.test(D.zone) ? '原台中市區的第一種住宅區不能向外買容積，第一之一種算不算在內，要問都發局。' : D.zone === 'eco' ? '水湳的這種分區不能向外買容積。' : ''}</p></div>`;
};
const rule = () => `<p>${POOL_RULE.text}${POOL_RULE.links.map(([t, u]) => ` <a href="${u}" target="_blank" rel="noopener">${t}</a>`).join('')}</p><p>${POOL_RULE.ask}</p>`;
export const PINCH = { land: '買地那天', design: '設計期間', permit: '申請建照期間', build: '蓋房子期間', use: '申請使用執照期間', fit: '裝潢期間', move: '搬進去前買家具和機器的時候' };
const size = (t) => ITEMS[t].s.slice(0, 2).map((v) => n0(v * 100)).join(' × ');
const versus = ({ head, rows }) => `<div class="vs">${rows.map(([what, ...cells]) => `<div><h4>${what}</h4><dl>${cells.map((c, i) => `<dt>${head[i + 1]}</dt><dd>${c}</dd>`).join('')}</dl></div>`).join('')}</div>`; // 同一件事三種買法並排，窄畫面也不用左右捲

// ---------- 外框 ----------
export const stepsHTML = (now) => { const k = STAGES.findIndex((s) => s.id === now); return STAGES.map((s, i) => `<button id="s-${s.id}" data-do="go" data-v="${s.id}"${i === k ? ' aria-current="step"' : i < k ? ' class="past"' : ''}>${s.name}</button>`).join(''); };
export const liftHTML = (D, ui) => [5, 4, 3, 2, 1, 0].map((i) => { const f = keyOf(D, i); return `<button id="l-${i}" data-do="floor" data-v="${i}" aria-pressed="${ui.focus === i}" aria-label="${LEVEL[i]} ${floorName(f, D.pool)}"><i>${i === 5 ? 'R' : i + 1}</i><span>${floorName(f, D.pool, 1)}</span></button>`; }).join('') + `<button id="l-all" data-do="floor" data-v="all" aria-pressed="${ui.focus == null}" aria-label="看整棟"><i>全</i><span>整棟</span></button>`;
export const whoHTML = (i, bad) => `<b>${ITEMS[i.t].n}</b>${bad ? `<span class="bad">${esc(bad)}</span>` : ''}`;
export const EDIT = `<span class="who"></span><span class="mv" role="group" aria-label="一次移 10 公分">${[['left', '←', '左'], ['up', '↑', '上'], ['down', '↓', '下'], ['right', '→', '右']].map(([v, t, n]) => `<button id="e-${v}" data-do="nudge" data-v="${v}" aria-label="往${n}移">${t}</button>`).join('')}</span><button id="e-rot" data-do="rot">轉向</button><button id="e-dup" data-do="dup">複製</button><button id="e-del" data-do="del">刪除</button><button id="e-ok" data-do="none">完成</button>`;
export const hint = (ui, D) => (ui.stage === 'furnish' && ui.focus != null ? (!D.later.includes(keyOf(D, ui.focus)) ? '拖曳家具移動，拖曳空白處旋轉' : keyOf(D, ui.focus) === 'ai' ? '工作室以後再裝，機房照常' : '這層以後再裝，現在是空的') : ui.focus != null ? '點空白處回到整棟' : ui.stage === 'land' ? '白線是房子，紅線是地界' : ui.stage === 'build' ? '拖曳可以繞著工地看' : '拖曳旋轉，點一層樓進去看');

export function summary(D, C) {
  const S = STYLES[D.style], wet = C.pool.area > 0, L = [
    `我未來的房子（台中，五層電梯透天，${wet ? '屋頂泳池' : '屋頂庭院'}，AI 機房）`,
    `總花費約 ${wan(C.total)}，自備 ${wan(C.own)}、貸款 ${wan(C.loan)}（今天的價格${C.rest ? `，不含以後補裝的約 ${wan(C.rest)}` : ''}）`,
    `土地：${areaOf(D).name}，${zoneOf(D).name}，${n1(C.lot.use)} 坪，每坪 ${n0(C.price)} 萬，共 ${wan(C.land)}`,
    `房子：寬 ${SIZES[D.size].w} × 深 ${SIZES[D.size].d} 公尺，五層共 ${n0(C.floors)} 坪，造價每坪 ${n1(D.rc)} 萬`,
    `樓層：1F 車庫玄關，${D.order.map((f, i) => `${i + 2}F ${FLOORS[f].name}`).join('，')}，屋頂${wet ? '泳池' : '庭院'}`,
    wet ? `泳池：${POOLS[D.pool.kind].name}，${n1(C.pool.len)} × ${n1(C.pool.w)} 公尺，${D.pool.kind === 'lane' ? `水深 ${C.pool.depth} 公尺，` : ''}滿水總重約 ${n0(C.pool.hold)} 噸${C.roof.over ? (C.roof.best >= LIMITS.len[0] ? `（超過屋頂三成的上限，要縮到 ${n1(C.roof.best)} 公尺以內）` : '（超過屋頂三成的上限，這個大小的房子放不下）') : ''}。單戶能不能設置，要先問台中市都發局和自來水公司` : `屋頂：先不蓋泳池，梁柱照 ${n1(C.pool.lane)} 公尺單人泳道的重量預留`,
    `機房：${C.ai.name}，${C.ai.what}`, `裝潢：${S.name}，${C.grade.name}，${wan(C.fit)}${D.later.length ? `；${D.later.map((f) => (f === 'ai' ? '機房旁的工作室' : FLOORS[f].name)).join('、')}以後再裝` : ''}`,
    `存錢：現有 ${wan(D.money.have)}，${D.money.years} 年後買地，${monthly(C.save)}，到入住共 ${span(C.save.end)}（存款報酬每年 ${D.money.ret}%、價格每年漲 ${D.money.grow}%）`,
  ]; return L.join('\n');
}
// 舊存檔用現在的算法重算，數字不一樣就要說清楚。old 是存檔當時的摘要
export function recount(old, C) {
  const pick = (re) => re.exec(old || '')?.[1], was = pick(/總花費約 ([\d.,]+ [億萬])/), now = wan(C.total), plot = pick(/([\d.,]+) 坪，每坪/), lot = n1(C.lot.use), put = pick(/每月(?:要)?存 ([\d.,]+ [億萬])/), month = wan(C.save.month); if (!was || was === now) return '';
  return `你的設計沒變，是頁面的算法更新了。${plot && plot !== lot ? `要買的地改照容積率算，從 ${plot} 坪變成 ${lot} 坪。` : '單價和算法重新核對過。'}總花費從 ${was}變成 ${now}${put && C.save.month && put !== month ? `，每月要存的從 ${put}變成 ${month}` : ''}。`;
}
