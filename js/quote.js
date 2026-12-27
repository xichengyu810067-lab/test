// 估價那一站：按一下，房子從地基蓋到完工，錢一項一項跳出來。算好以後每一項都能單獨拿掉，也能換行情、換地點比比看，最後看住進去以後每個月要付多少。
import { estimate, elsewhere, TIER, TEA } from './estimate.js';
import { monthly } from './bill.js';
import { AS_OF, SOLD, SOURCES } from './prices.js';
import { BUILD } from './words.js';
import { emptyFloor, FLOOR_LIST, roomsIn } from './replan.js';
import { LEVEL, placeOf, serverFloors, onward } from './stations.js';
import { PLACES } from './places.js';
import { ITEMS, zh } from './catalog.js';
import { utilNow } from './util.js';
import { fact } from './numbers.js';
import { esc, n0, n1, wan, grand, head, sec, seg, row, btn } from './ui.js';

const r2 = (p) => (Math.round(p * 100) / 100).toLocaleString('en-US'), yuan = (p) => (p < 0.995 ? `${n0(p * 10000)} 元` : `${r2(p)} 萬`), cash = (v) => (v < 0.05 ? `${n0(v * 10000)} 元` : wan(v)), pay = (v) => (v >= 1e5 ? `${(v >= 1e6 ? n0 : n1)(v / 1e4)} 萬元` : `${n0(Math.round(v / 10) * 10)} 元`); // pay：每個月付的，單位是元
const PRICES = 3, how3 = (D) => `${D.level}.${AS_OF}.${PRICES}`; // PRICES：單價表改過就加一。how3：照哪一種行情、哪一版單價估的，一樣才拿來跟上次比
const sums = (l, f = (x) => x) => l.reduce((n, x) => n + f(x), 0), pct = (v, all) => (all > 0 ? Math.max(1.5, (100 * v) / all) : 0).toFixed(1), share = (v, all) => (all > 0 && v > 0 ? (v / all < 0.005 ? '&lt;1%' : `${n0((100 * v) / all)}%`) : '');
const how = (x) => x.say || (x.q === 1 ? `1 ${x.unit}` : `${n1(x.q)} ${x.unit} × ${yuan(x.p)}`), idOf = (id) => id.replace(/\./g, '_');
const flip = (id, on, name) => `<button id="sk-${idOf(id)}" class="flip" role="switch" aria-checked="${on}" aria-label="把${esc(name)}算進去" data-do="skip" data-v="${id}"><i></i></button>`;
const open = (ui, id) => !!ui.open?.[id];
// 一行。裡面還有細項的，名字那一格可以按開
function line(x, ui, tag = '') {
  const on = !x.off, more = x.sub?.length, id = `f-${idOf(x.id)}`, less = on && x.sub ? x.sub.filter((s) => s.off).length : 0, name = `<b>${tag || esc(x.n)}</b><small>${more ? `${more} 項${less ? `，拿掉 ${less} 項` : ''}` : how(x)}</small>`;
  return `<li${on ? '' : ' class="off"'}>${more ? `<button class="name" id="${id}" data-do="fold" data-v="${x.id}" aria-expanded="${open(ui, x.id)}">${name}</button>` : `<span class="name">${name}</span>`}<output>${cash(on ? x.v : x.full)}</output>${flip(x.id, on, x.n)}${more && open(ui, x.id) ? `<ul class="bill sub">${x.sub.map((s) => `<li${s.off || !on ? ' class="off"' : ''}><span class="name"><b>${esc(s.n)}</b><small>${how(s)}</small></span><output>${cash(s.v)}</output>${flip(s.id, on && !s.off, `${x.n}的${s.n}`)}</li>`).join('')}</ul>` : ''}${x.note && (!more || open(ui, x.id)) ? `<p class="soft">${x.note}</p>` : ''}</li>`;
}
const fold = (ui, id, name, v, top, all, body) => `<li><button class="group" id="g-${id}" data-do="fold" data-v="${id}" aria-expanded="${open(ui, id)}" style="--w:${pct(v, top)}%"><b>${name}</b><output>${wan(v)}</output><small>${share(v, all)}</small><i></i></button>${open(ui, id) ? body() : ''}</li>`;
const WAY = { land: ['land', '', '換地點'], house: ['all', 'size', '改房子大小'], skin: ['all', 'look', '改外牆'], lift: ['all', 'gear', '換電梯'], roof: [5, 'pool', '改屋頂'], util: ['util', 'power', '改水電'], gear: ['all', 'gear', '改設備'], fit: ['all', 'look', '改裝潢'], stuff: ['all', 'size', '挑一層改家具'], yard: ['yard', 'lot', '改院子'] };
function parts(D, ui, e) { // 按項目看，或按樓層看
  const wayTo = (id) => { const at = serverFloors(D)[0], w = id !== 'ai' ? WAY[id] : at ? [placeOf(D, at), 'server', '改機房'] : [placeOf(D, FLOOR_LIST.find((f) => D.items[f].some((i) => ITEMS[i.t].g === ITEMS.rack.g)) || 'ai'), 'items', '改這些設備']; return row(btn(`fix-${id}`, 'tip', w[0], w[2], false, ` data-at="${w[1]}"`)); }, called = (q) => `${q.n}${q.title ? ` ${esc(q.title)}` : ''}`;
  if (ui.by !== 'floor') { const top = Math.max(...e.groups.map((g) => g.v)); return `<ul class="bills">${e.groups.map((g) => fold(ui, g.id, g.n, g.v, top, e.total, () => `${g.note ? `<p class="soft">${g.note}</p>` : ''}<ul class="bill">${g.lines.map((x) => line(x, ui)).join('')}</ul>${wayTo(g.id)}`)).join('')}</ul>`; }
  const tall = e.floors.filter((q) => q.f != null && q.f < 6).reverse(), rows = [...tall, ...e.floors.filter((q) => q.f === 6), e.floors.at(-1)], top = Math.max(...rows.map((q) => q.v)), of = (f) => e.groups.flatMap((g) => g.lines.filter((x) => (x.f ?? null) === f).map((x) => [g, x]));
  return `<ul class="bills">${rows.map((q) => { const l = of(q.f), id = q.f == null ? 'fl-all' : `fl-${q.f}`; return l.length ? fold(ui, id, called(q), q.v, top, e.total, () => `<ul class="bill">${l.map(([g, x]) => line(x, ui, g.id === 'fit' ? '裝潢' : g.id === 'stuff' ? '擺的東西' : '')).join('')}</ul>${q.f == null ? '' : row(btn(`fix-${id}`, 'step', q.f, zh`去改${q.n}`))}`) : `<li><p class="none"><b>${called(q)}</b><small>${q.f > 4 ? '還沒放東西' : '還空著，只算到水泥和基本設備'}</small></p></li>`; }).join('')}</ul>`;
}
const bare = (D) => FLOOR_LIST.filter((f) => emptyFloor(D, f) && !Object.keys(D.paint[f] || {}).length).map((f) => placeOf(D, f)).sort(), blank = (l) => (l.length > 4 ? '五層都還空著，只算到水泥和基本設備。' : zh`${l.map((i) => LEVEL[i]).join('、')}還空著，只算到水泥和基本設備。`);
function waiting(D, C, ui) { // 還沒算
  const e = bare(D), n = sums(Object.values(D.items), (l) => l.length), rooms = roomsIn(D).filter(({ r }) => !['pipe', 'hall', 'empty', 'power', 'entry'].includes(r.u)).length, say = `按下去，就照 ${AS_OF}的行情，從打地基到種樹，一項一項算。`;
  return `${head(ui, '夢中情房要多少錢', D.area ? `要蓋在${PLACES[D.area].n}。${say}` : say)}
    <section><div class="sum four">${fact('蓋起來', `${n0(C.floors)} 坪`)}${fact('房間', `${rooms} 間`)}${fact('家具和設備', `${n} 件`)}${fact('機櫃', `${C.racks} 櫃`)}</div>
      ${D.area ? '' : `<p class="soft">還沒選地點，土地會先空著。</p>`}${e.length ? `<p class="soft">${blank(e)}</p>` : ''}
      ${row(btn('tally', 'tally', '', '開始估價', true), btn('atonce', 'atonce', '', '直接看結果'), !D.area && btn('pickarea', 'go', 'land', '先選地點'), e.length && btn('fill', 'go', e[0], `先去設計 ${LEVEL[e[0]]}`))}</section>${onward(D, ui)}`;
}
const counting = (D, C, ui) => `${head(ui, '開工了')}<section class="tote"><b class="price" data-out="grand" aria-live="off"></b><p><b data-out="step"></b></p><p class="soft" data-out="stepnote"></p>${row(btn('atonce', 'atonce', '', '直接看結果'))}</section>
    <ul class="tally" id="tallies">${ui.bill.groups.map((g) => `<li data-g="${g.id}"><span>${g.n}</span><output data-out="sum:${g.id}" aria-live="off"></output></li>`).join('')}</ul>`;

// 住進去以後每個月要付的。電費照台電的價目表，每一種算法都算一次，挑最省的
function living(D, C, M, e) {
  const each = M.kwh > 1 ? M.rows[0][3] / M.kwh : 0, win = M.total < 0, got = (v) => (v < 0 ? `賺 ${pay(-v)}` : pay(v)); return sec(win ? '住進去以後，每個月還會賺' : '住進去以後，每個月要付', `<div class="sum">${fact('每個月大約', got(M.total))}${fact('一年', got(M.total * 12))}</div>
    <ul class="bill dues">${M.rows.map(([id, n, note, v]) => `<li data-due="${id}"><span class="name"><b>${n}</b><small>${note}</small></span><output>${got(v)}</output></li>`).join('')}</ul>
    <p class="soft">${e.off > 0.004 ? '上面先不算的那幾項，這裡還是當作有在用。' : ''}電費用台電的「${M.plan.n}」來算，${M.plan.pick ? '在你選的接法裡，它最省' : '這棟用它最省'}${each > 0.05 ? `，平均一度 ${n1(each)} 元` : ''}。${M.plan.own ? '太陽能的電先留給自己用，多的才賣。' : C.sun ? '太陽能的電全部賣給台電，比自己用划算。' : ''}${M.sip > 0.5 ? `停電的時候，發電機一個小時會喝掉 ${n0(M.sip)} 元的柴油。` : ''}</p>${row(btn('to-watts', 'tip', 'util', '看電用在哪裡', false, ' data-at="use"'))}`);
}
function result(D, C, ui) {
  const e = ui.bill, big = [...e.groups].sort((a, b) => b.v - a.v)[0], away = e.off > 0.004, none = e.total < 0.005, others = elsewhere(D, C, e), flat = !!D.skip.land, size = (a) => (flat ? a.land : a.v), top = Math.max(...others.map(size)), gap = ui.before != null && ui.from === how3(D) && Math.abs(ui.before - e.total) >= 1 ? e.total - ui.before : 0, empty = bare(D), M = monthly(D, C);
  return `${head(ui, '這棟夢中情房<wbr>大約')}
    <section class="tote"><b class="price" data-out="grand" aria-live="off"></b><p>便宜抓 ${wan(ui.edge[0])}，貴一點 ${wan(ui.edge[1])}。${e.none ? '還沒算土地。' : ''}</p>
      ${seg('tier', 'tier', Object.entries(TIER), D.level, '照哪一種行情算')}
      ${away ? `<p class="flag">有幾項先不算，少了 ${cash(e.off)}。</p>${row(btn('unskip', 'unskip', '', '全部算回來'))}` : gap ? `<p class="soft">比上次估價${gap > 0 ? '多' : '少'} ${wan(Math.abs(gap))}。</p>` : ''}
      <p class="soft">${none ? '全部先不算了，打開一項看看。' : `最花錢的是${big.n}，佔 ${share(big.v, e.total)}。平均一坪 ${wan(e.total / C.floors)}，等於 ${n0(e.total / TEA)} 萬杯珍奶。`}住進去以後，每個月${M.total < 0 ? `還會賺 ${pay(-M.total)}` : `還要付 ${pay(M.total)}`}。</p>
      ${e.none ? row(btn('pickarea', 'go', 'land', '去選地點', true)) : ''}</section>
    ${sec('錢花在哪裡', `${seg('by', 'by', [['kind', '按項目'], ['floor', '按樓層']], ui.by || 'kind', '怎麼看')}${parts(D, ui, e)}`, `點開一類，看得到怎麼算的。關掉右邊的開關，那一項就先不算。${empty.length ? blank(empty) : ''}`)}
    ${living(D, C, M, e)}
    ${sec('搬到別的地方差多少', `<ul class="rank">${others.map((a) => { const d = a.v - e.total, on = D.area === a.id; return `<li><button id="mv-${a.id}" data-do="area" data-v="${a.id}" aria-pressed="${on}" style="--w:${pct(size(a), top)}%"><b>${a.n}</b><output>${wan(size(a))}</output><small>${on ? '現在選這裡' : flat ? '只算土地' : e.none ? `土地 ${wan(a.land)}` : `${d < 0 ? '少' : '多'} ${wan(Math.abs(d))}`}</small><i></i></button></li>`; }).join('')}</ul>`, flat ? '土地先不算，這裡只比土地。點一個就搬過去。' : '房子一樣，只換地點。點一個就搬過去。')}
    ${sec('真的有人賣過的五樓電梯透天', `<ul class="sold">${SOLD.map((s) => { const [y, m] = s.when.split('-'); return `<li><b>${s.n}</b><output>${wan(s.v)}</output><small>${y} 年 ${+m} 月，地 ${s.land} 坪、建物 ${s.floor} 坪</small></li>`; }).join('')}</ul>`, `可以拿來比比看。${C.pool.area || C.racks ? `它們沒有${[C.pool.area ? '屋頂泳池' : '', C.racks ? '機房' : ''].filter(Boolean).join('和')}，也沒有你這一屋子的家具。` : ''}`)}
    ${sec('這些價錢哪裡來的', `<p class="soft">${AS_OF}查的。土地看實價登錄，電費、水費、瓦斯費看官方的價目表，其他看公開報價，抓中間的價錢。屋頂泳池、機房改裝、水冷主機、大台的發電機和高壓電很少人公開報價，是拿零件和工錢湊出來的，誤差會比較大。</p>${SOURCES.length ? `${row(btn('src', 'fold', 'src', open(ui, 'src') ? '收起來源' : '看來源', false, ` aria-expanded="${open(ui, 'src')}"`))}${open(ui, 'src') ? SOURCES.map(([g, l]) => `<h4>${g}</h4><ul class="src">${l.map(([t, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join('')}</ul>`).join('') : ''}` : ''}`)}
    ${sec('帶走這張估價單', `${row(btn('copy', 'copy', '', '複製房子介紹'), btn('again', 'tally', '', '再蓋一次給我看'))}<textarea id="plain" rows="8" readonly hidden aria-label="房子介紹"></textarea>`, '介紹裡會附上總價，可以貼給朋友看。')}${onward(D, ui)}`;
}
export const quotePanel = (D, C, ui) => (ui.show ? counting : ui.bill ? result : waiting)(D, C, ui);

// ---------- 按鈕和跳錢的動畫 ----------
// 主體照 3D 的進度走；進到屋裡以後，有的才排進來，一樣接一樣：[哪一類, 幾秒, 在做什麼, 一句話]
const SHELL = { land: [0, 1], house: [0.7, 4.6], roof: [4.3, 5.5], skin: [5.4, 6.3], lift: [6.1, 6.7] }, LATE = [['fit', 1.3, '裝潢每一層', '木工、油漆、磁磚輪流進場，便當也很忙。'], ['util', 1.1, { pipe: '接水電瓦斯', tank: '接水電瓦斯', none: '接水電' }, { pipe: '路邊挖一條溝，水管、瓦斯管和電線一起埋進去。', tank: '路邊挖一條溝，水管和電線埋進去，瓦斯一桶一桶搬進來。', none: '路邊挖一條溝，水管和電線一起埋進去。' }], ['gear', 0.8, '裝冷氣和設備', '冷氣一開，工地馬上變成家。'], ['stuff', 1.2, '搬家具', '電梯今天來回最多趟。'], ['ai', 1.6, '機櫃進場', '最重的一批壓軸。'], ['yard', 1.4, '整理院子', '鋪地、種樹，最後把圍牆和門裝好。']], ease = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
const plan = (ids) => { const at = {}; for (const id of ids) if (SHELL[id]) at[id] = SHELL[id]; let t = 6.9; for (const [id, long] of LATE) if (ids.includes(id)) { at[id] = [t, t + long]; t += long - 0.1; } return at; };
export function teller(app) { // app：{ D(), C(), ui, change, toast, draw, still, days, keepDays, refresh, sync }
  const { ui, days } = app; let raf = 0, glide = 0; ui.open ||= {};
  const know = () => days.bill != null && !!days.how?.endsWith(how3({ level: '' })), // 單價表換過，之前記的就不算，重新蓋一次給你看
     now = () => estimate(app.D(), app.C()), say = (t) => { document.getElementById('said').textContent = t; };
  const retell = () => { if (ui.bill) say(`總價大約 ${grand(ui.bill.total)}`); }; // 開關按下去以後，把新的總價唸出來
  const halt = () => { cancelAnimationFrame(raf); cancelAnimationFrame(glide); raf = glide = 0; ui.count = null; ui.sums = null; ui.now3 = null; ui.got = null; };
  function slide(from) { // 數字從上一個金額跳到新的
    cancelAnimationFrame(glide); glide = 0; const to = ui.bill?.total; if (to == null || from == null || app.still() || Math.abs(from - to) < 0.5) { ui.count = null; return; } const t0 = performance.now(); ui.count = from;
    const step = (t) => { const k = ease((t - t0) / 700); ui.count = from + (to - from) * k; if (k >= 1) { ui.count = null; glide = 0; } else glide = requestAnimationFrame(step); app.refresh(); }; glide = requestAnimationFrame(step);
  }
  const keep = () => { days.bill = ui.bill.total; days.how = how3(app.D()); app.keepDays(); };
  function done(first) { halt(); ui.show = false; ui.k = 1; keep(); app.draw({ top: true }); if (first) say(`算好了，大約 ${grand(ui.bill.total)}。`); }
  function roll() {
    halt(); ui.bill = now(); if (app.still()) return done(true); const when = plan(ui.bill.groups.map((g) => g.id)), last3 = Math.max(6.9, ...Object.values(when).map((w) => w[1])), kind = app.D().pool.kind, pickOne = (x) => (typeof x === 'string' ? x : x[kind]), fuel = utilNow(app.D()).gas, by = (x) => (typeof x === 'string' ? x : x[fuel]); ui.show = true; ui.k = 0; ui.sums = {}; ui.count = 0; app.draw({ top: true }); let t = 0, last = performance.now();
    const step = (at) => {
      if (!ui.show) return; t += Math.min(0.1, (at - last) / 1000); last = at; ui.k = when.yard && t > when.yard[0] ? 1 + Math.min(1, (t - when.yard[0]) / 1.1) : Math.min(1, Math.max(0, (t - 0.4) / 6.4)); let all = 0; for (const g of ui.bill.groups) { const [a, b] = when[g.id], v = g.v * ease((t - a) / (b - a)); ui.sums[g.id] = v; all += v; } ui.count = all; // k 超過 1：房子好了，院子慢慢長出來
      ui.got = Object.fromEntries(['util', 'gear', 'stuff', 'ai'].map((id) => { const w = when[id]; return [id, !w ? +(t > 6.9) : Math.round(Math.min(1, Math.max(0, (t - w[0]) / (w[1] - w[0] - 0.15))) * 50) / 50]; })); // 講到哪一樣，哪一樣就進場
      const b = BUILD.findLast((x) => ui.k >= x.k), i = LATE.findLast(([id]) => when[id] && t >= when[id][0]); ui.now3 = ui.k < 1 || !i ? { name: pickOne(b.name), note: pickOne(b.note) } : t > last3 ? { name: '交屋', note: '鑰匙給你，錢也算好了。' } : i[0] === 'ai' && !app.C().racks ? { name: '搬備用電源', note: '電池很重，師傅先喘口氣。' } : { name: by(i[2]), note: by(i[3]) };
      for (const li of document.querySelectorAll('#tallies li')) { const on = t >= when[li.dataset.g][0]; if (on && !li.classList.contains('on')) { li.classList.add('on'); li.scrollIntoView({ block: 'nearest' }); } } app.refresh(); app.sync(); if (t >= last3 + 0.7) return done(true); raf = requestAnimationFrame(step);
    }; raf = requestAnimationFrame(step);
  }
  return {
    known: know, line: () => { const D = app.D(), e = ui.bill || now(), due = monthly(D, app.C()).total; return `估價：大約 ${grand(e.total)}（${AS_OF}行情，${TIER[D.level]}${e.none ? '，還沒算土地' : ''}${e.off > 0.004 ? `，有幾項先不算，少了 ${cash(e.off)}` : ''}）\n住進去以後：水電、瓦斯、網路和保養，每個月大約${due < 0 ? `還會賺 ${pay(-due)}` : ` ${pay(due)}`}`; },
    reckon() { if (ui.show) return; if (!ui.bill && !know()) return; const was = ui.count ?? ui.bill?.total; ui.bill = now(); ui.edge = ['low', 'high'].map((t) => estimate(app.D(), app.C(), t, ui.bill.M).total); if (was != null && Math.abs(was - ui.bill.total) >= 0.5) slide(was); },
    enter() { ui.show = false; ui.k = 1; ui.bill = null; if (!know()) return; ui.before = days.bill; ui.from = days.how; ui.bill = now(); keep(); ui.count = null; if (!app.still() && Math.abs(ui.bill.total - ui.before) >= 0.5) ui.bill = { ...ui.bill, total: ui.before }; },
    leave() { halt(); ui.show = false; ui.k = 1; if (ui.bill) keep(); ui.bill = null; ui.before = null; },
    acts: {
      tally: () => roll(), atonce: () => { ui.bill = now(); done(true); }, by: (v) => { ui.by = v; app.draw(); }, fold: (v) => { ui.open[v] = !ui.open[v]; app.draw({ free: true }); },
      tier: (v) => { app.change((D) => { D.level = v; }); retell(); }, unskip: () => { app.change((D) => { D.skip = {}; }); retell(); },
      skip: (v) => { app.change((D) => { const s = { ...D.skip }, up = ui.bill?.groups.flatMap((g) => g.lines).find((x) => x.sub?.some((q) => q.id === v)); if (up && s[up.id]) { delete s[up.id]; for (const q of up.sub) if (q.id !== v) s[q.id] = true; delete s[v]; } else if (s[v]) delete s[v]; else s[v] = true; D.skip = s; }); retell(); }, // 整行關掉的時候打開裡面一項：只有那一項算進去
    },
  };
}
