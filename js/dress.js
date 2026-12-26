// 裝潢那一步：現成配色、整棟一樣一樣換、每一間的地板和牆，還有家具換色。能選什麼在 paint.js。
import { HUES, GROUND, COVER, LIGHTS, STRINGS, DECO, PARTS, SETS, choices, nameOf, inkOf, kitOf, pieces } from './paint.js';
import { STYLES } from './styles.js';
import { A } from './cost.js';
import { ITEMS, gapTo } from './catalog.js';
import { GRADE, COLOR_NOTE } from './words.js';
import { chip } from './patterns.js';
import { frameOf } from './plan.js';
import { lay, roomName } from './rooms.js';
import { planIn } from './replan.js';
import { mapHTML, onMap } from './map.js';
import { esc, sec, top, seg, undoBtn, keyOf, titleOf, wan, LEVEL, stat, next } from './panels.js';

const off = (D, f) => D.later.includes(f), AUTO = { string: '不掛', balcony: '一排綠籬' }, ROOF = ['tile', 'deck', 'rail', 'string'];
const dot = (act, id, on, name, hex) => `<button id="h-${id}" data-do="${act}" data-v="${id}" aria-pressed="${on}" aria-label="${name}" title="${name}" style="--c:${hex}"></button>`;
const mat = (act, id, on, name) => `<button id="h-${id}" data-do="${act}" data-v="${id}" aria-pressed="${on}"><canvas data-mat="${id}" width="104" height="104" aria-hidden="true"></canvas><span>${name}</span></button>`;
const glow = (act, id, on, name, ink) => { const c = ink.split(','); return `<button id="h-${id}" data-do="${act}" data-v="${id}" aria-pressed="${on}"><i style="background:${c.length > 1 ? `linear-gradient(90deg,${c.join(',')})` : c[0]}"></i><span>${name}</span></button>`; };
const auto = (act, on, text) => `<button class="auto" id="h-auto" data-do="${act}" data-v="" aria-pressed="${on}">${text}</button>`;
// 一整組可以點的顏色或材質。now 是現在的，沒選就是跟著風格
function swatches(act, kind, now, label, text = '照風格') {
  let first = auto(act, !now, text); return choices(kind).map((l) => { if (!l.length) return ''; const [k] = l[0], tiles = !HUES[k], lit = !!(LIGHTS[k] || STRINGS[k]), say = !tiles || lit || GROUND[k] || COVER[k] ? 0 : 1, a = first; first = '';
    return `<div class="${!tiles ? 'hues' : say ? 'pick small' : 'mats'}" role="group" aria-label="${label}">${a}${l.map(([id, v]) => (!tiles ? dot(act, id, id === now, v[0], v[1]) : lit ? glow(act, id, id === now, v[0], v[1]) : say ? `<button id="h-${id}" data-do="${act}" data-v="${id}" aria-pressed="${id === now}">${v[0]}</button>` : mat(act, id, id === now, v[0]))).join('')}</div>`; }).join('');
}
const said = (name, now, text = '照風格') => `<p class="now"><b>${name}</b>${now ? `<i style="background:${inkOf(now)}"></i>${nameOf(now)}` : text}</p>`;
const partChips = (D, list, now) => `<div class="chips" role="group" aria-label="要換哪裡">${list.map((id) => `<button id="pt-${id}" data-do="part" data-v="${id}" aria-pressed="${id === now}">${D.deco[id] ? `<i style="background:${inkOf(D.deco[id]) || 'var(--hot)'}"></i>` : ''}${PARTS[id].name}</button>`).join('')}</div>`;
const pickPart = (D, id) => { const p = PARTS[id], text = AUTO[id] || '照風格'; return `${said(p.name, D.deco[id], text)}${swatches('deco', p.kind, D.deco[id], `${p.name}的選項`, text)}`; };

// ---------- 整棟 ----------
export function dressPanel(D, C, ui) {
  if (ui.focus === 5) return roofPanel(D, ui); if (ui.focus != null) return floorDress(D, C, ui);
  const part = PARTS[ui.part] ? ui.part : 'facade', g = PARTS[part].group, mine = Object.keys(D.deco).length, kit = kitOf(D.deco);
  return `${top('換個風格，整棟一起變', '點一下，地板、牆面、家具和外牆都會跟著換。')}
    <div class="opts">${Object.values(STYLES).map((s) => `<label for="style-${s.id}"><input type="radio" name="style" id="style-${s.id}" data-set="style" value="${s.id}"${D.style === s.id ? ' checked' : ''}><b>${s.name}</b><small>${s.hint}</small><span class="sw">${[s.wall, s.wood, s.stone, s.fabric2, s.dark, s.accent].map((c) => `<i style="background:${c}"></i>`).join('')}</span></label>`).join('')}</div>
    ${sec('現成的配色', `<div class="pick small sets">${Object.entries(SETS).map(([id, [n, d]]) => `<button id="set-${id}" data-do="kit" data-v="${id}" aria-pressed="${id === kit}"><span class="sw" aria-hidden="true">${['facade', 'louver', 'main', 'door', 'tile'].map((k) => `<i style="background:${inkOf(d[k])}"></i>`).join('')}</span>${n}</button>`).join('')}</div><div class="row"><button class="btn" id="dice" data-do="dice">閉眼亂配</button>${mine ? '<button class="btn" id="undeco" data-do="undeco">全部照風格</button>' : ''}</div>`, '外牆、地板、樓梯、泳池一次配好，家具還是照上面的風格。')}
    ${sec('一樣一樣換', `${seg('gp', 'topic', Object.keys(DECO).map((k) => [k, k]), g)}${partChips(D, DECO[g].map(([id]) => id), part)}${pickPart(D, part)}`)}
    ${sec('一層一層挑', `<ul class="stack">${[4, 3, 2, 1, 0].map((i) => { const f = keyOf(D, i), r = C.rooms.find((x) => x.k === f), name = esc(titleOf(D, f)); return `<li><i>${i + 1}</i><button class="go-in" id="in-${i}" data-do="floor" data-v="${i}"><b>${name}</b><small>${!r.off ? `裝潢約 ${wan(r.fit)}` : `${f === C.server ? `${D.plans[f] ? '其他地方' : '工作室'}空著，機房照常` : '空著'}，裝潢加家具約 ${wan(r.rest)}`}</small>${r.off ? '' : '<em>換地板和牆</em>'}</button>${f === 'garage' ? '' : `<div class="seg two" role="group" aria-label="${name}要不要裝潢">${[[0, '裝好'], [1, '空著']].map(([v, t]) => `<button id="${v ? 'later' : 'now'}-${f}" data-do="later" data-v="${f}:${v}" aria-pressed="${r.off === !!v}">${t}</button>`).join('')}</div>`}</li>`; }).join('')}</ul>${D.later.length > 1 ? '<div class="row"><button class="btn" id="fill" data-do="fill">全部裝好</button></div>' : ''}<div class="sum">${stat('裝潢的模擬花費', 'fit', D, C, ui)}</div>`, '點一層進去，每一間的地板和牆都能自己挑。空著的樓層也能住，只是會有回音。')}
    ${sec('做到什麼程度', `${seg('grade', 'grade', Object.entries(A.grades).map(([k, v]) => [k, v.name]), D.grade)}<p class="soft">${GRADE[D.grade]}</p>`)}${next('fit', ui)}`;
}
const onward = (ui) => `<div class="next"><button class="btn" id="to-all" data-do="floor" data-v="all">回整棟</button>${undoBtn(ui)}<button class="btn go" id="to-furnish" data-do="go" data-v="furnish">去擺家具</button></div>`;
function roofPanel(D, ui) { const part = ROOF.includes(ui.part) ? ui.part : D.pool.kind === 'none' ? 'deck' : 'tile', list = ROOF.filter((k) => k !== 'tile' || D.pool.kind !== 'none'); return `${top('屋頂', '池子、甲板、欄杆都能換。')}<section class="room">${partChips(D, list, part)}${pickPart(D, part)}</section>${onward(ui)}`; }

// ---------- 一層樓：地板和牆 ----------
const inside = (D, f) => { const fr = frameOf(D); return { fr, plan: planIn(D, f), lo: lay(f, fr) }; };
const same = (l) => (l.every((v) => v === l[0]) ? l[0] || '' : null); // 整層都一樣才算選到
function floorDress(D, C, ui) {
  const f = keyOf(D, ui.focus), name = `${LEVEL[ui.focus]} ${esc(titleOf(D, f))}`; if (off(D, f)) return `${top(name, '這層還空著，先裝好才能挑地板和牆。')}<div class="row"><button class="btn go" id="now-here" data-do="later" data-v="${f}:0">把這層裝好，連家具約 ${wan(C.rooms.find((x) => x.k === f).rest)}</button><button class="btn" id="rewall" data-do="rewall">自己隔這一層</button></div>${onward(ui)}`;
  const { fr, plan, lo } = inside(D, f), r = lo.all.find((q) => q.id === ui.room), P = D.paint[f] || {}, key = ui.face === 'w' ? 'w' : 'f', ids = r ? [r.id] : lo.all.map((q) => q.id), now = same(ids.map((id) => P[id]?.[key] || '')), some = ids.some((id) => P[id]);
  return `${top(name, r ? '挑好會馬上換上去。' : '點一間，或直接整層一起換。')}
    ${mapHTML(f, fr, plan, onMap(D, f, fr), r?.id, true)}
    <section class="room"><h3>${r ? esc(roomName(r)) : '整層一起換'}</h3>${seg('fc', 'face', [['f', '地板'], ['w', '牆']], key)}${now == null ? '<p class="now">每間不一樣</p>' : said(key === 'f' ? '地板' : '牆', now, '跟整棟一樣')}${swatches('coat', key === 'f' ? 'ground' : 'inner', now ?? ' ', key === 'f' ? '地板的選項' : '牆的選項', '跟整棟')}
    <div class="row">${r && now ? `<button class="btn" id="every" data-do="every">整層都用${nameOf(now)}</button>` : ''}<button class="btn" id="dice" data-do="diceFloor">${r ? '這間閉眼亂配' : '整層閉眼亂配'}</button>${some ? '<button class="btn" id="uncoat" data-do="uncoat">恢復原樣</button>' : ''}</div></section>${onward(ui)}`;
}

// ---------- 家具換色：編輯列上面那一盤 ----------
export function trayHTML(i, slot) { const p = pieces(i.t); if (!p.length) return ''; const k = Math.min(slot || 0, p.length - 1), now = i[k ? 'c2' : 'c']; return `${p.length > 1 ? `<div class="seg" role="group" aria-label="換哪裡的顏色">${p.map((q, n) => `<button id="sl-${n}" data-do="slot" data-v="${n}" aria-pressed="${n === k}">${q.name}</button>`).join('')}</div>` : ''}<p class="now"><b>${gapTo(ITEMS[i.t].n)}的${p[k].name}</b>${now ? `<i style="background:${HUES[now][1]}"></i>${HUES[now][0]}` : '原本的顏色'}</p><div class="hues" role="group" aria-label="${ITEMS[i.t].n}${p[k].name}的顏色">${auto('tint', !now, '原色')}${Object.entries(HUES).map(([id, [n, c]]) => dot('tint', id, id === now, n, c)).join('')}</div>`; }

// 小色塊的花紋：畫一次就留著，還沒畫好的一格一格補
const drawn = new Map(), todo = new Set(); let busy = 0;
const show = (c) => { const src = drawn.get(c.dataset.mat); if (src) c.getContext('2d').drawImage(src, 0, 0); return !!src; };
export function fillChips(root) { for (const c of root.querySelectorAll('canvas[data-mat]')) if (!show(c)) todo.add(c.dataset.mat); if (todo.size && !busy) busy = requestAnimationFrame(more); }
function more() { const t = performance.now(); for (const id of todo) { todo.delete(id); const v = GROUND[id] || COVER[id]; drawn.set(id, chip(v[1], v[2])); for (const c of document.querySelectorAll(`canvas[data-mat="${id}"]`)) show(c); if (performance.now() - t > 9) break; } busy = todo.size ? requestAnimationFrame(more) : 0; }

// ---------- 按鈕 ----------
const any = (l) => l[Math.floor(Math.random() * l.length)], roll = (kind) => { const l = choices(kind), t = l.length > 1 && Math.random() < 0.5 ? l[1] : l[0]; return any(t)[0]; };
const BRAVE = ['這配色，很有勇氣。', '設計師看了會沉默。', '意外地還不錯？', '鄰居一定會來問。', '再骰一次也可以。', '這很難解釋，但我喜歡。'];
export function dresser(app) { // app：{ D(), ui, change, toast, draw, edit, dark }
  const { ui, change, toast, draw } = app, here = () => keyOf(app.D(), ui.focus), all = () => inside(app.D(), here()).lo.all.map((r) => r.id);
  // 看外牆就把牆合起來，看燈光就天黑，看完再變回來
  const peek = (g) => { const was = (ui.was ??= { cut: ui.cut, night: ui.night }); ui.cut = g === '外觀' ? false : g === '屋頂' ? was.cut : true; ui.night = g === '燈光' ? true : was.night; if (ui.cut === was.cut && ui.night === was.night) ui.was = null; };
  const unpeek = () => { if (ui.was) { Object.assign(ui, ui.was); ui.was = null; } };
  const lay1 = (ids, key, v) => change((D) => { const f = here(), P = (D.paint[f] ??= {}); for (const id of ids) { const q = (P[id] ??= {}); if (v) q[key] = v; else delete q[key]; if (!Object.keys(q).length) delete P[id]; } if (!Object.keys(P).length) delete D.paint[f]; });
  const chosen = () => (ui.room ? [ui.room] : all()), wink = (v, id) => { const t = COLOR_NOTE[id === 'tile' ? `pool-${v}` : v]; if (t) toast(t, { once: true }); };
  return { unpeek, acts: {
    topic: (g) => { ui.part = DECO[g][0][0]; if (ui.focus == null) peek(g); draw(); }, part: (id) => { ui.part = id; if (ui.focus == null || PARTS[id].group === '燈光') peek(PARTS[id].group); draw(); },
    deco: (v) => { const id = PARTS[ui.part] && (ui.focus !== 5 || ROOF.includes(ui.part)) ? ui.part : ui.focus === 5 ? (app.D().pool.kind === 'none' ? 'deck' : 'tile') : 'facade'; if (ui.focus == null) peek(PARTS[id].group); if (!change((D) => { if (v) D.deco[id] = v; else delete D.deco[id]; })) draw(); wink(v, id); },
    kit: (id) => { if (change((D) => { D.deco = { ...SETS[id][1] }; })) toast(`整棟換成${SETS[id][0]}了。`, { back: '復原' }); },
    dice: () => { if (change((D) => { D.deco = Object.fromEntries(Object.values(PARTS).filter((p) => !['balcony', 'string'].includes(p.id) || Math.random() < 0.6).map((p) => [p.id, roll(p.kind)])); })) toast(any(BRAVE), { back: '復原' }); }, undeco: () => { if (change((D) => { D.deco = {}; })) toast('整棟都照風格了，每一間自己挑的還留著。', { back: '復原' }); },
    face: (v) => { ui.face = v; draw(); }, coat: (v) => { lay1(chosen(), ui.face === 'w' ? 'w' : 'f', v); wink(v); },
    every: () => { const D = app.D(), key = ui.face === 'w' ? 'w' : 'f', v = D.paint[here()]?.[ui.room]?.[key]; if (v && lay1(all(), key, v)) toast(`整層都換成${nameOf(v)}了。`, { back: '復原' }); }, uncoat: () => { const ids = chosen(); change((D) => { const f = here(), P = D.paint[f]; for (const id of ids) delete P?.[id]; if (P && !Object.keys(P).length) delete D.paint[f]; }); },
    diceFloor: () => { const ids = chosen(); if (change((D) => { const P = (D.paint[here()] ??= {}); for (const id of ids) P[id] = { f: roll('ground'), w: roll('inner') }; })) toast(any(BRAVE), { back: '復原' }); },
    tray: () => { ui.tray = !ui.tray; app.paintSel(); }, slot: (v) => { ui.slot = +v; app.paintSel(); document.getElementById(`sl-${v}`)?.focus(); }, tint: (v) => app.edit((i) => { const k = (ui.slot || 0) && pieces(i.t).length > 1 ? 'c2' : 'c'; if (v) i[k] = v; else delete i[k]; }),
  } };
}
