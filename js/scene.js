// 3D 場景的總管：收到新的設計狀態，就讓房子跟著變。
import * as THREE from 'three';
import { House } from './house.js';
import { View } from './view.js';
import { STYLES } from './styles.js';
import { roomsOf, FH, TANK } from './plan.js';
import { Life } from './live.js';

const POSE = {
  dream: { az: -112, el: 13 }, land: { az: -128, el: 24 }, plan: { az: -110, el: 14 }, build: { az: -124, el: 13 }, fit: { az: -112, el: 13 }, furnish: { az: -114, el: 57 }, live: { az: -112, el: 11 }, follow: { az: -97, el: 10, near: 5.2 }, solo: { az: -114, el: 55 }, roof: { az: -116, el: 46 },
};
const J = JSON.stringify;

export function createScene(el, hooks) {
  const house = new House(), view = new View(el, house, hooks); let was = null, S, life = null;
  const geo = (st) => ({ size: st.size, order: st.order, racks: st.racks, pool: st.pool, lot: st.lot, side: st.side, items: st.items });
  const tags = () => {
    const f = house.focus, fr = house.fr; if (f != null) { const key = f === 5 ? 'pool' : house.order[f], y = house.floorY(f) + (f === 5 ? 0.4 : 1.25); return view.setLabels(house.stage === 'build' ? [] : roomsOf(key, house.pool, fr.key).filter((r) => view.w > 560 || !r[4]).map(([text, z, a, b]) => { const [x0, z0, x1, z1] = fr.zones[z]; return { text, at: [x0 + (x1 - x0) * a, y, z0 + (z1 - z0) * b] }; })); }
    if ((house.stage === 'plan' || (view.w > 560 && house.stage === 'dream')) && house.cut && house.roof.pool) { const p = house.pipePath; return view.setLabels([{ text: view.w > 560 ? '機房廢熱送上泳池' : '廢熱暖池水', cls: 'hot', at: view.w > 560 ? p.tag : [p.tag[0], p.tag[1] - 2.6, p.tag[2]], when: () => !house.levels[4].side.left.full.visible }]); } // 左牆收起來才看得到管子，看不到就不標。窄畫面往下放，才不會蓋住泳池
    view.setLabels([]);
  };
  const flat = { az: -99, el: 60, pad: 1.06 }; // 窄畫面看單層：讓長邊橫著放，圖才夠大
  const pose = (st) => view.aim(st.stage === 'live' ? (st.follow ? POSE.follow : POSE.live) : st.focus != null && view.w < 560 ? flat : st.focus === 5 ? POSE.roof : st.focus != null ? (st.stage === 'furnish' ? POSE.furnish : POSE.solo) : { ...POSE[st.stage], az: st.cut ? POSE[st.stage].az : -150 }, was ? 950 : 0);

  function update(st) {
    const first = !was, chg = (k) => first || J(was[k]) !== J(st[k]); let shadow = false;
    const whole = first || chg('size') || chg('style') || chg('side'), moved = chg('k') || chg('cut') || chg('later'); // whole：整棟重建
    const stage = chg('stage'), focus = chg('focus'), prevFocus = was?.focus ?? null, prevStage = was?.stage;
    house.stage = st.stage; house.pool = st.pool; house.cut = st.cut; house.progress = st.stage === 'build' ? st.k : 1; house.later = st.later;
    const want = house.goal = st.stage === 'plan' && st.focus == null ? 1.15 : 0;
    if (whole) { S = STYLES[st.style]; house.focus = st.focus; house.explode = want; house.rebuild(geo(st), S); view.sunAt(); shadow = true; }
    else {
      if (chg('order')) { house.reorder(st.order); const from = house.levels.map((l) => l.lift); view.tween(620, (q) => { house.levels.forEach((l, i) => { l.lift = from[i] * (1 - q); }); house.settle(); }, () => { tags(); view.dirty(true); }); shadow = true; }
      if (chg('lot') || (stage && st.stage === 'land' && house.sitePool !== J(st.pool))) { house.setSite(st.lot, st.pool); shadow = true; }
      if (chg('racks')) { house.setRacks(st.racks); shadow = true; }
      if (chg('pool')) { house.setPool(st.pool, st.items.pool); shadow = true; }
      if (chg('items') && !st.quiet) { for (const k of Object.keys(st.items)) if (J(was.items[k]) !== J(st.items[k])) house.setItems(k, st.items[k]); shadow = true; }
    }
    if (first || chg('lot') || st.stage === 'land') house.sitePool = J(st.pool);
    if (stage || focus) {
      house.focus = st.focus; const a = prevFocus, b = st.focus;
      if (!first && b != null && a == null && prevStage !== 'land' && prevStage !== 'build') { house.sliding = true; house.show(); view.tween(620, (q) => house.part(b, q), () => { house.sliding = false; house.part(b, 0); house.show(); view.dirty(true); }); }
      else if (!first && a != null && b == null && st.stage !== 'land' && st.stage !== 'build') { house.show(); view.tween(700, (q) => house.part(a, 1 - q), () => view.dirty(true)); }
      else if (!first && a != null && b != null && a !== b) { const d = house.floorY(b) - house.floorY(a); view.cam.position.y += d; view.ctl.target.y += d; }
      else if (stage && ['land', 'build'].includes(prevStage) && !['land', 'build'].includes(st.stage) && b == null) { house.show(); view.tween(1250, (q) => { house.show(); house.drop(q); }, () => { house.show(); view.dirty(true); }); }
      if (stage && st.stage === 'land' && !first && prevStage !== 'build') { house.sinking = true; house.show(); house.sinking = true; view.tween(420, (q) => { house.body.scale.y = Math.max(0.001, 1 - q); }, () => { house.sinking = false; house.body.scale.y = 1; house.show(); view.dirty(true); }); }
      if (b != null || focus) view.ride(b ?? (prevFocus ?? 1), 1000);
    }
    if (house.explode !== want && !whole) { const e0 = house.explode; view.tween(750, (q) => { house.explode = e0 + (want - e0) * q; house.settle(); }, () => { tags(); view.dirty(true); }); }
    view.edit = st.stage === 'furnish' && st.focus != null;
    life ||= new Life(view, house); const live = st.stage === 'live'; if (live) { life.load(st.day); life.enter(); if (stage && !first) view.setHour(st.hour, 700, st.storm); } else life.leave();
    if (!house.sliding) house.show(); house.lights(view.k); if (live) life.act(st.now, 0, true); else if (first || chg('night') || was.stage === 'live') view.setNight(st.night, first ? 0 : 900);
    if (first || stage || focus || chg('size') || chg('cut') || chg('follow') || (st.stage === 'land' && chg('lot'))) pose(st);
    tags(); if (!st.sel) view.select(null); const { day, now, ...flatSt } = st; was = { ...flatSt, items: JSON.parse(J(st.items)), order: [...st.order], pool: { ...st.pool } }; view.dirty(shadow || stage || focus || moved); if (!warm) warm = setTimeout(prepare, live ? 0 : 2500);
  }
  // 過一天的燈比較多，畫面程式先在背後編好，走進去才不會頓一下
  let warm = 0; function prepare() { if (life.on) return; const set = [...house.levels, house.roof].flatMap((l) => [[l.lamp, true], [l.lamp2, false]]).concat([[life.lamp, true]]), was = set.map(([l]) => l.visible); set.forEach(([l, v]) => { l.visible = v; }); view.renderer.compile(view.scene, view.cam); set.forEach(([l], i) => { l.visible = was[i]; }); }
  view.who = (ray) => { if (!life?.on || !life.me.root.visible) return false; const p = life.me.root.position.clone(); p.y += 0.8; if (ray.ray.distanceToPoint(p) > 0.75) return false; hooks.poke?.(); return true; };
  return { update, view, house, act: (s, dt, snap) => { life?.act(s, dt, snap); life?.pace(dt); }, poke: (t) => life?.poke(t), pause: () => life?.pace(0), nudge(id, x, z, r) { const n = house.itemNode(id); if (n) { n.position.x = x; n.position.z = z; n.rotation.y = (r * Math.PI) / 180; view.dirty(true); } }, settled(items, floor) { was.items[floor] = JSON.parse(J(items)); }, THREE, FH, TANK };
}
