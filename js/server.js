// 機房那一頁：一櫃一櫃加、每一櫃裝什麼、夠不夠冷、停電撐多久。也管屋頂的熱泵。
import { ITEMS, RACKS, PUMPS, INSIDE, kin, gapTo, zh } from './catalog.js';
import { lay, roomName, areaIn } from './rooms.js';
import { frameOf, PING } from './plan.js';
import { home, FLOOR_LIST } from './replan.js';
import { seat, line } from './arrange.js';
import { enough } from './sim.js';
import { addRoof, fresh } from './design.js';
import { keyOf } from './stations.js';
import { fact } from './numbers.js';
import { ledger, blackout } from './use.js';
import { esc, n0, n1, sec, few, row, btn, stepper, counts } from './ui.js';

const KIT = [['crac', '吹冷風，一台壓得住 14 千瓦'], ['cdu', '冷水直接流過機器，一台壓得住 150 千瓦'], ['ups', '停電先頂幾分鐘，燈還會亮'], ['battery', '存 10 度電，放久一點'], ['gas', '著火時噴氣體，不會淋濕機器'], ['panel', '電從這裡分出去']], WIDE = ['ups', 'battery', 'panel'], MANY = 60, NICK = { rack: '八卡', rackx: '旗艦', rackf: '滿載', rack4: '四卡', rackm: '桌上型', rackd: '硬碟', rackn: '網路', rack0: '空櫃' };
// 這一層有機櫃或空調的房間；是機房但還沒放東西的也算。sp 是同一個空間（沒有牆隔開的算同一間）
export function spaces(D, C, f) {
  const lo = lay(f, C.fr), at = (id) => lo.all.find((r) => r.id === id), out = C.rooms.filter((q) => q.floor === f && at(q.id)).map((q) => ({ ...q, r: at(q.id) }));
  for (const r of lo.all) if (r.u === 'server' && !out.some((q) => q.r.sp === r.sp)) out.push({ floor: f, id: r.id, u: 'server', racks: 0, kw: 0, cracs: 0, cool: 0, temp: 24, more: [], give: 0, r }); return out.sort((a, b) => (b.u === 'server') - (a.u === 'server') || a.r.a - b.r.a).map((q) => ({ ...q, items: D.items[f].filter((i) => home(lo, i).sp === q.r.sp) }));
}
export const spaceNow = (D, C, ui, f) => { const l = spaces(D, C, f); return l.find((q) => q.id === ui.room) || l[0] || null; };
const some = (list) => [...new Set(list)].map((t) => `${list.filter((x) => x === t).length} 台${ITEMS[t].n}`).join('加 '), kwOf = (v) => `${v >= 100 ? n0(v) : n1(v)} 千瓦`;
const longer = (m) => (m === Infinity ? '' : m >= 90 ? `${n1(m / 60)} 小時` : `${m < 10 ? n1(m) : n0(m)} 分鐘`);

function feel(q) { // 熱不熱，用一句話說
  if (!q.racks) return '還沒有機櫃。按加號，就放一櫃進去。'; if (!q.more.length) return `室溫 ${q.temp} 度，${q.cracs ? '涼涼的，機器很舒服。' : '普通冷氣就壓得住。'}`;
  return `室溫會到 ${q.temp} 度，${q.temp > 48 ? '可以烤吐司了。' : '機器會熱到自己關機。'}再加 ${some(q.more)}就好。`;
}
export function serverTab(D, C, ui, f) {
  const l = spaces(D, C, f), q = l.find((x) => x.id === ui.room) || l[0]; if (!q) return '<p>這層的機櫃都搬走了。</p>';
  const count = (t) => (WIDE.includes(t) ? FLOOR_LIST.flatMap((k) => D.items[k]) : q.items).filter((i) => i.t === t).length, full = q.items.length >= MANY || !seat(f, C.fr, D.items[f], 'rack', q.id), racks = q.items.filter((i) => kin(i.t) === 'rack').sort((a, b) => a.z - b.z || a.x - b.x), name = esc(roomName(q.r)), B = blackout(D, C, ledger(D, C)), rest = C.racks - q.racks;
  return `${l.length > 1 ? few('sp', 'space', l.map((x, k) => [x.id, `${esc(roomName(x.r))}${l.filter((y) => roomName(y.r) === roomName(x.r)).length > 1 ? ` ${k + 1}` : ''}<small>${x.racks} 櫃</small>`]), q.id, '哪一間機房') : ''}
    <section><h3>${name}　${n1(areaIn(q.r) / PING)} 坪</h3><p class="${q.more.length ? 'flag' : 'soft'}">${feel(q)}</p>${row(q.more.length > 0 && btn('cool', 'cool', '', seat(f, C.fr, D.items[f], q.more[0], q.id) ? `加 ${some(q.more)}` : `少放 ${q.more.length} 櫃，換 ${some(q.more)}`, true))}
      <div class="sum four">${fact('機櫃', `${q.racks} 櫃`)}${fact('吃電', kwOf(q.kw))}${fact('室溫', `${q.temp} 度`)}${B.kw ? fact('全棟停電', '有發電機') : fact('停電靠電池撐', !q.kw ? '沒差' : B.min >= 1 ? longer(B.min) : '沒有電池')}</div></section>
    ${sec('要放幾櫃', `${counts(RACKS.map((t) => stepper(`k-${t}`, ['rackLess', 'rackMore'], t, count(t), ITEMS[t].n, { note: INSIDE[t], unit: '櫃', full })))}${full ? `<p class="soft">${name}塞滿了。把房間拉大一點，或再開一間機房，就能繼續放。</p>${row(btn('grow', 'tab', 'room', '去把房間拉大'), btn('another', 'more', 'server', '再開一間機房'))}` : row(btn('stuff', 'stuff', '', zh`用${ITEMS[RACKS.includes(ui.kin) ? ui.kin : 'rack'].n}塞滿這一間`))}`, `${rest ? `全棟現在 ${C.racks} 櫃，別的房間有 ${rest} 櫃。` : ''}每一櫃裝什麼可以分開選，放好以後也能換。`)}
    ${racks.length ? sec('放好的機櫃', `<div class="chips" role="group" aria-label="放好的機櫃">${racks.map((i, k) => `<button id="it-${i.id}" data-do="pick" data-v="${i.id}" aria-pressed="${i.id === ui.sel}">${k + 1} ${NICK[i.t]}${ui.bad[i.id] ? '<small class="bad">卡住了</small>' : ''}</button>`).join('')}</div>${row(btn('line', 'line', '', '幫我排整齊'))}`, '點一櫃，可以單獨換裡面的東西、移動或拿掉。') : ''}
    ${sec('冷氣、電和安全', counts(KIT.map(([t, note]) => stepper(`k-${t}`, ['rackLess', 'rackMore'], t, count(t), ITEMS[t].n, { note: WIDE.includes(t) ? `${note}，整棟一起算` : note, unit: t === 'gas' ? '支' : '台', full: !seat(f, C.fr, D.items[f], t, q.id) }))))}
    ${C.pool.area && q.give ? `<p class="soft">這一間會送 ${kwOf(q.give)}的熱上屋頂，幫泳池燒水。回到全棟，看得到那根珊瑚色的管子。</p>` : ''}`;
}

// ---------- 屋頂：熱泵 ----------
const roofCount = (D, t) => D.items.pool.filter((i) => i.t === t).length;
export const pumpRows = (D) => counts(PUMPS.map((t) => stepper(`k-${t}`, ['roofLess', 'roofMore'], t, roofCount(D, t), ITEMS[t].n, { note: `冬天給得出 ${ITEMS[t].heat} 千瓦的熱`, unit: '台' })));
export const fixHeat = (C) => { const l = C.short > 0.05 ? enough(C.short) : []; return l.length ? btn('enough', 'enough', '', `加 ${some(l)}`, true) : ''; };

// ---------- 按鈕 ----------
export function racker(app) { // app：{ D(), C(), ui, change, toast, draw, item, edit }
  const { ui, change, toast } = app, here = () => keyOf(app.D(), ui.focus), now = () => spaceNow(app.D(), app.C(), ui, here()), full = (t) => toast(`這裡放不下${gapTo(ITEMS[t].n)}了。把房間拉大一點，或再開一間機房。`, { act: ['tab', '去改隔間', 'room'] });
  const put = (D, f, t, room) => { const s = D.items[f].length < 140 && seat(f, frameOf(D), D.items[f], t, room); if (!s) return null; const i = { id: fresh(t, D.items[f]), t, x: s.x, z: s.z, r: s.r }; D.items[f] = [...D.items[f], i]; return i; };
  const pull = (list, t, ok) => { const k = list.findLastIndex((i) => i.t === t && ok(i)); return k < 0 ? null : list.filter((_, n) => n !== k); }; // 最近放的先拿掉
  return {
    space: (v) => { ui.room = v; ui.sel = null; app.draw(); },
    rackMore: (t) => { const q = now(), f = here(); ui.sel = null; ui.kin = t; if (q && !change((D) => put(D, f, t, q.id))) full(t); },
    rackLess: (t) => { const q = now(), f = here(), ids = new Set(q?.items.map((i) => i.id)); ui.sel = null; change((D) => { const l = pull(D.items[f], t, (i) => ids.has(i.id)); if (l) D.items[f] = l; else if (WIDE.includes(t)) for (const k of [f, ...FLOOR_LIST]) { const m = pull(D.items[k], t, () => true); if (m) { D.items[k] = m; break; } } }); }, // 整棟一起算的，這一間沒有就拿別間的
    stuff: () => { const q = now(), f = here(), t = RACKS.includes(ui.kin) ? ui.kin : 'rack'; let n = 0; if (change((D) => { while (n < 60 && put(D, f, t, q.id)) n++; })) toast(zh`又塞了 ${n} 櫃${ITEMS[t].n}，走路要側身。`, { back: '復原' }); else full(t); },
    cool: () => { // 沒有位子就拿最後放的那幾櫃來換，水冷主機和機櫃一樣大
      const q = now(), f = here(), ids = new Set(q.items.map((i) => i.id)), want = q.more; let out = 0; ui.sel = null;
      change((D) => { for (const t of want) if (!put(D, f, t, q.id)) { const k = D.items[f].findLastIndex((i) => ids.has(i.id) && kin(i.t) === 'rack'); if (k < 0) return; const i = D.items[f][k]; D.items[f] = D.items[f].map((x) => (x === i ? { id: fresh(t, D.items[f]), t, x: i.x, z: i.z, r: i.r } : x)); out++; } });
      const left = now().more.length; toast(`${out ? `位子滿了，拿 ${out} 櫃來換。` : ''}${left ? '還差一點，再按一次。' : want[0] === 'cdu' ? '水冷接好了，機房安靜多了。' : '冷氣開了，機器說謝謝。'}`, { back: '復原' });
    },
    line: () => { const q = now(), f = here(); let ok = true; if (change((D) => { const l = line(f, frameOf(D), D.items[f], q.id); if (l) D.items[f] = l; else ok = false; })) toast('排得像資料中心了。', { back: '復原' }); else toast(ok ? '已經很整齊了。' : '這間太擠，排不開。先拿掉一兩樣。'); },
    roofMore: (t) => { ui.sel = null; if (!change((D) => { addRoof(D, t); })) toast(zh`屋頂放不下${ITEMS[t].n}了。先收掉一兩件家具。`); },
    roofLess: (t) => { ui.sel = null; change((D) => { const l = pull(D.items.pool, t, () => true); if (l) D.items.pool = l; }); },
    enough: () => { const want = enough(app.C().short); let n = 0; const ok = change((D) => { for (const t of want) if (addRoof(D, t)) n++; }); toast(!ok ? '屋頂沒有位子放熱泵了。先收掉一兩件家具。' : n < want.length ? '能放的都放了，還差一點點熱。' : '熱泵裝好了，水會慢慢熱起來。', { back: ok ? '復原' : '' }); },
  };
}
