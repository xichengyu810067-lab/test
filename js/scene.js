// 3D 場景的總管：收到新的設計狀態，就讓房子跟著變。
import * as THREE from 'three';
import { House } from './house.js';
import { View } from './view.js';
import { styled } from './paint.js';
import { roomsOf, tagsOf, FH, TANK } from './plan.js';
import { lay, spotsOf } from './rooms.js';
import { zonesIn, ZONES } from './yard.js';
import { Life } from './live.js';

const POSE = {
  dream: { az: -112, el: 13 }, land: { az: -128, el: 24 }, plan: { az: -110, el: 14 }, build: { az: -124, el: 13 }, cost: { az: -124, el: 13 }, fit: { az: -112, el: 13 }, furnish: { az: -114, el: 57 }, live: { az: -112, el: 11 }, follow: { az: -97, el: 10, near: 5.2 }, solo: { az: -114, el: 55 }, roof: { az: -116, el: 46 }, yard: { az: -122, el: 44 }, util: { az: -118, el: 12 },
};
const J = JSON.stringify;

export function createScene(el, hooks) {
  const house = new House(), view = new View(el, house, hooks); let was = null, S, life = null, room = null, now = null, util = null; // util：水電那一站要畫哪些管子、現在看哪一種
  const geo = (st) => ({ size: st.size, order: st.order, pool: st.pool, lot: st.lot, area: st.area, yard: st.yard, out: st.out, side: st.side, items: st.items, plans: st.plans, paint: st.paint });
  const tags = () => {
    const f = house.focus, fr = house.fr; if (util) return view.setLabels(util.pipes.tags.filter((t) => t[4].includes(util.sys)).map(([text, x, y, z], i) => ({ text, cls: i ? '' : 'hot', rank: i, at: [x, y, z] }))); if (f === 6) return view.setLabels(house.stage === 'furnish' ? [] : Object.entries(zonesIn(fr, now.R)).filter(([, [a, b, c, e]]) => c - a > 0.9 && e - b > 0.9).map(([id, [a, b, c, e]]) => ({ text: ZONES[id], cls: room === id ? 'hot' : '', rank: room === id ? -1 : 0, at: [id === 's' ? (a + c) / 2 : a + (c - a) * 0.36, 0.5, (b + e) / 2] }))); if (f != null) { const key = f === 5 ? 'pool' : house.order[f], y = house.floorY(f) + (f === 5 ? 0.4 : 1.25); return view.setLabels((['plan', 'fit'].includes(house.stage) && f < 5 ? tagsOf(key, fr) : roomsOf(key, house.pool, fr)).filter((r) => view.w > 560 || !r[4] || (room && r[5] === room)).map(([text, z, a, b, minor = 0, id]) => { const [x0, z0, x1, z1] = Array.isArray(z) ? z : fr.zones[z]; return { text, cls: room && id === room ? 'hot' : '', rank: room && id === room ? -1 : minor === 1 ? 2 : minor, at: [x0 + (x1 - x0) * a, y, z0 + (z1 - z0) * b] }; })); }
    if ((house.stage === 'plan' || (view.w > 560 && house.stage === 'dream')) && house.cut && house.roof.pool && house.pipePath) { const p = house.pipePath; return view.setLabels([{ text: view.w > 560 ? '機房廢熱送上泳池' : '廢熱暖池水', cls: 'hot', at: view.w > 560 ? p.tag : [p.tag[0], p.tag[1] - 2.6, p.tag[2]], when: () => !house.levels[4].side.left.full.visible }]); } // 左牆收起來才看得到管子，看不到就不標。窄畫面往下放，才不會蓋住泳池
    view.setLabels([]);
  };
  const rise = (floors) => { const L = house.levels.filter((l) => floors.includes(l.floor)); view.tween(520, (q) => { for (const l of L) for (const g of [l.inner.full, l.inner.cut, l.loose]) g.scale.y = Math.max(0.02, q); }, () => view.dirty(true)); }; // 新的牆和家具從地上長出來
  const flat = { az: -99, el: 60, pad: 1.06 }; // 窄畫面看單層：讓長邊橫著放，圖才夠大
  const pose = (st, turned) => view.aim({ ...(st.stage === 'live' ? (st.follow ? POSE.follow : POSE.live) : st.focus != null && view.w < 560 ? (st.focus === 5 ? { ...flat, pad: 1 } : flat) : st.focus === 5 ? POSE.roof : st.focus === 6 ? POSE.yard : st.focus != null ? (st.stage === 'furnish' ? POSE.furnish : POSE.solo) : { ...POSE[st.stage], az: st.cut ? POSE[st.stage].az : -150 }), ...(turned ? view.angle() : {}) }, was ? 950 : 0); // turned：使用者自己轉過，只重新取景，角度留著

  const land = () => { house.show(); view.tween(1150, (q) => { house.show(); house.drop(q); }, () => { house.show(); view.dirty(true); }); };
  let lot0 = null; // 開始拉院子的滑桿以前多大
  function update(st) {
    now = st.yard; if (st.pull && was && !was.pull) lot0 = J(was.lot); util = st.stage === 'util' ? st : null; const first = !was, chg = (k) => first || J(was[k]) !== J(st[k]); let shadow = false;
    const whole = first || chg('size') || chg('style') || chg('deco') || chg('side'), moved = chg('k') || chg('cut'); // whole：整棟重建
    const stage = chg('stage'), focus = chg('focus'), prevFocus = was?.focus ?? null, prevStage = was?.stage;
    house.stage = st.stage; house.pool = st.pool; house.cut = st.cut; house.progress = st.stage === 'build' ? st.k : 1; if (chg('got')) shadow = house.bring(st.got || null);
    const want = house.goal = st.stage === 'plan' && st.focus == null ? 1.15 : 0;
    if (whole) { S = styled(st.style, st.deco); house.focus = st.focus; house.explode = want; house.rebuild(geo(st), S); view.sunAt(); shadow = true; }
    else {
      const cut = chg('plans') ? house.order.filter((k) => J(was.plans[k]) !== J(st.plans[k])) : []; if (cut.length) { house.replan(cut, st); rise(cut); shadow = true; }
      const wet = chg('paint') ? house.order.filter((k) => !cut.includes(k) && J(was.paint[k]) !== J(st.paint[k])) : []; if (wet.length) { house.replan(wet, st); cut.push(...wet); shadow = true; } // 只換地板和牆：那幾層重蓋，但不用再長一次
      if (chg('order')) { house.reorder(st.order); const from = house.levels.map((l) => l.lift); view.tween(620, (q) => { house.levels.forEach((l, i) => { l.lift = from[i] * (1 - q); }); house.settle(); }, () => { tags(); view.dirty(true); }); shadow = true; }
      if (chg('lot') || chg('area') || chg('yard') || chg('out')) { house.setSite(st); view.sunAt(view.sunNow); if (chg('area') && st.area && st.stage === 'land' && !stage) land(); shadow = true; } // 換一區：整棟搬過去，一層一層落下來
      if (chg('pool')) { house.setPool(st.pool, st.items.pool); shadow = true; }
      if (chg('items') && !st.quiet) { for (const k of Object.keys(st.items)) if (!cut.includes(k) && J(was.items[k]) !== J(st.items[k])) house.setItems(k, st.items[k]); shadow = true; }
    }
    house.util.set(util?.pipes, st.sys, S); if (first || chg('warm') || chg('tub')) house.temper(st.warm, st.tub);
    if (stage || focus) {
      house.focus = st.focus; const a = prevFocus, b = st.focus;
      if (!first && b != null && a == null && prevStage !== 'build') { house.sliding = true; house.show(); view.tween(620, (q) => house.part(b, q), () => { house.sliding = false; house.part(b, 0); house.show(); view.dirty(true); }); }
      else if (!first && a != null && b == null && st.stage !== 'build') { house.show(); view.tween(700, (q) => house.part(a, 1 - q), () => view.dirty(true)); }
      else if (!first && a != null && b != null && a !== b) { const d = house.floorY(b) - house.floorY(a); view.cam.position.y += d; view.ctl.target.y += d; }
      else if (stage && prevStage === 'build' && was.k < 0.99 && b == null) land(); // 蓋到一半就離開：剩下的直接落定
      if (b != null || focus) view.ride(b ?? (prevFocus ?? 1), 1000);
    }
    if (house.explode !== want && !whole) { const e0 = house.explode; view.tween(750, (q) => { house.explode = e0 + (want - e0) * q; house.settle(); }, () => { tags(); view.dirty(true); }); }
    view.edit = st.stage === 'furnish' && st.focus != null;
    life ||= new Life(view, house); const live = st.stage === 'live'; if (live) { life.names = st.pals; life.load(st.day); life.enter(); if (stage && !first) view.setHour(st.hour, 700, st.storm); } else life.leave();
    if (!house.sliding) house.show(); house.lights(view.k); if (live) life.act(st.now, 0, true); else if (first || chg('night') || was.stage === 'live') view.setNight(st.night, first ? 0 : 900);
    if (first || stage || focus || chg('size') || chg('cut') || chg('follow')) pose(st); else if ((st.stage === 'land' || st.focus === 6) && !st.pull && (chg('lot') || chg('area') || (was.pull && lot0 !== J(st.lot)))) pose(st, st.focus === 6 && view.user); // 滑桿放開才重新取景
    room = st.focus != null && st.focus !== 5 ? st.room : null; if (st.focus === 6) { tags(); if (!st.sel) { view.select(null); if (room && ZONES[room] && st.stage === 'fit') view.outline([zonesIn(house.fr, st.yard.R)[room]]); } } else tags(); if (!st.sel && st.focus !== 6) { view.select(null); const r = room && spotsOf(lay(house.order[st.focus], house.fr)).find((q) => q.id === room); if (r) view.outline(r.cells); } const { day, now: seen, ...flatSt } = st; was = { ...flatSt, items: JSON.parse(J(st.items)), order: [...st.order], pool: { ...st.pool } }; view.dirty(shadow || stage || focus || moved); if (!warm) warm = setTimeout(prepare, live ? 0 : 2500);
  }
  // 過一天的燈比較多，畫面程式先在背後編好，走進去才不會頓一下
  let warm = 0; function prepare() { if (life.on) return; const set = [...house.levels, house.roof].flatMap((l) => [[l.lamp, true], [l.lamp2, false]]).concat([[life.lamp, true]]), was = set.map(([l]) => l.visible); set.forEach(([l, v]) => { l.visible = v; }); view.renderer.compile(view.scene, view.cam); set.forEach(([l], i) => { l.visible = was[i]; }); }
  view.who = (ray) => { if (!life?.on) return false; let b = null; [life.me, ...life.pals].forEach(({ root }, i) => { if (!root.visible) return; const p = root.position.clone(); p.y += 0.8; const d = ray.ray.distanceToPoint(p); if (d < (b ? b.d : 0.75)) b = { d, i }; }); if (!b) return false; hooks.poke?.(b.i - 1); return true; }; // -1 是自己，0 到 2 是朋友
  // 大合照：擺回拍照那一刻，用另一台相機拍一張，再擺回現在。都在同一格裡做完，畫面不會閃
  function photo(day) {
    const e = day.events.find((x) => x.id === 'photo'), now = life?.s, r = view.renderer; if (!life?.on || !e || !now) return null; const small = Math.min(r.domElement.width, (r.domElement.height * 4) / 3) < 960; if (small) r.setDrawingBufferSize(960, 720, 1); life.act(day.at(e.t + (e.t1 - e.t) * 0.7), 0, true);
    const c = document.createElement('canvas'), src = r.domElement, W = src.width, H = src.height, cw = Math.min(W, (H * 4) / 3), ch = (cw * 3) / 4, z = e.spots.reduce((n, p) => n + p[1], 0) / e.spots.length, x = e.spots[0][0], far = Math.max(2.3, x - 0.3), to = new THREE.Vector3(x, house.floorY(5) + 1.34, z), cam = new THREE.PerspectiveCamera((2 * Math.atan((1.5 * H) / ch / far) * 180) / Math.PI, W / H, 0.1, 400); // 相機架在屋頂另一邊，隔著泳池拍
    cam.position.set(x - far, to.y + 0.12, z); cam.lookAt(to); if (life.deco) life.deco.halo.material.opacity *= 0.3; r.shadowMap.needsUpdate = true; r.render(view.scene, cam); c.width = 960; c.height = 720; const g = c.getContext('2d'), sky = g.createLinearGradient(0, 0, 0, 720); sky.addColorStop(0, view.look.a); sky.addColorStop(1, view.look.b); g.fillStyle = sky; g.fillRect(0, 0, 960, 720); g.drawImage(src, (W - cw) / 2, (H - ch) / 2, cw, ch, 0, 0, 960, 720);
    if (small) r.setDrawingBufferSize(view.w, view.h, view.sharp()); life.act(now, 0, true); r.shadowMap.needsUpdate = true; r.render(view.scene, view.cam); return c; // 畫面比照片小的時候（手機），先放大再拍，拍完縮回來
  }
  return { update, view, house, photo, talker: () => life?.talker() ?? -1, call: (names) => { if (life) { life.names = names; life.words = null; life.talk(); } }, act: (s, dt, snap) => { life?.act(s, dt, snap); life?.pace(dt); }, poke: (t, who) => life?.poke(t, who), pause: () => life?.pace(0), home: () => { if (was) pose(was); }, nudge(id, x, z, r) { house.place(id, x, z, r); view.dirty(true); }, settled(items, floor) { was.items[floor] = JSON.parse(J(items)); }, THREE, FH, TANK };
}
