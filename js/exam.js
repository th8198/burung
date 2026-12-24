// 検定 (the exams): getting in and getting out as the test wants it, and the examiner beside you.
// Getting in: a look round the car and back along the road before opening the door; in the seat the door shut and
// locked, seat and mirrors set, the seat belt, and the engine started with the brake held. Getting out at the end:
// parking brake and P, engine off, belt off, a look back over the right shoulder, then the door.
// What it costs (採点基準の運用の標準, 警察庁 2026): opening the door with no look behind is 安全不確認 (10); driving
// off with the belt off is 10, with the door not shut, the mirrors or the seat not set 5 each (the examiner says so
// and it is put right). The order of the rest is free; with the beginner hints on, the usual order lights up.
// The examiner also brakes when the car is about to hit something and the driver is not braking hard enough: then
// the test stops there (試験官補助, 運転免許技能試験実施基準 第12).
{
const P = G.player, $ = id => document.getElementById(id);
const PR = G.proc = { on: false };
const ACTS = {
  look: '前後の安全を確認', door: 'ドアを開けて乗る',
  lock: 'ドアを閉めてロック', seat: 'シートを合わせる', mirror: 'ミラーを合わせる', belt: 'シートベルトを締める', engine: 'ブレーキを踏んでエンジンをかける',
  off: 'エンジンを止める', unbelt: 'シートベルトを外す', back: '右後方を目で確認', out: 'ドアを開けて降りる'
};
const PHASES = { out: ['look', 'door'], in: ['lock', 'seat', 'mirror', 'belt', 'engine'], end: ['off', 'unbelt', 'back', 'out'] };
const TITLES = { out: '乗車', in: '発進の準備', end: '降車' };
const box = $('proc'), title = $('ptitle'), line = $('pline'), btns = $('pbtns');
let S = null, phase = null, did = {}, busy = 0, seq = null, autoT = 0;

// ---- the view standing outside, by the driver's door (the right-hand side), looking along the car; a look round
// turns the head to the front of the car, its back, then back along the road
const LOOK = { rest: () => [P.len / 2 + 3, 0.6, 0.9], front: () => [P.len / 2 + 1.0, -0.4, 0.15], rear: () => [-P.len / 2 - 1.0, -0.4, 0.15], road: () => [-P.len / 2 - 30, 2.2, 1.0] };
let want = 'rest', cur = null, lastNow = 0;
const outside = cam => {
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = -fz, rz = fx, sp = G.carSpec;
  const door = P.len / 2 - (sp.eye ? sp.eye[2] : 2) + 0.3;   // the door's middle, from the car's centre (forward +)
  const at = (f, r, y) => [P.x + fx * f + rx * r, y, P.z + fz * f + rz * r];
  const [f, r, y] = LOOK[want](), tgt = at(f, P.W / 2 + r, y), now = performance.now(), dt = Math.min(0.1, (now - lastNow) / 1000 || 0); lastNow = now;
  if (!cur) cur = tgt.slice(); else for (let i = 0; i < 3; i++) cur[i] += (tgt[i] - cur[i]) * Math.min(1, dt * 5);
  const eye = at(door - 0.9, P.W / 2 + 0.95, 1.58);
  cam.position.set(eye[0], eye[1], eye[2]); cam.lookAt(cur[0], cur[1], cur[2]);
};

// ---- the panel: the step's buttons, a tick on each one done, the usual next one lit with the hints on
function render() {
  title.textContent = TITLES[phase];
  btns.innerHTML = '';
  const next = PHASES[phase].find(a => !did[a]);
  for (const a of PHASES[phase]) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pbtn' + (did[a] ? ' done' : '') + (G.settings.hints && a === next && !busy ? ' next' : '');
    b.textContent = (did[a] ? '✓ ' : '') + ACTS[a]; b.disabled = !!did[a] || busy > 0 || G.demo.on;
    b.onclick = () => act(a); btns.appendChild(b);
  }
}
const tell = text => { line.textContent = text; };
// the examiner's words: spoken, and on the panel
const examiner = text => { G.say(text, true); tell('試験官：' + text); if (S) { S.say = '試験官：' + text; S.saySeq = (S.saySeq || 0) + 1; } };
const sound = k => {
  const b = G.beep; if (!b) return;
  if (k === 'door') { b(110, 0.16, 0.12, 'sine', 0, 55, true); b(70, 0.12, 0.1, 'sine', 0.05, 45, true); }
  else if (k === 'click') { b(1900, 0.03, 0.05, 'square', 0, null, true); b(1500, 0.03, 0.05, 'square', 0.07, null, true); }
  else if (k === 'seat') b(260, 0.25, 0.03, 'triangle', 0, 180, true);
  else if (k === 'start') { b(95, 0.55, 0.05, 'sawtooth', 0, 160, true); b(160, 0.35, 0.03, 'sawtooth', 0.5, 120, true); }
  else if (k === 'stop') b(140, 0.4, 0.04, 'sawtooth', 0, 60, true);
};
const pen = (key, where) => { const d = G.PEN[key], pts = G.pen(key, { where }); if (d) G.toast(d.t, 'bad', pts); if (G.sfx) G.sfx('bad'); };
const lookRight = () => { P.glanceDir = -1; P.glanceT = 0.9; };

function begin(s, ph) {
  S = s; phase = ph; did = {}; busy = 0; seq = null; autoT = 0.9; PR.on = true; want = 'rest'; cur = null;
  document.body.classList.add('proc'); document.body.classList.toggle('procOut', ph === 'out');
  if (ph === 'out') { P.engineOff = true; G.camOverride = outside; examiner(`${s.st.examName || '検定'}を始めます。それでは、乗車してください`); }
  else if (ph === 'end') examiner(s.st.where === 'course' || s.inCourse ? '発着点です。エンジンを止めて、降車してください' : 'はい、ここで結構です。エンジンを止めて、降車してください');
  box.hidden = false; render();
}
function end() {
  PR.on = false; box.hidden = true; document.body.classList.remove('proc', 'procOut');
  if (G.camOverride === outside) G.camOverride = null;
}
PR.stop = end;

// ---- one action
function act(a) {
  if (!PR.on || did[a] || busy > 0) return;
  if (G.mode.s) G.mode.s.acted = true;   // (the try has begun: the day's free exam is used, modes.js)
  if (a === 'look') { busy = 3.6; seq = [['front', 1.2], ['rear', 1.2], ['road', 1.2]]; tell('車の前と後ろ、後ろから来る車や自転車を確かめます'); }
  else if (a === 'door') {
    // the door into the road: a look back along it first
    if (!did.look) pen('doorlook', '乗車時');
    sound('door'); busy = 0.9;
    // into the driver's seat (the お手本 keeps its view from behind)
    G.fade(() => { G.camOverride = null; if (!G.demo.on) P.view = 0; phase = 'in'; document.body.classList.remove('procOut'); tell('運転席に座りました。走り出す前の準備をします'); render(); });
  }
  else if (a === 'lock' || a === 'belt' || a === 'unbelt') { sound(a === 'lock' ? 'door' : 'click'); if (a === 'lock') sound('click'); }
  else if (a === 'seat') { sound('seat'); tell('ペダルを奥まで踏めて、ハンドルに正対できる位置にしました'); }
  else if (a === 'mirror') { busy = 2.1; seq = [[0.35, 0.7], [-0.7, 0.7], [0.7, 0.7]]; tell('ルームミラー、右、左のミラーを合わせます'); }
  else if (a === 'engine') {
    // a push start: nothing happens without the brake (the AT car's own rule; the test deducts a start without it)
    if (P.brk < 0.1) { tell('ブレーキペダルを踏んだまま、エンジンをかけます'); flashBrake(); return; }
    P.engineOff = false; sound('start');
  }
  else if (a === 'off') {
    if (!(P.gear === 'P' && P.pbrake && Math.abs(P.v) < 0.05)) { tell('パーキングブレーキをかけてPに入れてから、エンジンを止めます'); return; }
    P.engineOff = true; sound('stop');
  }
  else if (a === 'back') { lookRight(); tell('右後ろを目で見て、車や自転車が来ていないか確かめます'); }
  else if (a === 'out') {
    if (!did.off) { tell('エンジンを止めてから降ります'); return; }
    if (!did.unbelt) { tell('シートベルトを外してから降ります'); return; }
    if (G.time - G.looks.right > 6) pen('doorlook', '降車時');
    sound('door'); did.out = true; busy = 9;
    S.complete = true; const s0 = S; G.fade(() => { end(); if (G.mode.s === s0 && !s0.over) G.finishStage('done'); });
    render(); return;
  }
  did[a] = true;
  if (a === 'engine') {
    // ready: the drive itself begins (the start step: brake, D, parking brake, signal, look, go)
    end(); S.boarded = true; S.i++;
    examiner('準備ができたら、発進してください'); return;
  }
  render();
}
let flashT = 0;
function flashBrake() { const b = document.querySelector('#touch .ped.brk'); if (b) { b.classList.add('pulse'); clearTimeout(flashT); flashT = setTimeout(() => b.classList.remove('pulse'), 2500); } }

// ---- each step of the simulation while an exam runs (modes.js)
PR.update = (s, step, dt) => {
  if (!PR.on || S !== s) {
    if (step.t === 'board') begin(s, 'out');
    else if (step.t === 'alight' && !s.alighting) { s.alighting = true; begin(s, 'end'); }
    else return;
  }
  // a look round, or the mirrors: the head turns, one place after another
  if (busy > 0) {
    busy -= dt;
    if (seq && seq.length) {
      const [w, d] = seq[0];
      if (typeof w === 'string') want = w; else P.mlook = w;
      seq[0][1] = d - dt; if (seq[0][1] <= 0) seq.shift();
    }
    if (busy <= 0) { busy = 0; want = 'rest'; P.mlook = 0; seq = null; render(); }
    return;
  }
  // the お手本 does it all by itself, at a learner's pace (holding the brake: demo.js)
  if (G.demo.on && PR.on) {
    autoT -= dt; if (autoT > 0) return; autoT = 1.3;
    const a = PHASES[phase].find(x => !did[x]); if (!a) return;
    if (S.demo) S.say = 'お手本：' + ACTS[a];
    G.say(ACTS[a]); act(a);
  }
};
// after getting in, the first metres: whatever was left undone is put right by the examiner, and deducted
PR.drive = s => {
  if (!s.boarded || s.offChecked || Math.abs(P.v) < 0.5) return;
  s.offChecked = true;
  const miss = ['lock', 'mirror', 'seat', 'belt'].filter(a => !did[a]);
  if (G.check) G.check('乗車の手順（ドア・シート・ミラー・ベルト）', !miss.length, miss.map(a => ({ lock: 'ドア', mirror: 'ミラー', seat: 'シート', belt: 'シートベルト' })[a]).join('、') + (miss.length ? 'がまだ' : ''));
  if (!miss.length) return;
  for (const a of miss) pen(a === 'lock' ? 'door' : a, '発進時');
  const what = miss.map(a => ({ lock: 'ドア', mirror: 'ミラー', seat: 'シート', belt: 'シートベルト' })[a]).join('、');
  G.modeSay(`${what}を確認してから発進しましょう`, true);
};

// ---- 試験官補助: a crash is coming and the driver is not braking hard enough. Something solid on the path the
// wheels are on, or a car, bicycle or person in the way, so close that only a firm stop (about 0.45 G) would still
// stop short: the examiner brakes hard, the car stops, and the test is over
let exT = 0;
G.examiner = dt => {
  const m = G.mode.s; if (!m || !m.exam || m.over || PR.on || P.exBrake) return;
  exT -= dt; if (exT > 0) return; exT = 0.1;
  if (P.v < 2.5 || P.gear !== 'D') return;
  const grip = G.env ? G.env.grip : 1, braking = P.brk * 8.5 * grip;
  let need = G.assistNeed ? G.assistNeed() : 0;
  const reach = P.v * P.v / 10 + 1.5, k = Math.tan(P.steer * P.maxSteer) / P.wb;
  let x = P.x, z = P.z, yaw = P.yaw;
  for (let d = 0.5; d <= reach; d += 0.5) {
    yaw += k * 0.5; x -= Math.sin(yaw) * 0.5; z -= Math.cos(yaw) * 0.5;
    const c = G.carContact(...G.carBox(x, z, yaw));
    if (c && c.d <= 0) { need = Math.max(need, P.v * P.v / (2 * Math.max(0.3, d - 0.3))); break; }
  }
  if (need > 4.5 && braking < need * 0.75) {
    P.exBrake = true; G.say('危ない！', true);
    G.toast('試験官が補助ブレーキを踏みました', 'bad'); if (G.sfx) G.sfx('bad');
    G.pen('assist');
  }
};
}
