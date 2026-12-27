// 隔間那一頁：一層樓怎麼隔、每一間要做什麼、要幾間。畫面在這裡，真正的計算在 replan.js。
import { USES, USE_GROUPS, WALLS, lay, usesFor, roomName, areaIn, between, spotsOf } from './rooms.js';
import { frameOf, PING } from './plan.js';
import { find, planIn, cutRange, withCut, canSplit, canAbsorb, canPark, depthOf, emptyFloor, floorName, presetsFor, roomsIn, apply, home, setUse, setWall, split, absorb, shift, redo, rename, preset, unstow, wipe, addRoom, dropRoom } from './replan.js';
import { ITEMS, kin, gapTo, zh } from './catalog.js';
import { USE_NOTE, MIXED } from './words.js';
import { mapHTML, floorHTML, onMap } from './map.js';
import { cleanPaint, dyed } from './paint.js';
import { LEVEL, keyOf, placeOf } from './stations.js';
import { esc, n1, sec, seg, row, btn, stepper, counts } from './ui.js';

const $ = (id) => document.getElementById(id), look = (D, f) => { const fr = frameOf(D), plan = planIn(D, f); return { f, fr, plan, lo: lay(f, fr, plan) }; };
const start = (plan, q, fr) => plan[q.side][q.i].z - depthOf(plan, q.side, q.i, fr);
// 這一間的深度靠哪一道牆調：先用靠後院的那道，最後一間就用靠馬路的那道
function depth(plan, q, fr) { if (q.side === 'N') return null; for (const [i, way] of [[q.i, 1], [q.i - 1, -1]]) { const g = cutRange(plan, q.side, i, fr); if (g) { const e = way > 0 ? start(plan, q, fr) : q.r.z; return { i, way, e, lo: way > 0 ? g[0] - e : e - g[1], hi: way > 0 ? g[1] - e : e - g[0], now: depthOf(plan, q.side, q.i, fr) }; } } return null; }

const things = (l) => { const n = {}; for (const i of l) n[ITEMS[i.t].n] = (n[ITEMS[i.t].n] || 0) + 1; const e = Object.entries(n).map(([k, v]) => (v > 1 ? `${gapTo(k)} ${v} 件` : gapTo(k))); return e.length > 6 ? `${e.slice(0, 5).join('、')}，還有別的` : e.join('、'); };
function card(D, ui, { f, fr, plan, lo }) {
  const q = find(plan, ui.room), r = q && lo.all.find((x) => x.id === ui.room); if (!r) return ''; const u = USES[r.u], list = q.side === 'N' && f === 'garage' ? [] : usesFor(q.side, f).filter((k) => (k !== 'shrine' || q.side !== 'N' || fr.key !== 's') && (k !== 'garage' || r.u === 'garage' || canPark(D, f, r.id))), // 小房子的樓梯前放不下神明桌；車子只開得進靠馬路那一間
    groups = USE_GROUPS.filter((g) => list.some((k) => USES[k].g === g)), g = groups.includes(ui.kind) ? ui.kind : groups.includes(u.g) && r.u !== 'empty' ? u.g : groups[0], d = depth(plan, q, fr), near = (k) => canAbsorb(plan, r.id, k), hard = q.r.w === 'glass' || q.r.w === 'wall', walls = q.side === 'L' && r.u !== 'garage', has = things(onMap(D, f).filter((i) => home(lo, i) === r)), twin = near(-1) && near(1) && roomName(near(-1)) === roomName(near(1)), nb = (k) => `${twin ? (k < 0 ? '前面的' : '後面的') : ''}${esc(roomName(near(k)))}`,
    sides = !walls ? [] : [-1, 1].filter((k) => q.list[q.i + k]).map((k) => [k, between(plan.L, k < 0 ? q.i - 1 : q.i)]), now = sides.some(([, w]) => w === q.r.w) || !sides.length ? q.r.w : sides[0][1], odd = sides.filter(([, w]) => w !== now).map(([k, w]) => zh`跟${twin ? (k < 0 ? '前面的' : '後面的') : ''}${esc(roomName(q.list[q.i + k]))}之間是${WALLS[w]}`);
  const back = (k) => (r.u === 'empty' && near(k).u !== 'empty' ? '併回' : '併掉');
  const line = (...l) => row(l.filter(Boolean).map(([a, t, v]) => btn(`r-${a}${v}`, a, v, t))), jump = d && q.side === 'L' && lo.lane.length > 0;
  return `<section class="room"><h3>${esc(roomName(r))}　${n1(areaIn(r) / PING)} 坪</h3><p class="soft">${USE_NOTE[r.u] || ''}${has ? `<br>現在擺了：${has}` : ''}</p>
    ${list.length ? `<div class="field"><p>這間要做什麼</p><div class="chips" role="group" aria-label="房間種類">${groups.map((k) => `<button id="k-${USE_GROUPS.indexOf(k)}" data-do="kindof" data-v="${k}" aria-pressed="${k === g}">${k}</button>`).join('')}</div><div class="pick small" role="group" aria-label="這間要做什麼">${list.filter((k) => USES[k].g === g).map((k) => `<button id="u-${k}" data-do="use" data-v="${k}" aria-pressed="${k === r.u}">${USES[k].n}</button>`).join('')}</div></div>` : ''}
    ${d ? `<div class="range"><label for="deep">深度</label><output id="deep-out" aria-live="off">${n1(d.now)} 公尺</output><input type="range" id="deep" data-cut="${q.side}:${d.i}:${d.way}:${d.e}" min="${d.lo.toFixed(2)}" max="${d.hi.toFixed(2)}" step="0.05" value="${d.now.toFixed(2)}" aria-valuetext="${n1(d.now)} 公尺"${jump ? ' aria-describedby="deep-note"' : ''}>${jump ? '<small id="deep-note">電梯和衛浴門口不能有牆，拉到那裡會自己跳過去。</small>' : ''}</div>` : ''}
    ${walls ? `<div class="wallset" role="group" aria-labelledby="walls"><p id="walls">跟隔壁怎麼隔</p>${seg('w', 'walls', Object.entries(WALLS), now, '跟隔壁怎麼隔')}${odd.length ? `<p class="soft">${odd.join('，')}。</p>` : ''}${hard ? seg('gap', 'gap', [[0, '裝一扇門'], [1, '留門洞就好']], q.r.gap ? 1 : 0, '要不要門') : ''}</div>` : ''}
    ${line(canSplit(plan, r.id, fr) && ['split', '切成兩間', ''], near(-1) && ['absorb', zh`${back(-1)}${nb(-1)}`, -1], near(1) && ['absorb', zh`${back(1)}${nb(1)}`, 1])}
    ${line(near(-1) && ['shift', zh`跟${nb(-1)}換位子`, -1], near(1) && ['shift', zh`跟${nb(1)}換位子`, 1], r.u !== 'empty' && ['refit', '重新擺家具', ''])}
    <div class="named"><label for="r-name">幫它取名字</label><input id="r-name" data-room value="${esc(q.r.n || '')}" placeholder="${u.n}" maxlength="8" autocomplete="off" spellcheck="false" enterkeyhint="done"></div></section>`;
}
const inside = (p) => { const n = {}; for (const r of [...p.L, p.N, ...p.R]) if (!['pipe', 'hall', 'empty', 'power', 'bath'].includes(r.u)) n[USES[r.u].n] = (n[USES[r.u].n] || 0) + 1; return Object.entries(n).map(([k, v]) => (v > 1 ? `${k} ${v} 間` : k)).join('、') || '一整片空地'; }; // 這種格局裡有什麼
export function planTab(D, C, ui, f) {
  const at = look(D, f), { fr, plan } = at, bare = emptyFloor(D, f), was = D.stash?.[f], pick = sec(bare ? '挑一種現成的' : '整層換一種', `<div class="pick">${presetsFor(f).map((p) => `<button id="p-${p.id}" data-do="preset" data-v="${p.id}">${p.n}<small>${inside(p.f(fr))}</small></button>`).join('')}</div>${row(was && btn('p-was', 'unstow', '', '放回之前那一種'), !bare && btn('p-wipe', 'wipe', '', '整層清空'))}`, bare ? '也可以直接點上面那塊空地，自己一間一間隔。' : '換掉的那一種會先收著，隨時放得回來。');
  return `${mapHTML(f, fr, plan, onMap(D, f), ui.room || ui.fresh)}${card(D, ui, at)}${bare && !ui.room ? `${pick}${countSec(D, ui, f)}` : `${countSec(D, ui, f)}${pick}`}`;
}

// ---------- 要幾間：整棟的，或只看一層 ----------
const BASE = ['bedroom', 'bath', 'kitchen', 'laundry', 'living', 'study', 'gym', 'closet', 'storage', 'server'], HERE = ['bedroom', 'bath', 'kitchen', 'laundry'], SKIP = ['garage', 'hall', 'pipe', 'empty', 'entry', 'power', 'coffee', 'vanity', 'read', 'arcade'];
export function countSec(D, ui, f) {
  const by = {}; for (const q of roomsIn(D, f)) (by[q.r.u] ||= []).push(LEVEL[placeOf(D, q.floor)]);
  const all = Object.keys(USES).filter((u) => !SKIP.includes(u)), key = f || 'all'; if (ui.rows?.key !== key) ui.rows = { key, list: all.filter((u) => (f ? HERE : BASE).includes(u) || by[u]) };
  const shown = ui.rows.list; if (!ui.more) shown.push(...all.filter((u) => by[u] && !shown.includes(u))); const rest = all.filter((u) => !shown.includes(u)); // 減到零的那一列先留著，順序也不變：不然連按兩下，第二下會按到別間
  const line = (u) => { const l = by[u] || []; return stepper(u, ['less', 'more'], u, l.length, USES[u].n, { note: f ? '' : l.length ? [...new Set(l)].join('、') : '還沒有', unit: '間' }); };
  return sec(f ? '這層要幾間' : '全棟要幾間', `${counts([...shown, ...(ui.more ? rest : [])].map(line))}${rest.length ? row(btn('more', 'rest', '', ui.more ? '收起來' : `還有 ${rest.length} 種房間`, false, ` aria-expanded="${!!ui.more}"`)) : ''}`, f ? '按加號會自己找空位。沒空位，就從最寬的那間切一塊。' : '按加號，會自己找最適合的地方放。');
}

// ---------- 按鈕和拉牆 ----------
export const say = (l) => { const k = (t) => l.filter((x) => x === t).length, n = [...new Set(l)].map((t) => (k(t) > 1 ? zh`${k(t)} ${kin(t) === 'rack' ? '櫃' : '件'}${ITEMS[t].n}` : ITEMS[t].n)); return n.length > 3 ? `${n.slice(0, 3).join('、')}等 ${l.length} 件` : n.join('、'); };
const took = (g) => (g?.shed?.length ? `${say(g.shed)}收走了。` : ''); // 換用途或併掉的時候，自己加的東西和機櫃被收走，要說
export const kept = (g) => (g?.own && !g.gone.length ? '，你自己加的都還在' : '');
export const lost = ({ gone = [], short = [], swap = [], back, again } = {}) => (gone.length ? `${say(gone)}放不下，先收起來了${swap.length ? `，改放${say(swap)}` : ''}。${back ? '牆拉回去就會擺回來。' : ''}` : again ? zh`收起來的 ${again} 件擺回來了。` : short.length ? `這裡有點小，${say(short)}擺不進去。` : '');
export function rooms(app) { // app：{ D(), ui, change, toast, draw, settle, still }
  const { ui, change, toast, draw } = app, here = () => keyOf(app.D(), ui.focus), only = () => (ui.focus != null && ui.focus < 5 ? here() : undefined), label = (f) => LEVEL[placeOf(app.D(), f)];
  const did = (fn, text = '', no = '這裡放不下。先把牆拉開，或把旁邊那間併掉。', soft = false, tag = null) => { let got; const warm = app.C(); if (!change((D) => { const was = Object.entries(D.items).map(([k, l]) => [k, [...l]]); got = fn(D, here()); if (got) { for (const [k, l] of was) D.items[k] = dyed(D.items[k], l); D.paint = cleanPaint(D.paint, (k) => spotsOf(lay(k, frameOf(D))).map((r) => r.id)); } }, tag, soft)) { if (got === null) toast(no); return null; } const now = app.C(), t = [typeof text === 'function' ? text(got) : text, lost(got), warm.pool.area && now.pool.area && warm.give > now.give && warm.water - now.water > 0.9 ? `池水少了機房的熱，剩 ${n1(now.water)} 度。` : ''].filter(Boolean).join(''); if (t) toast(t, { back: '復原' }); return got; };
  const keep = (D, f, fn) => { const P = D.paint[f] || {}, old = spotsOf(lay(f, frameOf(D))).filter((r) => P[r.id]).map((r) => [r.u, P[r.id]]); delete D.paint[f]; const got = fn(); if (got) for (const r of spotsOf(lay(f, frameOf(D)))) { const k = old.findIndex(([u]) => u === r.u); if (k >= 0) (D.paint[f] ??= {})[r.id] = old.splice(k, 1)[0][1]; } return got; }; // 整層換格局：新的格局裡一樣有的房間，挑過的地板和牆留著
  const room = (fn, text) => (v) => ui.room && did((D, f) => fn(D, f, ui.room, v), text);
  const bring = () => { const c = document.querySelector('.room'), s = c?.closest('.side'); if (!c) return; const a = c.getBoundingClientRect().top, b = s.getBoundingClientRect(), y = b.top + $('steps').offsetHeight; if (a < y || a > b.bottom - 230) s.scrollTo({ top: s.scrollTop + a - y - 10, behavior: app.still() ? 'auto' : 'smooth' }); }; // 選到一間：把那間的選項捲到看得到的地方
  const acts = {
    room: (v) => { ui.fresh = null; ui.room = ui.room === v ? null : v; ui.kind = ''; draw(); bring(); }, kindof: (v) => { ui.kind = v; draw(); }, rest: () => { ui.more = !ui.more; draw({ free: ui.more }); },
    use: (v) => { const q = ui.room && find(planIn(app.D(), here()), ui.room); const now = () => lay(here(), frameOf(app.D())).all, had = new Set(now().map((r) => r.id)), ping = (r) => n1(areaIn(r) / PING); if (q && q.r.u !== v) did((D, f) => setUse(D, f, ui.room, v), (g) => { const l = now(), me = l.find((r) => r.id === ui.room), rest = l.find((r) => !had.has(r.id)); return v === 'empty' ? '清空了。' : `${me && rest ? zh`先切 ${ping(me)} 坪當${USES[v].n}，後面還空著 ${ping(rest)} 坪。` : zh`換成${USES[v].n}了。`}${took(g)}`; }); }, // 已經是這種房間就不動，名字和家具才不會不見
    walls: room((D, f, id, v) => setWall(D, f, id, v, find(planIn(D, f), id)?.r.gap)), gap: room((D, f, id, v) => setWall(D, f, id, find(planIn(D, f), id).r.w, +v)),
    split: room((D, f, id) => { const got = split(D, f, id), P = D.paint[f]; if (got) { if (P?.[id]) P[got.id] = { ...P[id] }; ui.room = got.id; ui.kind = ''; requestAnimationFrame(bring); } return got; }, '切成兩間了，現在選到新的那一間。'), absorb: room((D, f, id, v) => { const got = absorb(D, f, id, +v); if (got?.id) ui.room = got.id; return got; }, (g) => `併在一起了${kept(g)}。${took(g)}`), shift: room((D, f, id, v) => shift(D, f, id, +v), '換好位子了。'), refit: (v) => ui.room && (did((D, f) => redo(D, f, ui.room), (g) => `這一間重新擺好了${kept(g)}。`) || toast('這樣已經是我擺得最好的了。')),
    preset: (v) => { ui.room = ui.fresh = null; const p = presetsFor(here()).find((q) => q.id === v); if (did((D, f) => keep(D, f, () => preset(D, f, v)), () => `${LEVEL[ui.focus]} 換好了：${p.n}。`)) return; draw(); toast('這層已經是這樣了。'); },
    unstow: () => { ui.room = ui.fresh = null; did((D, f) => unstow(D, f), () => zh`${LEVEL[ui.focus]} 放回來了：${floorName(app.D(), here())}。`); },
    wipe: () => { ui.room = ui.fresh = null; did((D, f) => wipe(D, f), '整層清空了。原本那一種先收著，隨時放得回來。'); },
    more: (u) => { // 機房這層沒位子的話，不拆原本那間，到別層找
      const f = only(), far = u === 'server' && f, g = did((D) => { const g = addRoom(D, u, f) || (far ? addRoom(D, u) : null); ui.fresh = g && f === g.floor ? g.id : null; if (g && f === g.floor && ui.stage === 'furnish') ui.room = g.id; return g; }, (g) => zh`${label(g.floor)} 多了一間${USES[u].n}${g.from ? zh`，是從${roomName(g.from)}切出來的` : ''}。${took(g)}`,
        f ? zh`這層放不下一間${USES[u].n}了。${planIn(app.D(), f).N.u === 'empty' && !USES[u].at.includes('N') ? '樓梯前面那格是開放的角落，只適合閱讀角、吧台、咖啡角這類。' : '小一點的也許還行，或先把用不到的那間換掉。'}` : zh`每一層都放不下一間${USES[u].n}了。先把用不到的換掉，或挑一層清空。`);
      if (far && g && g.floor !== f) toast(zh`這層沒有位子，開在 ${label(g.floor)} 了。`, { back: '復原', act: ['go', zh`去 ${label(g.floor)}`, placeOf(app.D(), g.floor)] });
    },
    mix: () => { ui.fresh = null; const any = (l) => l[Math.floor(Math.random() * l.length)], D0 = app.D(), kept = D0.order.concat('garage').filter((f) => ['server'].some((u) => D0.plans[f].L.some((r) => r.u === u))), up = D0.order.filter((f) => !kept.includes(f)), bed = any(up), used = new Set(); did((D) => { for (const f of [bed, 'garage', ...up.filter((k) => k !== bed)]) { if (!f || kept.includes(f)) continue; const p = any(presetsFor(f).filter((q) => !used.has(q.id) && !['farm', 'lab', 'carlab'].includes(q.id) && (f !== bed || ['suite', 'two', 'three'].includes(q.id)))); if (!p) continue; used.add(p.id); keep(D, f, () => preset(D, f, p.id)); } return {}; }, `${any(MIXED)}${kept.length ? '有機房的樓層沒動。' : ''}`); }, // 每層抽一種現成的：有機房的留著，至少有一層能睡覺
    less: (u) => did((D) => { const g = dropRoom(D, u, only()); ui.fresh = g && only() ? g.id : null; return g; }, (g) => zh`${label(g.floor)} 的${USES[u].n}拆掉了，現在是空房間。${took(g)}`),
  };
  // 拉牆：先在圖上看，放開才算數
  const fill = (t) => t.style.setProperty('--p', `${((t.value - t.min) / (t.max - t.min)) * 100}%`);
  // 連著拉牆，每次都從第一次拉之前的樣子算起：拉過去再拉回來，收起來的家具就都回來了
  let base = null; const sign = (D, f) => JSON.stringify([D.size, D.order, D.plans[f], D.items[f], D.away[f]]);
  const tug = (D, f, side, i, z) => {
    const now = sign(app.D(), f); if (base?.after !== now) base = { after: now, plan: D.plans[f], items: D.items[f], away: D.away[f] };
    const { [f]: _, ...rest } = D.away, next = withCut(planIn(D, f), side, i, z, frameOf(D)), t = { ...D, plans: { ...D.plans, [f]: base.plan }, items: { ...D.items, [f]: base.items }, away: base.away ? { ...rest, [f]: base.away } : rest }, got = apply(t, f, next);
    if (got) { D.plans = t.plans; D.items[f] = t.items[f]; D.away = t.away; got.back = 1; } return got;
  };
  let pull = null; const T = (side, i, z) => { const D = app.D(), t = { ...D, items: { ...D.items } }; return tug(t, here(), side, i, z) ? t : null; };
  const show = (side, i, z) => {
    const t = T(side, i, z); if (!t) return; const f = here(), fr = frameOf(t), plan = t.plans[f], put = plan[side][i].z; if (pull) { pull.z = z; if (pull.put === put) return; pull.put = put; }
    $('floor').innerHTML = floorHTML(f, fr, plan, onMap(t, f), ui.room || ui.fresh); const on = lay(f, fr, plan).all.find((r) => r.id === ui.room); if (on) app.scene()?.view.outline(on.cells); // 手機上看不到平面圖，3D 裡的框也跟著動
     for (const k of document.querySelectorAll(`#map [data-rail=${side}] .knob`)) k.style.left = `${(100 * plan[side][+k.dataset.i].z) / fr.d}%`;
    const q = find(plan, ui.room), o = $('deep-out'); if (o && q) { const v = `${n1(depthOf(plan, q.side, q.i, fr))} 公尺`; o.textContent = v; $('deep').setAttribute('aria-valuetext', v); if (!pull?.slide) { $('deep').value = depthOf(plan, q.side, q.i, fr); fill($('deep')); } }
  };
  const drop = (keep) => { const p = pull; pull = null; if (!p) return; if (keep && p.z != null && p.put !== p.from) { if (did((D, f) => tug(D, f, p.side, p.i, p.z), '', undefined, false, p.slide && keyed ? `cut:${p.side}${p.i}` : null)) base.after = sign(app.D(), here()); } else { draw(); if (keep && p.z != null && Math.abs(p.z - p.from) > 0.8) toast('這道牆拉不過去了。電梯和衛浴門口不能有牆，機房也不能再窄。'); } app.settle(); };
  document.addEventListener('pointerdown', (e) => {
    const rail = e.target.closest?.('.knob')?.parentElement; if (!rail || e.button || pull) return; const w = rail.getBoundingClientRect(), near = [...rail.querySelectorAll('.knob')].map((k) => [Math.abs(k.getBoundingClientRect().left + k.offsetWidth / 2 - e.clientX), k]).sort((a, b) => a[0] - b[0])[0]; if (!near || near[0] > 30) return;
    const D = app.D(), fr = frameOf(D), side = rail.dataset.rail, i = +near[1].dataset.i, from = planIn(D, here())[side][i].z; pull = { id: e.pointerId, side, i, from, put: from, x: e.clientX, k: fr.d / w.width, knob: near[1] }; near[1].classList.add('hot'); near[1].setPointerCapture(e.pointerId); e.preventDefault();
  });
  document.addEventListener('pointermove', (e) => { if (pull && pull.id === e.pointerId) show(pull.side, pull.i, pull.from + (e.clientX - pull.x) * pull.k); });
  document.addEventListener('pointerup', (e) => { if (pull?.id === e.pointerId) drop(true); else if (pull?.slide) setTimeout(() => { if (pull?.slide) drop(true); }); }, true); // 滑桿拉出去又拉回原位時，瀏覽器不會送 change
  document.addEventListener('pointercancel', (e) => { if (pull && (pull.id === e.pointerId || (pull.slide && e.target.dataset?.cut))) drop(false); }, true);
  const deep = (t) => { const [side, i, way, end] = t.dataset.cut.split(':'); return [side, +i, +end + +way * t.value]; };
  let keyed = false; document.addEventListener('keydown', () => { keyed = true; }, true); document.addEventListener('pointerdown', () => { keyed = false; }, true);
  document.addEventListener('input', (e) => {
    const t = e.target; if (!t.dataset?.cut) return; const D = app.D(), plan = planIn(D, here()), [side, i, to] = deep(t), from = plan[side][i].z, dir = Math.sign(to - from) * 0.05; let z = to;
    if (keyed && dir) for (let k = 0; k < 60 && Math.abs(withCut(plan, side, i, z, frameOf(D))[side][i].z - from) < 0.02; k++) z += dir; // 用方向鍵時，一按就跳到下一個放得了牆的位置
    pull ??= { slide: true, side, i, from, put: null }; show(side, i, z); fill(t);
  });
  document.addEventListener('change', (e) => { const t = e.target; if (t.dataset?.cut) return drop(true); if ('room' in (t.dataset || {}) && ui.room) did((D, f) => rename(D, f, ui.room, t.value), '', '', true); });
  return { acts, busy: () => !!pull };
}
