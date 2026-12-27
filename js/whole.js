// 整棟那一站：房子多大、每一層放哪裡、外觀、要幾間、裝哪些設備。
import { SIZES } from './plan.js';
import { GEAR, gearNow } from './gear.js';
import { SIZE } from './words.js';
import { countSec } from './editor.js';
import { lookTab } from './dress.js';
import { advice, inside } from './advice.js';
import { keyOf, titleOf, tabNow, tabBar, onward } from './stations.js';
import { stat } from './numbers.js';
import { esc, n0, head, row, btn, sec, seg, few, stepper, counts, notes } from './ui.js';

const layers = (D) => `<ul class="stack">${[5, 4, 3, 2, 1, 0].map((l) => { const f = keyOf(D, l), i = l - 1, fixed = l === 5 || !l, name = esc(titleOf(D, f)); return `<li${fixed ? ' class="lock"' : ''}><i>${l === 5 ? 'R' : l + 1}</i><button class="go-in" id="in-${l}" data-do="go" data-v="${l}"><b>${name}</b><small>${inside(D, f)}</small></button>${fixed ? '' : `<span class="mv"><button id="up-${f}" data-do="up" data-v="${i}" aria-label="${name}往上移"${i === 3 ? ' disabled' : ''}>↑</button><button id="down-${f}" data-do="down" data-v="${i}" aria-label="${name}往下移"${i === 0 ? ' disabled' : ''}>↓</button></span>`}</li>`; }).join('')}</ul>`;
const sizeTab = (D, C) => `${sec('房子多大', `${seg('size', 'size', Object.entries(SIZES).map(([k, s]) => [k, s.label]), D.size, '房子多大')}<p class="soft">寬 ${SIZES[D.size].w} 公尺、深 ${SIZES[D.size].d} 公尺，五層共 ${n0(C.floors)} 坪。${SIZE[D.size]}</p>`)}
  ${sec('每一層放什麼', `${layers(D)}${notes(advice(D, C))}`, '點一層進去設計，按箭頭可以上下換樓層。')}
  ${sec('整棟重來', row(btn('hollow', 'begin', 'hollow', '從空屋開始'), btn('sample', 'begin', 'sample', '換成示範屋'), D.spare && btn('swap', 'begin', 'spare', '換回上一棟')), D.spare ? '現在這棟會先收起來，隨時可以換回來。' : '現在這棟會先收起來，之後可以換回來。')}`;

// ---------- 設備：每一樣都能單獨換、單獨關 ----------
const one = (g, now) => `<li><span><b>${g.n}</b><small>${g.w}</small></span>${g.o ? few(`gear-${g.id}`, 'gear', Object.entries(g.o).map(([k, n]) => [`${g.id}:${k}`, n]), `${g.id}:${now}`, g.n) : `<button id="gear-${g.id}" class="flip" role="switch" aria-checked="${!!now}" aria-label="${g.n}" data-do="gear" data-v="${g.id}:${now ? 0 : 1}"><i></i></button>`}</li>`;
function gearTab(D, C, ui) {
  const now = gearNow(D), list = GEAR.filter((g) => !g.u), kinds = [...new Set(list.map((g) => g.g))];
  return `<p class="soft">這一頁選的會算進用電和估價，圖上看不出來。</p>${kinds.map((k) => { const l = list.filter((g) => g.g === k); return sec(k, `<ul class="gear">${l.filter((g) => !g.max).map((g) => one(g, now[g.id])).join('')}</ul>${l.some((g) => g.max) ? counts(l.filter((g) => g.max).map((g) => stepper(`gear-${g.id}`, ['gearLess', 'gearMore'], g.id, now[g.id], g.n, { note: g.w, unit: '台', full: now[g.id] >= g.max }))) : ''}`); }).join('')}
  ${sec('一個月大概用多少電', `<div class="sum">${stat('整棟一起算', 'kwh', D, C, ui)}${stat('大約是幾戶人家的量', 'homes', D, C, ui)}</div>${row(btn('to-use', 'tip', 'util', '看誰最會吃電', false, ' data-at="use"'), btn('to-water', 'tip', 'util', '選熱水器和淨水', false, ' data-at="water"'))}`)}`;
}

export function wholePanel(D, C, ui) {
  const tab = tabNow(D, ui);
  return `${head(ui, '我的夢中情房', '從 1F 一層一層設計到屋頂和院子，接好水電、選好地點，再照市場均價算這棟要多少錢。最後住進去過一天。')}
    ${row(btn('begin', 'go', 0, '從 1F 開始', true), btn('movein', 'go', 'live', '先住進去看看'))}
    ${tabBar(D, ui)}${{ size: sizeTab, look: lookTab, rooms: (d, c, u) => `${countSec(d, u)}${row(btn('mix', 'mix', '', '整棟閉眼亂隔'))}`, gear: gearTab }[tab](D, C, ui)}${onward(D, ui)}`;
}
