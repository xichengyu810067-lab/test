// 入住那一站：播放、時間軸、今天的行程、稱號，最後把房子介紹帶走。
import { zh } from './catalog.js';
import { hhmm } from './day.js';
import { DAYS, TITLE_COUNT, almost } from './script.js';
import { PALS } from './party.js';
import { menu, asked } from './garden.js';
import { skyAt } from './sky.js';
import { emptyFloor, FLOOR_LIST } from './replan.js';
import { LEVEL, placeOf, onward } from './stations.js';
import { stat, val } from './numbers.js';
import { esc, n1, head, row, btn, sec, few } from './ui.js';

const sky = (T) => Array.from({ length: 19 }, (_, k) => { const v = skyAt(T.start + ((T.end - T.start) * k) / 18, T.storm); return k > 10 || k < 2 ? v.b : v.a; }).join(','); // 時間軸的底色就是那個時刻的天空
// 今天在哪幾層樓跑：橫軸是時間，縱軸是樓層
function track(T) {
  const X = (h) => ((100 * (h - T.start)) / (T.end - T.start)).toFixed(2), Y = (i) => (i === 6 ? 60 : 53.5 - i * 9.7); let d = `M0 ${Y(T.events[0].level)}`; for (const e of T.events) d += `H${X(e.h)}V${Y(e.level)}`; d += 'H100';
  const line = `<svg viewBox="0 0 100 62" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" vector-effect="non-scaling-stroke"/></svg>`;
  return `<div class="track"><span>R</span><span>1</span><div>${line}${line}</div></div>`;
}
// 一天結束：稱號、今天的數字、差一點點就怎樣
function ending(D, C, ui) {
  const T = ui.today, { title, v, was } = ui.day.over, tip = almost(T, ui.day.kind), bits = [`電梯坐了 ${v.floors} 層`, C.pool.area && T.events.some((e) => e.id === 'swim') ? `池水 ${n1(C.water)} 度` : '', T.left == null ? '' : T.left >= 0 ? `垃圾車剩 ${T.left.toFixed(1)} 秒` : `垃圾車差 ${(-T.left).toFixed(1)} 秒`, T.ups ? `停電 ${T.out} 分鐘` : '', T.cups ? `收了 ${T.cups} 個杯子` : ''].filter(Boolean);
  const photo = ui.album ? `<figure class="pola"><img src="${ui.album}" width="960" height="720" alt="你和三個朋友在屋頂的合照"><figcaption data-out="cap">${esc(val('cap', D, C, ui))}</figcaption></figure>${ui.nosave ? '' : btn('album', 'album', '', '存下這張')}` : '';
  return `<div class="card">${photo}<p>今天的稱號</p><h3>${esc(title)}</h3><p>${bits.join('，')}。${was != null && was !== v.floors ? `上次電梯坐了 ${was} 層。` : ''}</p>${row(btn('live-go', 'live', '', '再過一天', true), ui.day.over.next && btn('other', 'kind', ui.day.over.next, `換${DAYS[ui.day.over.next].name}`), tip && btn('tip', 'tip', tip[2], tip[1], false, ` data-at="${tip[3] || ''}"`))}${tip ? `<p>${esc(tip[0])}</p>` : ''}</div>`;
}
// 院子裡做得成的都列出來，點一個就去。太多的話先列幾樣，院子玩具排前面
const YARD = { normal: ['去院子玩', '擺了什麼，這裡就有什麼。點一個，小人馬上去。'], lazy: ['去院子躺', '點一個，換個地方躺。'], storm: ['去院子搶救', '點一個，小人馬上穿雨衣衝出去。'], party: ['去院子玩', '點一個，四個人馬上出去。'] }, FEW = 9;
export function lit(ui) { const M = ui.today?.menu || [], e = ui.now?.ev, now = e?.key ? `${e.id}_${e.key}` : ''; return M.some((o) => o.v === now) ? now : asked(ui.day).slice(0, 2).join('_'); } // 選單上哪一個要亮著：正在做的那一個；沒在院子的時候，就是你今天點的那一個
function outing(T, ui) {
  const M = (T.menu ||= menu(T)), [h, note] = YARD[ui.day.kind], all = ui.wishes || M.length <= FEW + 2, now = lit(ui); if (!M.length) return '';
  return sec(h, few('w', 'wish', (all ? M : M.slice(0, FEW)).map(({ v, n, s }) => [v, n, s]), now, h) + row(!all && btn('wishes', 'wishes', '', zh`還有 ${M.length - FEW} 種`), btn('toys', 'tip', 'yard', '擺別的東西', false, ' data-at="items:院子玩具"')), note);
}
export function dayPanel(D, C, ui) {
  const tub = D.items.pool.some((i) => i.t === 'hottub'), { day, today: T } = ui, kind = DAYS[day.kind], E = T.events, hours = [8, 12, 16, 20, 24].filter((h) => h - T.start > 1), bare = FLOOR_LIST.filter((f) => emptyFloor(D, f)).map((f) => placeOf(D, f)).sort(), long = T.total % 60 > 44 ? `快${'一兩三四五六七八'[Math.floor(T.total / 60)]}分鐘` : `${'一兩三四五六七八'[Math.max(0, Math.floor(T.total / 60) - 1)]}分多鐘`;
  return `${head(ui, '住進去<wbr>過一天', day.over ? '' : `${T.crew.length ? '家裡有什麼，就玩什麼' : '你擺成怎樣，就怎樣住'}，${long}過完。`)}
    <section class="live">${day.over ? ending(D, C, ui) : `<div class="keys"><button class="btn" id="prev" data-do="jump" data-v="-1">上一件</button><button class="btn go" id="live-go" data-do="live" data-out="go">${val('go', D, C, ui)}</button><button class="btn" id="next" data-do="jump" data-v="1">下一件</button><button class="btn" id="pace" data-do="pace" data-out="pace">${val('pace', D, C, ui)}</button></div>${day.invite && day.kind !== 'party' ? row(btn('invite', 'kind', 'party', '叫朋友來開趴')) : ''}`}
      <div class="trip" id="trip" style="--sky:linear-gradient(90deg,${sky(T)})">${track(T)}<input type="range" id="hour" data-set="ui.hour" data-k="when" aria-label="今天幾點" min="${T.start}" max="${T.end}" step="0.05" value="${ui.hour}"><div class="hours" aria-hidden="true">${hours.map((h) => `<i style="left:${(100 * (h - T.start)) / (T.end - T.start)}%">${h}</i>`).join('')}</div></div>
      <p class="think" data-out="think"></p>
      <div class="sum four${(C.racks > 0) + (C.pool.area > 0 || tub) < 2 ? ' three' : ''}">${C.pool.area || tub ? stat(C.pool.area ? '現在的池水' : '按摩浴缸', 'warm', D, C, ui) : ''}${C.racks ? stat('機櫃在忙', 'load', D, C, ui) : ''}${stat(T.crew.length ? '社交電量' : '你的電量', 'juice', D, C, ui)}${stat('電梯坐了', 'rode', D, C, ui)}</div></section>
    ${bare.length ? `<section class="empty"><p>${bare.length > 4 ? '五層都還空著' : zh`${bare.map((i) => LEVEL[i]).join('、')}還空著`}，住起來會有回音。</p>${row(btn('fill', 'go', bare[0], `去設計 ${LEVEL[bare[0]]}`))}</section>` : ''}
    ${sec('換一種日子', `${few('kind', 'kind', Object.entries(DAYS).map(([k, v]) => [k, v.name]), day.kind, '哪一種日子')}<p class="soft">${kind.note}</p>`)}
    ${outing(T, ui)}
    ${T.crew.length ? sec('今天的客人', `<div class="pals">${PALS.map((p, i) => `<label for="pal-${i}"><span><i style="background:${p.shirt}"></i>${p.job}</span><input id="pal-${i}" data-pal="${i}" value="${esc(day.pals[i])}" maxlength="12" autocomplete="off" spellcheck="false" enterkeyhint="done"></label>`).join('')}</div>`, '改成你朋友的名字，他們就會來。名字只記在這台裝置。') : ''}
    ${sec('今天的行程', `<ol class="list plan" id="plan">${E.map((e, i) => `<li><button id="ev-${i}" data-do="event" data-v="${i}"><time>${hhmm(e.h)}</time>${esc(e.name)}</button><span>${LEVEL[e.level]}</span></li>`).join('')}</ol>`, '點一件，直接跳到那時候。')}
    ${day.had.length ? sec('拿過的稱號', `<ul class="medals">${day.had.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`, `住了 ${day.n + (day.over ? 1 : 0)} 天，拿到 ${day.had.length} 個，一共有 ${TITLE_COUNT} 個。換換家具、樓層或日子，會出現別的。`) : ''}
    ${sec('帶走這棟', `${row(btn('copy', 'copy', '', '複製房子介紹'))}<textarea id="plain" rows="8" readonly hidden aria-label="房子介紹"></textarea>`, '可以貼給朋友看。')}${onward(D, ui)}`;
}
