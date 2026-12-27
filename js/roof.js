// 屋頂那一站：泳池多大、水要多熱、誰來燒水。
import { POOLS, LIMITS } from './plan.js';
import { POOL } from './words.js';
import { roofSkin } from './dress.js';
import { itemsTab } from './items.js';
import { pumpRows, fixHeat } from './server.js';
import { titleAt, tabNow, tabBar, onward } from './stations.js';
import { stat, range, val } from './numbers.js';
import { flip } from './utilpanel.js';
import { ledger, boilGas } from './use.js';
import { utilNow } from './util.js';
import { n0, n1, head, row, btn, sec, opt } from './ui.js';

function poolTab(D, C, ui) {
  const u = utilNow(D), gas = boilGas(ledger(D, C)), fire = u.gas === 'none' ? '' : `<ul class="gear">${flip('fire-pool', 'tap', 'pool', u.tap.pool, '瓦斯鍋爐', !u.tap.pool ? '水冷的時候，一個下午就燒熱。' : gas >= 1 ? `平均一個月燒 ${n0(gas)} 度瓦斯` : '別的熱就夠了，它先休息')}</ul>`;
  const lane = D.pool.kind === 'lane', wet = C.pool.area > 0, tub = D.items.pool.some((i) => i.t === 'hottub'), auto = D.pool.temp == null, L = LIMITS;
  return `${sec('屋頂要哪一種', `<div class="opts">${Object.entries(POOLS).map(([k, p]) => opt('pool', 'pool.kind', k, D.pool.kind === k, p.name, POOL[k])).join('')}</div>${lane ? `${range('poolLen', '長度', 'pool.len', C.pool.len, [L.len[0], C.fr.pool.maxL, L.len[2]], 'len', D, C, ui)}${range('poolWide', '寬度', 'pool.w', C.pool.w, [L.w[0], C.fr.pool.maxW, L.w[2]], 'wide', D, C, ui)}${range('poolDepth', '水深', 'pool.depth', D.pool.depth, L.depth, 'depth', D, C, ui)}` : ''}${wet ? `<div class="sum">${stat('裝滿水的重量', 'hold', D, C, ui)}${stat('大約等於幾台休旅車', 'cars', D, C, ui)}</div>` : ''}`)}
    ${wet ? sec('水要多熱', `${range('poolTemp', '想要幾度', 'pool.temp', D.pool.temp ?? C.water, L.temp, 'want', D, C, ui, `<span data-out="warmline">${val('warmline', D, C, ui)}</span>`)}<div class="row" id="fixes">${fixHeat(C)}${auto ? '' : btn('warm-auto', 'warmAuto', '', '不指定，能多熱就多熱')}</div>`) : ''}
    ${wet ? sec('誰來燒水', `<ul class="count"><li class="solo"><span><b>AI 機房的熱</b><small>${C.give ? `${C.racks} 櫃機器，送上來 ${n1(C.give)} 千瓦` : C.kw >= 0.05 ? '機房沒裝機房空調，熱送不上來' : C.racks ? '機櫃是空的，沒有熱可以送' : '現在沒有機櫃，加幾櫃就會順便燒水'}</small></span></li></ul>${pumpRows(D)}${fire}`, `現在水溫 <b data-out="water">${val('water', D, C, ui)}</b>。想更熱就多加幾台，池子越大，要的熱越多。`) : C.pumps.length ? sec('屋頂的熱泵', pumpRows(D), '現在沒有泳池可以燒。留著等泳池回來，或先收掉。') : ''}
    ${tub ? sec('按摩浴缸', range('tubTemp', '按摩浴缸幾度', 'pool.tub', C.tub, L.tub, 'tub', D, C, ui)) : ''}
    ${sec('發電機、太陽能板和水塔', row(btn('to-power', 'tip', 'util', '選發電機和太陽能板', false, ' data-at="power"'), btn('to-tank', 'tip', 'util', '選水塔幾噸', false, ' data-at="water"')), '這幾樣都在「水電」那一站選，選好會自己放上來。')}`;
}
export function roofPanel(D, C, ui) {
  const tab = tabNow(D, ui); return `${head(ui, titleAt(D, 5), { pool: '要泡水還是要乘涼，在這裡決定。', skin: '池子、甲板、欄杆都能換。', items: '想躺、想烤肉、想看星星，都可以搬上來。' }[tab])}
    ${tabBar(D, ui)}${{ pool: poolTab, skin: (d, c, u) => roofSkin(d, u), items: (d, c, u) => itemsTab(d, c, u, 'pool') }[tab](D, C, ui)}${onward(D, ui)}`;
}
