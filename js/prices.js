// 單價表：每一樣東西的 [便宜抓, 均價, 貴一點]，單位是萬元。2026 年 12 月查的台灣和台中行情，來源列在最下面。
export const AS_OF = '2026 年 12 月';
// 土地：每坪
export const LAND = {
  z14: [57, 61, 67], z13: [53, 57, 65], nt: [61, 68, 85], sn: [53, 64, 80], z7: [70, 80, 90], bz: [45, 50, 59],
  old: [37, 48, 60], tp: [24, 31, 40], sl: [22, 26, 34], xt: [51, 66, 78], wr: [43, 52, 75], fy: [27, 35, 50],
  qs: [20, 23, 30],
};
// 蓋房子、裝潢和設備。rc、out_、floor_、wall_、base_ 每坪，part_ 每公尺，pool_m2 和 windows 每平方公尺，pool_beam 每噸，line 每 10 千瓦，design 是百分比，其他每件或每間
export const WORK = {
  rc: [14, 18, 23], design: [3, 7, 12], survey: [25, 50, 110], pool_base: [90, 150, 250], pool_m2: [5, 8, 12], pool_beam: [1, 2, 4],
  jet: [130, 200, 320], garden: [25, 50, 110], yard: [0.8, 1.8, 4], gate: [20, 45, 100], hex: [10, 18, 35], pv: [5, 6.5, 8],
  batt: [12, 22, 33], charger: [3, 5, 10], lift_s: [70, 100, 170], lift_m: [95, 140, 220], lift_l: [115, 165, 270], lift_glass: [150, 270, 450],
  ac_s: [2.6, 4.2, 7], ac_l: [5, 7.5, 12], ac_duct: [5.5, 8, 12], erv: [16, 30, 50], curtain: [0.6, 1.2, 2.5], curtain_e: [1, 2.1, 4],
  lock: [0.8, 2.2, 4], cam: [2.5, 4.5, 8], robot: [0.9, 2, 3.8], dehumid: [0.7, 1.8, 3], water: [5, 12, 20], boiler: [7, 10, 16],
  smart: [25, 50, 120], wifi: [6, 14, 28], gen: [30, 55, 95], rain: [3, 7, 15], windows: [0.9, 1.5, 2.8], garage: [4, 7.5, 17],
  floor_wood: [0.35, 0.6, 1.2], floor_herring: [0.6, 0.95, 1.6], floor_tatami: [0.35, 0.65, 1.2], floor_terrazzo: [0.55, 1, 1.6], floor_flower: [0.65, 1, 1.6], floor_marble: [1.4, 2.5, 4.8],
  floor_hex: [0.75, 1.1, 1.6], floor_check: [0.55, 0.8, 1.25], floor_tile: [0.65, 1, 1.8], floor_mosaic: [0.8, 1.2, 2], floor_cement: [0.25, 1, 1.6], floor_carpet: [0.18, 0.4, 0.9],
  floor_grass: [0.1, 0.18, 0.3], floor_epoxy: [0.6, 0.95, 1.6], wall_paint: [0.09, 0.15, 0.26], wall_brick: [0.4, 0.75, 1.2], wall_conc: [0.25, 0.55, 1.2], wall_plank: [0.5, 1, 1.8],
  wall_rock: [1.8, 3.2, 6], wall_subway: [0.55, 0.85, 1.25], wall_scale: [0.9, 1.4, 2.2], wall_paper: [0.1, 0.2, 0.45], wall_mural: [0.25, 0.5, 1.2], out_paint: [0.3, 0.45, 0.75],
  out_brick: [0.7, 1, 1.55], out_ding: [0.5, 0.7, 1.05], out_conc: [0.55, 0.9, 2.5], out_plank: [0.8, 1.3, 2.1], out_rock: [1.4, 2.5, 4.5], out_tile: [0.55, 0.85, 1.3],
  out_mural: [0.6, 1.05, 1.9], part_glass: [1.4, 2.5, 4.2], part_light: [0.35, 0.5, 0.8], part_brick: [0.7, 1.05, 1.4], part_low: [0.4, 0.8, 1.8], door: [0, 0.6, 1.5],
  deck: [0.95, 1.3, 1.7], base_basic: [1.6, 2.5, 3.5], base_mid: [4.4, 6, 8.2], base_high: [9, 11.5, 17.2], bath: [4, 6.5, 11], wetroom: [1, 2.2, 3.8],
  sound: [1.8, 4, 8.5], stairfin: [4, 7.8, 15], gpu8: [700, 830, 1050], gpu8x: [1250, 1750, 2500], gpu4: [285, 335, 600], mini: [90, 108, 135],
  nas: [85, 115, 170], net: [14, 30, 75], empty: [3, 5, 15], crac: [38, 65, 110], ups: [22, 40, 75], gas: [20, 40, 80],
  room: [30, 60, 130], perrack: [5, 12, 30], line: [3, 7, 15], floor_plain: [0.25, 0.35, 0.45], gasboiler: [3.1, 4.2, 5.4], fan: [0.28, 0.6, 1.2],
  floor_rubber: [0.2, 0.28, 0.5], garage_fancy: [8, 12, 20],
};
// 家具家電和機器：每件
export const STUFF = {
  sofa: [2, 5, 12], armchair: [0.4, 1, 3], coffee: [0.3, 0.9, 2], tv: [6, 13, 30], lamp: [0.17, 0.4, 2.5], cornersofa: [2.5, 6.5, 15], massage: [4, 9, 24],
  hangchair: [0.3, 0.8, 2.7], beanbag: [0.2, 0.4, 0.8], fireplace: [1.4, 3, 7], shelf: [1.5, 3, 5], rackshelf: [0.3, 0.5, 0.9], plant: [0.2, 0.4, 1.2], rug: [0.5, 1, 3.7],
  roundrug: [0.25, 0.8, 2.2], tree: [0.9, 1.5, 3.5], pendant: [0.5, 1.5, 5], neon: [0.4, 1.2, 3], disco: [0.3, 0.5, 0.8], telescope: [1, 3.5, 8], growshelf: [0.6, 1.2, 2.5],
  giantduck: [0.3, 2, 6], dining: [0.9, 2, 5], island: [10, 20, 45], kitchen: [11, 22, 42], fridge: [3.5, 7, 13], bar: [3, 5.5, 10], longtable: [1.8, 4, 7.5],
  sideboard: [0.8, 2, 3.5], minikitchen: [6, 11, 20], vending: [4, 8, 20], bed: [2.5, 5, 15], wardrobe: [2.5, 4, 6.5], dresser: [0.3, 1.2, 4.5], islandCloset: [2, 4.5, 8],
  singlebed: [0.8, 2, 4.5], bunk: [1.5, 3.3, 8], mirror: [0.2, 0.4, 1.2], tent: [0.1, 0.3, 0.5], slide: [0.4, 1, 1.9], toys: [0.2, 0.6, 1], tub: [3.5, 6, 16],
  vanity: [2.2, 4.5, 8.5], shower: [2, 4, 8], toilet: [1.6, 2.8, 8], basin: [0.8, 1.8, 3.5], washer: [4, 7, 11.5], sauna: [9, 18, 33], laundry: [4, 7, 11],
  dryrack: [0.05, 0.15, 0.2], desk: [7, 11, 25], smalldesk: [0.5, 1.5, 4], board: [0.4, 0.7, 1.8], bench: [0.7, 2.2, 3.8], printer: [1, 2.5, 7], easel: [0.2, 0.5, 1.2],
  meet: [0.5, 1.2, 2.6], coffeebar: [1.8, 4, 10], cinema: [8, 17, 45], recliner: [0.8, 1.8, 5], sofabed: [0.7, 2, 6.5], piano: [2.3, 4, 10.8], arcade: [1.4, 3, 9.9],
  popcorn: [0.5, 1.2, 2.1], karaoke: [2, 4.5, 10], esports: [7, 12, 25], claw: [0.9, 3, 5], mahjong: [2.1, 3.6, 7], billiard: [1.5, 8, 12], pingpong: [0.8, 2, 3.6],
  darts: [1.1, 3.8, 8.5], drums: [2.2, 5, 10], guitar: [1.7, 3, 9], grandpiano: [22, 45, 70], dj: [3.5, 8, 17], treadmill: [1, 4, 7], powerrack: [0.7, 2.5, 6.5],
  dumbbell: [0.9, 1.5, 3], mat: [0.05, 0.1, 0.3], punchbag: [0.6, 1, 2], spinbike: [0.6, 2, 4.5], climbwall: [4, 8, 15], trampoline: [0.12, 0.3, 0.6], tatami: [2, 4.1, 8.5],
  teatable: [1.5, 4, 9], altar: [3.5, 8, 20], cattree: [0.12, 0.3, 1.8], dogbed: [0.1, 0.3, 0.6], aquarium: [1.5, 4, 10], car: [92, 185, 250], charger: [3, 5, 10],
  toolcab: [0.8, 2.3, 4], bike: [1.3, 4, 11], shoes: [1, 2.6, 4.7], stool: [0.1, 0.3, 0.8], lounger: [0.25, 0.5, 2], umbrella: [0.15, 0.4, 1.1], bbq: [2.3, 5, 10],
  outsofa: [0.7, 2, 4], outdining: [0.7, 2, 4.5], hottub: [16, 30, 60], planter: [0.4, 0.7, 1.8], gazebo: [5, 11, 24], swing: [0.7, 1.3, 2.8], firepit: [0.4, 0.8, 1.5],
  veggie: [0.3, 0.7, 1.2], outscreen: [0.8, 3, 4.5], rack: [700, 830, 1050], rackx: [1250, 1750, 2500], rackf: [2790, 3310, 4160], rack4: [285, 335, 600], rackm: [90, 108, 135],
  rackd: [85, 115, 170], rackn: [14, 30, 75], rack0: [3, 5, 15], crac: [38, 65, 110], ups: [22, 40, 75], gas: [20, 40, 80], hp_s: [8, 12, 19],
  hp_m: [12, 18, 30], hp_l: [17, 25, 42], battery: [12, 22, 33], solar: [2.2, 2.86, 3.52], genset: [30, 55, 95], cdu: [220, 400, 760], panel: [2.75, 5, 9.5],
  outshower: [0.825, 1.5, 2.85],
};
// 用電：每個月前 2000 度、超過以後，一度幾元；fee 是基本費
export const POWER = { first: 3.3, over: 4.34, fee: 75 };
// 最近真的賣掉的五樓電梯透天：地幾坪、建物幾坪、多少萬
export const SOLD = [
  { n: '北屯敦化三街', when: '2026-06', land: 50.9, floor: 123.5, v: 6980 },
  { n: '北屯豐德二街', when: '2026-06', land: 46.2, floor: 118, v: 8188 },
  { n: '西屯西苑三街', when: '2026-06', land: 45.2, floor: 113.4, v: 6358 },
  { n: '豐原豐南街', when: '2025-04', land: 41.7, floor: 113.9, v: 3928 },
];
// 價錢從哪裡來：[哪一類, [[標題, 網址]…]]
export const SOURCES = [
  ['土地', [
    ['內政部實價登錄：台中市買賣，登記到 2026 年 12 月', 'https://plvr.land.moi.gov.tw/DownloadOpenData'],
    ['內政部都市地價指數，第 66 期', 'https://www.ncscre.nccu.edu.tw/node/9665'],
    ['591：北屯區住宅用地開價', 'https://land.591.com.tw/list?region=8&type=2&kind=11&section=103&urban_land_use_zone=1&acreage=35_100'],
    ['591：南屯區住宅用地開價', 'https://land.591.com.tw/list?region=8&type=2&kind=11&section=105&urban_land_use_zone=1&acreage=35_100'],
    ['旺得富：台中標地，零碎土地被自建的人買走', 'https://wantrich.chinatimes.com/news/20250909900528-420501'],
  ]],
  ['蓋房子和屋頂', [
    ['標準建築：自地自建一坪多少錢', 'https://std-build.com/blog/self-build-guide'],
    ['能璽工程：台中住宅造價', 'https://www.nx-building.com.tw/blog/selfbuilt'],
    ['匠心室內設計：60、80、100 坪試算表', 'https://www.jx-idesign.com.tw/blog/selfbuiltcost'],
    ['大台中危老建築諮商中心：台中透天重建每坪多少', 'https://trctaichung.com/weilao-yiping-duoshao/'],
    ['台中市建築開發公會：2026 年第四季工程行情', 'https://www.arcnet.org.tw/news_details?id=1434&locale=zh-TW'],
    ['主計總處：營造工程物價指數', 'https://ws.dgbas.gov.tw/001/Upload/463/relfile/11022/235545/pricebook.pdf'],
    ['上群休閒水藝：家庭泳池造價', 'https://apools.pixnet.net/blog/posts/1030941527'],
    ['凱藝景觀：景觀工程行情', 'https://www.kaiyi-garden.com/paper/share_index.php?id=12084&useno=kaiyigarden&title_id=11267'],
  ]],
  ['裝潢', [
    ['裝潢價格資料庫：泥作與磁磚', 'https://sites.google.com/view/renewhouse/%E8%A3%9D%E6%BD%A2%E5%83%B9%E6%A0%BC%E7%B8%BD%E8%A1%A8/%E6%B3%A5%E4%BD%9C%E8%88%87%E7%A3%81%E7%A3%9A%E5%B7%A5%E7%A8%8B'],
    ['裝潢價格資料庫：木作與地板', 'https://sites.google.com/view/renewhouse/%E8%A3%9D%E6%BD%A2%E5%83%B9%E6%A0%BC%E7%B8%BD%E8%A1%A8/%E6%9C%A8%E4%BD%9C%E8%88%87%E5%9C%B0%E6%9D%BF%E5%B7%A5%E7%A8%8B'],
    ['OPEN Design：牆壁裝潢九種做法', 'https://www.openworld.tv/blog/wall-finishes.html'],
    ['OPEN Design：貼磁磚行情', 'https://www.openworld.tv/blog/tile-installation.html'],
    ['樂居：大理石價格', 'https://largehomeai.com/news/marble-price-guide'],
    ['PRO360：毛胚屋裝潢費用', 'https://www.pro360.com.tw/price/unfinished_house_decorating'],
    ['PRO360：外牆拉皮', 'https://www.pro360.com.tw/price/exterior_facelift'],
    ['易估網：各縣市裝潢每坪多少', 'https://xn--tpqu17cmwq.tw/renovation-cost-2026'],
  ]],
  ['電梯、熱泵和太陽能', [
    ['greencity：家用電梯價格', 'https://greencity.tw/home-elevator-price'],
    ['OPEN Design：透天電梯價格', 'https://www.openworld.tv/blog/detached-house-elevator-price-guide.html'],
    ['BigGo 比價：泳池熱泵', 'https://biggo.com.tw/s/%E6%B3%B3%E6%B1%A0%E7%86%B1%E6%B3%B5/'],
    ['1st Direct Pools：泳池熱泵售價和規格', 'https://www.1stdirectpools.com/inverx20-inverter-heat-pump'],
    ['Garden PAC：泳池熱泵型錄', 'https://cdn.shopify.com/s/files/1/2004/5683/files/GARDEN-PAC-InverTech-Brochure-English-2019World-Of-Pools.pdf'],
    ['PRO360：太陽能板安裝費用', 'https://www.pro360.com.tw/price/solar_system'],
    ['易估網：冷氣安裝費用', 'https://xn--tpqu17cmwq.tw/hvac-cost-guide'],
  ]],
  ['AI 機房', [
    ['VRLA Tech：2026 年一台 AI 伺服器多少錢', 'https://vrlatech.com/how-much-does-an-ai-server-cost-2026/'],
    ['原價屋：線上估價單', 'https://www.coolpc.com.tw/evaluate.php'],
    ['BigGo 比價：RTX PRO 6000 顯示卡', 'https://biggo.com.tw/s/RTX%20PRO%206000%20Blackwell%2096GB/'],
    ['GPUSmith：HGX B300 價格', 'https://gpusmith.com/articles/nvidia-hgx-b300-price-specs'],
    ['BigGo 比價：DGX Spark', 'https://biggo.com.tw/s/dgx%20spark/'],
    ['BigGo 比價：42U 機櫃', 'https://biggo.com.tw/s/42U%20%E6%A9%9F%E6%AB%83/'],
    ['凱茂資訊：台中機房建置費用', 'https://www.kmau.com.tw/lp/datacenter-taichung.html'],
    ['NVIDIA：DGX B300 使用手冊，看耗電', 'https://docs.nvidia.com/dgx/dgxb300-user-guide/introduction-to-dgxb300.html'],
  ]],
  ['家具家電', [
    ['IKEA 台灣：布沙發', 'https://www.ikea.com.tw/zh/products/sofas/fabric-sofas'],
    ['BigGo 比價：三人沙發', 'https://biggo.com.tw/s/%E4%B8%89%E4%BA%BA%E6%B2%99%E7%99%BC/'],
    ['飛比價格：人體工學椅', 'https://feebee.com.tw/s/%E4%BA%BA%E9%AB%94%E5%B7%A5%E5%AD%B8%E6%A4%85/'],
    ['PRO360：訂製沙發', 'https://www.pro360.com.tw/price/custom_made_sofas'],
    ['OPEN Design：系統櫃行情', 'https://www.openworld.tv/blog/system-cabinet.html'],
    ['OPEN Design：廚房翻新費用', 'https://www.openworld.tv/blog/kitchen-renovation-cost-guide.html'],
    ['BigGo 比價：滾筒洗衣機', 'https://biggo.com.tw/s/%E6%BB%BE%E7%AD%92%E6%B4%97%E8%A1%A3%E6%A9%9F/'],
  ]],
];
