// 屋頂那一站：泳池多大、水要多熱、誰來燒水、電從哪裡來。
import { POOLS, LIMITS } from './plan.js';
import { POOL } from './words.js';
import { roofSkin } from './dress.js';
import { itemsTab } from './items.js';
import { pumpRows, powerRows, fixHeat } from './server.js';
import { titleAt, tabNow, tabBar, onward } from './stations.js';
import { stat, range, val } from './numbers.js';
import { n1, head, btn, sec, opt } from './ui.js';

function poolTab(D, C, ui) {
  const lane = D.pool.kind === 'lane', wet = C.pool.area > 0, tub = D.items.pool.some((i) => i.t === 'hottub'), auto = D.pool.temp == null, L = LIMITS;
  return `${sec('屋頂要哪一種', `<div class="opts">${Object.entries(POOLS).map(([k, p]) => opt('pool', 'pool.kind', k, D.pool.kind === k, p.name, POOL[k])).join('')}</div>${lane ? `${range('poolLen', '長度', 'pool.len', C.pool.len, [L.len[0], C.fr.pool.maxL, L.len[2]], 'len', D, C, ui)}${range('poolWide', '寬度', 'pool.w', C.pool.w, [L.w[0], C.fr.pool.maxW, L.w[2]], 'wide', D, C, ui)}${range('poolDepth', '水深', 'pool.depth', D.pool.depth, L.depth, 'depth', D, C, ui)}` : ''}${wet ? `<div class="sum">${stat('裝滿水的重量', 'hold', D, C, ui)}${stat('大約等於幾台休旅車', 'cars', D, C, ui)}</div>` : ''}`)}
    ${wet ? sec('水要多熱', `${range('poolTemp', '想要幾度', 'pool.temp', D.pool.temp ?? C.water, L.temp, 'want', D, C, ui, `<span data-out="warmline">${val('warmline', D, C, ui)}</span>`)}<div class="row" id="fixes">${fixHeat(C)}${auto ? '' : btn('warm-auto', 'warmAuto', '', '不指定，能多熱就多熱')}</div>`) : ''}
    ${wet ? sec('誰來燒水', `<ul class="count"><li class="solo"><span><b>AI 機房的熱</b><small>${C.give ? `${C.racks} 櫃機器，送上來 ${n1(C.give)} 千瓦` : C.racks ? '機房沒裝機房空調，熱送不上來' : '現在沒有機櫃，加幾櫃就會順便燒水'}</small></span></li></ul>${pumpRows(D)}`, '想更熱就多加幾台。池子越大，要的熱越多。') : ''}
    ${tub ? sec('按摩浴缸', range('tubTemp', '按摩浴缸幾度', 'pool.tub', C.tub, L.tub, 'tub', D, C, ui)) : ''}
    ${sec('電從哪裡來', powerRows(D), '前面幾片太陽能板會放在樓梯間的屋頂上，不佔甲板。')}`;
}
export function roofPanel(D, C, ui) {
  const tab = tabNow(D, ui); return `${head(ui, titleAt(D, 5), { pool: '要泡水還是要乘涼，在這裡決定。', skin: '池子、甲板、欄杆都能換。', items: '想躺、想烤肉、想看星星，都可以搬上來。' }[tab])}
    ${tabBar(D, ui)}${{ pool: poolTab, skin: (d, c, u) => roofSkin(d, u), items: (d, c, u) => itemsTab(d, c, u, 'pool') }[tab](D, C, ui)}${onward(D, ui)}`;
}
