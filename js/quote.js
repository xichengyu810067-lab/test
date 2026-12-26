// 估價那一站：按一下，房子從地基蓋到完工，錢一項一項跳出來。算好以後每一項都能單獨拿掉，也能換行情、換地點比比看。
import { estimate, bill, elsewhere, TIER, TEA } from './estimate.js';
import { AS_OF, SOLD, SOURCES } from './prices.js';
import { BUILD } from './words.js';
import { emptyFloor, FLOOR_LIST, roomsIn } from './replan.js';
import { LEVEL, placeOf, serverFloors, onward } from './stations.js';
import { PLACES } from './places.js';
import { fact } from './numbers.js';
import { esc, n0, n1, wan, head, sec, seg, row, btn } from './ui.js';

const yuan = (p) => (p < 0.995 ? `${n0(p * 10000)} 元` : `${n1(p)} 萬`), sums = (l) => l.reduce((n, x) => n + x, 0), pct = (v, all) => (all > 0 ? Math.max(1.5, (100 * v) / all) : 0).toFixed(1);
const how = (x) => x.say || (x.q === 1 ? `1 ${x.unit}` : `${n1(x.q)} ${x.unit} × ${yuan(x.p)}`), idOf = (id) => id.replace(/\./g, '_');
const flip = (id, on, name) => `<button id="sk-${idOf(id)}" class="flip" role="switch" aria-checked="${on}" aria-label="把${esc(name)}算進去" data-do="skip" data-v="${id}"><i></i></button>`;
const open = (ui, id) => !!ui.open?.[id];
// 一行。裡面還有細項的，名字那一格可以按開
function line(x, ui, tag = '') {
  const on = !x.off, more = x.sub?.length, id = `f-${idOf(x.id)}`, name = `<b>${tag || esc(x.n)}</b><small>${more ? `${x.sub.length} 項${on && x.sub.some((s) => s.off) ? `，拿掉 ${x.sub.filter((s) => s.off).length} 項` : ''}` : how(x)}</small>`;
  return `<li${on ? '' : ' class="off"'}>${more ? `<button class="name" id="${id}" data-do="fold" data-v="${x.id}" aria-expanded="${open(ui, x.id)}">${name}</button>` : `<span class="name">${name}</span>`}<output>${wan(on ? x.v : x.full)}</output>${flip(x.id, on, x.n)}${more && open(ui, x.id) ? `<ul class="bill sub">${x.sub.map((s) => `<li${s.off || !on ? ' class="off"' : ''}><span class="name"><b>${esc(s.n)}</b><small>${how(s)}</small></span><output>${wan(s.v)}</output>${flip(s.id, !s.off, `${x.n}的${s.n}`)}</li>`).join('')}</ul>` : ''}${x.note ? `<p class="soft">${x.note}</p>` : ''}</li>`;
}
const fold = (ui, id, name, v, top, all, body) => `<li><button class="group" id="g-${id}" data-do="fold" data-v="${id}" aria-expanded="${open(ui, id)}" style="--w:${pct(v, top)}%"><b>${name}</b><output>${wan(v)}</output><small>${all > 0 ? `${n0((100 * v) / all)}%` : ''}</small><i></i></button>${open(ui, id) ? body() : ''}</li>`;
const WAY = { land: ['land', '', '換地點'], house: ['all', 'size', '改房子大小'], skin: ['all', 'look', '改外牆'], lift: ['all', 'gear', '換電梯'], roof: [5, 'pool', '改屋頂'], gear: ['all', 'gear', '改設備'], fit: ['all', 'look', '改裝潢'], stuff: ['all', 'size', '挑一層改家具'] };
function parts(D, ui, e) { // 按項目看，或按樓層看
  const wayTo = (id) => { const w = id === 'ai' ? [placeOf(D, serverFloors(D)[0] || 'ai'), 'server', '改機房'] : WAY[id]; return row(btn(`fix-${id}`, 'tip', w[0], w[2], false, ` data-at="${w[1]}"`)); };
  if (ui.by !== 'floor') { const top = Math.max(...e.groups.map((g) => g.v)); return `<ul class="bills">${e.groups.map((g) => fold(ui, g.id, g.n, g.v, top, e.total, () => `<ul class="bill">${g.lines.map((x) => line(x, ui)).join('')}</ul>${wayTo(g.id)}`)).join('')}</ul>`; }
  const rows = [...e.floors.filter((q) => q.f != null).reverse(), e.floors.at(-1)], top = Math.max(...rows.map((q) => q.v)), of = (f) => e.groups.flatMap((g) => g.lines.filter((x) => (x.f ?? null) === f).map((x) => [g, x]));
  return `<ul class="bills">${rows.map((q) => { const l = of(q.f), id = q.f == null ? 'fl-all' : `fl-${q.f}`; return l.length ? fold(ui, id, `${q.n}${q.title ? ` ${esc(q.title)}` : ''}`, q.v, top, e.total, () => `<ul class="bill">${l.map(([g, x]) => line(x, ui, g.id === 'fit' ? '裝潢' : g.id === 'stuff' ? '家具家電' : '')).join('')}</ul>${q.f == null ? '' : row(btn(`fix-${id}`, 'step', q.f, `去改 ${q.n}`))}`) : `<li><p class="none"><b>${q.n}${q.title ? ` ${esc(q.title)}` : ''}</b><small>${q.f === 5 ? '還沒放東西' : '還空著，只算到水泥'}</small></p></li>`; }).join('')}</ul>`;
}
const bare = (D) => FLOOR_LIST.filter((f) => emptyFloor(D, f)).map((f) => placeOf(D, f)).sort();
function waiting(D, C, ui) { // 還沒算
  const e = bare(D), n = sums(Object.values(D.items).map((l) => l.length)), rooms = roomsIn(D).filter(({ r }) => !['pipe', 'hall', 'empty', 'power', 'entry'].includes(r.u)).length;
  return `${head(ui, '夢中情房要多少錢', D.area ? `要蓋在${PLACES[D.area].n}。按下去，就照 ${AS_OF}的行情，從打地基開始一項一項算。` : `按下去，就照 ${AS_OF}的行情，從打地基開始一項一項算。`)}
    <section><div class="sum four">${fact('蓋起來', `${n0(C.floors)} 坪`)}${fact('房間', `${rooms} 間`)}${fact('家具和設備', `${n} 件`)}${fact('機櫃', `${C.racks} 櫃`)}</div>
      ${D.area ? '' : `<p class="soft">還沒選地點，土地會先空著。</p>`}${e.length ? `<p class="soft">${e.map((i) => LEVEL[i]).join('、')}還空著，只會算到水泥。</p>` : ''}
      ${row(btn('tally', 'tally', '', '開始估價', true), btn('atonce', 'atonce', '', '直接看結果'), !D.area && btn('pickarea', 'go', 'land', '先選地點'), e.length && btn('fill', 'go', e[0], `先去設計 ${LEVEL[e[0]]}`))}</section>${onward(D, ui)}`;
}
const counting = (D, C, ui) => `${head(ui, '開工了')}<section class="tote"><b class="price" data-out="total" aria-live="off"></b><p><b data-out="step"></b></p><p class="soft" data-out="stepnote"></p></section>
    <ul class="tally" id="tallies">${ui.bill.groups.map((g) => `<li data-g="${g.id}"><span>${g.n}</span><output data-out="sum:${g.id}" aria-live="off"></output></li>`).join('')}</ul>${row(btn('atonce', 'atonce', '', '直接看結果'))}`;

function result(D, C, ui) {
  const e = ui.bill, big = [...e.groups].sort((a, b) => b.v - a.v)[0], away = Object.keys(D.skip).length && e.off > 0.5, b = bill(D, C), eat = [...b.list].sort((p, q) => q[1] - p[1])[0], others = elsewhere(D, C, e), top = Math.max(...others.map((a) => a.v)), gap = ui.before != null && Math.abs(ui.before - e.total) >= 1 ? e.total - ui.before : 0, empty = bare(D);
  return `${head(ui, '這棟夢中情房，大約')}
    <section class="tote"><b class="price" data-out="total" aria-live="off"></b><p>便宜抓 ${wan(ui.edge[0])}，貴一點 ${wan(ui.edge[1])}。${e.none ? '還沒算土地。' : ''}</p>
      ${seg('tier', 'tier', Object.entries(TIER), D.level, '照哪一種行情算')}
      ${away ? `<p class="flag">有幾項先不算，少了 ${wan(e.off)}。</p>${row(btn('unskip', 'unskip', '', '全部算回來'))}` : gap ? `<p class="soft">比上次估價${gap > 0 ? '多' : '少'} ${wan(Math.abs(gap))}。</p>` : ''}
      <p class="soft">最花錢的是${big.n}，占 ${n0((100 * big.v) / e.total)}%。平均一坪 ${wan(e.total / C.floors)}，等於 ${n0(e.total / TEA)} 萬杯珍奶。</p>
      ${e.none ? row(btn('pickarea', 'go', 'land', '去選地點', true)) : ''}</section>
    ${sec('錢花在哪裡', `${seg('by', 'by', [['kind', '按項目'], ['floor', '按樓層']], ui.by || 'kind', '怎麼看')}${parts(D, ui, e)}`, `點開可以看怎麼算的。右邊的開關關掉，那一項就先不算。${empty.length ? `${empty.map((i) => LEVEL[i]).join('、')}還空著，只算到水泥。` : ''}`)}
    ${sec('搬到別的地方差多少', `<ul class="rank">${others.map((a) => { const d = a.v - e.total, on = D.area === a.id; return `<li><button id="mv-${a.id}" data-do="area" data-v="${a.id}" aria-pressed="${on}" style="--w:${pct(a.v, top)}%"><b>${a.n}</b><output>${wan(a.v)}</output><small>${on ? '現在選這裡' : e.none ? `土地 ${wan(a.land)}` : `${d < 0 ? '少' : '多'} ${wan(Math.abs(d))}`}</small><i></i></button></li>`; }).join('')}</ul>`, '房子一樣，只換地點。點一個就搬過去。')}
    ${sec('住進去以後的電費', `<div class="sum">${fact('每個月大約', `${n0(b.yuan)} 元`)}${fact('用電', `${n0(b.use)} 度`)}</div><p class="soft">${eat[0]}吃最多，占 ${n0((100 * eat[1]) / b.use)}%。${b.homes >= 1.5 ? `整棟用掉大約 ${n0(b.homes)} 戶人家的電。` : '跟一般家庭差不多。'}</p>`)}
    ${sec('真的有人賣過的五樓電梯透天', `<ul class="sold">${SOLD.map((s) => { const [y, m] = s.when.split('-'); return `<li><b>${s.n}</b><output>${wan(s.v)}</output><small>${y} 年 ${+m} 月，地 ${s.land} 坪、建物 ${s.floor} 坪</small></li>`; }).join('')}</ul>`, `可以拿來比比看。${C.pool.area || C.racks ? `它們沒有${[C.pool.area ? '屋頂泳池' : '', C.racks ? '機房' : ''].filter(Boolean).join('和')}，也沒有你這一屋子的家具。` : ''}`)}
    ${sec('這些價錢哪裡來的', `<p class="soft">${AS_OF}查的。土地看實價登錄，蓋房子、裝潢和設備看公開報價，抓中間的價錢。屋頂泳池和機房改裝很少人公開報價，是拿零件和工錢湊出來的，誤差會比較大。</p>${SOURCES.length ? `${row(btn('src', 'fold', 'src', open(ui, 'src') ? '收起來源' : '看來源', false, ` aria-expanded="${open(ui, 'src')}"`))}${open(ui, 'src') ? SOURCES.map(([g, l]) => `<h4>${g}</h4><ul class="src">${l.map(([t, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join('')}</ul>`).join('') : ''}` : ''}`)}
    ${sec('帶走這張估價單', `${row(btn('copy', 'copy', '', '複製房子介紹'), btn('again', 'tally', '', '再蓋一次給我看'))}<textarea id="plain" rows="8" readonly hidden aria-label="房子介紹"></textarea>`, '介紹裡會附上總價，可以貼給朋友看。')}${onward(D, ui)}`;
}
export const quotePanel = (D, C, ui) => (ui.show ? counting : ui.bill ? result : waiting)(D, C, ui);

// ---------- 按鈕和跳錢的動畫 ----------
const WHEN = { land: [0, 1], house: [0.7, 4.6], roof: [4.3, 5.5], skin: [5.4, 6.3], lift: [6.1, 6.7], fit: [6.9, 8.2], gear: [8.1, 8.8], stuff: [8.7, 9.9], ai: [9.9, 11.5] }, INDOOR = [[8.1, '裝潢每一層', '木工、油漆、磁磚輪流進場，便當也很忙。'], [8.7, '裝冷氣和設備', '冷氣一開，工地馬上變成家。'], [9.9, '搬家具', '電梯今天來回最多趟。'], [99, '機櫃進場', '最重的一批壓軸。']], ease = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
export function teller(app) { // app：{ D(), C(), ui, change, toast, draw, still, days, keepDays, refresh, sync }
  const { ui, days } = app; let raf = 0, glide = 0; ui.open ||= {};
  const know = () => days.bill != null, now = () => estimate(app.D(), app.C()), say = (t) => { document.getElementById('said').textContent = t; };
  const halt = () => { cancelAnimationFrame(raf); cancelAnimationFrame(glide); raf = glide = 0; ui.count = null; ui.sums = null; ui.now3 = null; };
  function slide(from) { // 數字從上一個金額跳到新的
    cancelAnimationFrame(glide); glide = 0; const to = ui.bill?.total; if (to == null || from == null || app.still() || Math.abs(from - to) < 0.5) { ui.count = null; return; } const t0 = performance.now(); ui.count = from;
    const step = (t) => { const k = ease((t - t0) / 700); ui.count = from + (to - from) * k; if (k >= 1) { ui.count = null; glide = 0; } else glide = requestAnimationFrame(step); app.refresh(); }; glide = requestAnimationFrame(step);
  }
  function done(first) { halt(); ui.show = false; ui.k = 1; days.bill = ui.bill.total; app.keepDays(); app.draw({ top: true }); if (first) say(`算好了，大約 ${wan(ui.bill.total)}。`); }
  function roll() {
    halt(); ui.bill = now(); if (app.still()) return done(true); const ids = ui.bill.groups.map((g) => g.id), end = Math.max(6.9, ...ids.map((id) => WHEN[id][1])) + 0.7, kind = app.D().pool.kind, pickOne = (x) => (typeof x === 'string' ? x : x[kind]); ui.show = true; ui.k = 0; ui.sums = {}; ui.count = 0; app.draw({ top: true }); let t = 0, last = performance.now();
    const step = (at) => {
      if (!ui.show) return; t += Math.min(0.1, (at - last) / 1000); last = at; ui.k = Math.min(1, Math.max(0, (t - 0.4) / 6.4)); let all = 0; for (const g of ui.bill.groups) { const [a, b] = WHEN[g.id], v = g.v * ease((t - a) / (b - a)); ui.sums[g.id] = v; all += v; } ui.count = all;
      const b = BUILD.findLast((x) => ui.k >= x.k), i = INDOOR.find((x) => t < x[0]); ui.now3 = ui.k < 1 ? { name: pickOne(b.name), note: pickOne(b.note) } : t > (WHEN[ids.at(-1)]?.[1] ?? 0) ? { name: '交屋', note: '鑰匙給你，錢也算好了。' } : { name: i[1], note: i[2] };
      for (const li of document.querySelectorAll('#tallies li')) li.classList.toggle('on', t >= WHEN[li.dataset.g][0]); app.refresh(); app.sync(); if (t >= end) return done(true); raf = requestAnimationFrame(step);
    }; raf = requestAnimationFrame(step);
  }
  return {
    known: know, line: () => { const D = app.D(), e = ui.bill || now(); return `估價：大約 ${wan(e.total)}（${AS_OF}行情，${TIER[D.level]}${e.none ? '，還沒算土地' : ''}）`; },
    reckon() { if (ui.show) return; if (!ui.bill && !know()) return; const was = ui.count ?? ui.bill?.total; ui.bill = now(); ui.edge = ['low', 'high'].map((t) => estimate(app.D(), app.C(), t, ui.bill.M).total); if (was != null && Math.abs(was - ui.bill.total) >= 0.5) slide(was); },
    enter() { ui.show = false; ui.k = 1; ui.bill = null; if (!know()) return; ui.before = days.bill; ui.bill = now(); const to = ui.bill.total; ui.count = null; if (!app.still() && Math.abs(to - days.bill) >= 0.5) { ui.bill = { ...ui.bill, total: days.bill }; } },
    leave() { halt(); ui.show = false; ui.k = 1; if (ui.bill) { days.bill = ui.bill.total; app.keepDays(); } ui.bill = null; ui.before = null; },
    acts: {
      tally: () => roll(), atonce: () => { ui.bill = now(); done(true); }, by: (v) => { ui.by = v; app.draw(); }, fold: (v) => { ui.open[v] = !ui.open[v]; app.draw({ free: true }); },
      tier: (v) => { app.change((D) => { D.level = v; }); }, unskip: () => { app.change((D) => { D.skip = {}; }); },
      skip: (v) => { app.change((D) => { const s = { ...D.skip }; if (s[v]) delete s[v]; else s[v] = true; D.skip = s; }); },
    },
  };
}
