// 地點那一站：一張台中的示意圖，點一個地方，3D 裡的周圍就換過去。這裡不談錢。
import { PLACES } from './places.js';
import { YARDS } from './sim.js';
import { onward } from './stations.js';
import { stat } from './numbers.js';
import { head, sec, seg, row, btn } from './ui.js';

// 左邊是海，右邊是山，中間一條台灣大道、一條捷運。只是示意，沒有照比例
const LAND = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="sea" d="M0 0H9C4 14 12 30 6 46S11 78 3 100H0z"/><path class="hill" d="M100 0V100H93C96 86 90 74 95 58S89 30 94 16 92 4 91 0z"/><path class="ridge" d="M22 8C26 26 19 44 23 62S18 84 21 94"/><path class="road" d="M9 40C24 45 36 50 64 63"/><path class="rail" d="M64 8C72 26 66 44 58 54S46 74 47 92"/></svg>`;
export function placePanel(D, C, ui) {
  const p = PLACES[D.area], y = YARDS[D.yard];
  return `${head(ui, p ? `蓋在${p.n}` : '房子要蓋在哪裡', p ? p.w : '台中十三個地方，點一個就搬過去看看。')}
    <section><div class="town" role="group" aria-label="台中的地圖">${LAND}<i style="left:3%;top:88%">海</i><i style="right:2%;top:6%">山</i><i style="left:22%;top:97%">大肚山</i>${Object.entries(PLACES).map(([id, a]) => `<button id="at-${id}" data-do="area" data-v="${id}" aria-pressed="${D.area === id}" aria-label="${a.n}" style="left:${a.x}%;top:${a.y}%"><i></i><span>${a.s}</span></button>`).join('')}</div>
      ${p ? `<p class="soft">附近有${p.near.join('、')}。圖上房子旁邊的東西，就是照那裡擺的。</p>${row(btn('no-area', 'area', '', '先不選'))}` : '<p class="soft">還沒選也可以先去估價，土地那一項會先空著。</p>'}</section>
    ${sec('院子留多大', `${seg('yard', 'yard', Object.entries(YARDS).map(([k, v]) => [k, v.n]), D.yard, '院子留多大')}<p class="soft">前面留 ${y.front} 公尺，後面留 ${y.rear} 公尺，${C.lot.side ? `左邊留 ${y.gap} 公尺，側面有窗。` : '左邊貼著鄰居，側面沒有窗。'}</p><div class="sum">${stat('地有多大', 'lot', D, C, ui)}</div>`)}${onward(D, ui)}`;
}
