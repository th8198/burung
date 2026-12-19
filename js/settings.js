// Settings (saved in this browser), gamepad / wheel input, and spoken instructions.
{
// Each save keeps the one before it (key.bak): a record that cannot be read (cut short, damaged) comes back from
// there, and a save that fails (no room, storage off) leaves the last good one in place and says so (G.storeIssue)
const store = G.store = {
  get(k, d) {
    let v = null; try { v = localStorage.getItem(k); } catch (e) { return d; }
    if (v === null) return d;
    try { return JSON.parse(v); } catch (e) {
      G.storeIssue = 'restored';
      try { const b = localStorage.getItem(k + '.bak'); if (b !== null) return JSON.parse(b); } catch (e2) { /* the copy is gone too */ }
      G.storeIssue = 'lost'; return d;
    }
  },
  set(k, v) {
    try {
      const s = JSON.stringify(v), was = localStorage.getItem(k);
      if (was !== null && was !== s) { try { JSON.parse(was); localStorage.setItem(k + '.bak', was); } catch (e) { /* the old one was damaged: no copy of it */ } }
      localStorage.setItem(k, s); return true;
    } catch (e) { G.storeIssue = 'unsaved'; return false; }   // (storage full or off: kept for this visit only)
  }
};
const DEF = { lang: G.lang, quality: 'auto', qv: 2, fov: 0, seatY: 0, seatZ: 0, pitch: 0, steerSens: 1, steerReturn: 1, shake: 0.7, traffic: 42, volume: 0.8, vVoice: 1, vCar: 0.8, vAlert: 1, voice: true, hints: true, minimap: true, sonar: true, backcam: true, guide: 'auto', brands: false, allOpen: false, padDead: 0.06 };
const kept = store.get('pd.settings', {}) || {};
const S = G.settings = Object.assign({}, DEF, kept);
// 'high' was the default before there was 'auto': a phone that kept it gets 'auto' once
if (!(S.qv >= 2)) { if (S.quality === 'high') S.quality = 'auto'; S.qv = 2; }
// a language saved before lv 2 came from the browser, not from a choice: the page is Japanese until one is made here
if (!(kept.lv >= 2)) { S.lang = G.lang; S.lv = 2; }
// real car names used to be on by default (and kept with any saved setting): made-up names and looks are, from bv 1
if (!(kept.bv >= 1)) { S.brands = false; S.bv = 1; }
G.saveSettings = () => store.set('pd.settings', S);
const L = G.L;

// ---- spoken instructions (examiner, guidance) in the page's language
const VLANG = G.lang === 'ja' ? 'ja-JP' : 'ko-KR', VRE = G.lang === 'ja' ? /^ja/i : /^ko/i;
let voice = null;
const pickVoice = () => { try { const vs = speechSynthesis.getVoices(); voice = vs.find(v => v.lang.replace('_', '-').toLowerCase() === VLANG.toLowerCase()) || vs.find(v => VRE.test(v.lang)) || null; } catch (e) { voice = null; } };
try { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; } catch (e) { /* no speech in this browser */ }
// one at a time, with priorities: the same words are never queued twice, words that waited over 6 s are dropped
// (the moment has passed) and only the two newest wait; an urgent one (an exam stopped) cuts in at once.
// G.speaking is true while something is being said: the car's sounds duck under it (main.js)
G.sayEngine = (() => { try { return window.speechSynthesis || null; } catch (e) { return null; } })();
const Q = []; let cur = null, unlocked = false;
G.speaking = false;
function pump() {
  const E = G.sayEngine; if (cur || !E) return;
  const now = performance.now();
  for (let i = Q.length - 1; i >= 0; i--) if (!Q[i].urgent && now - Q[i].t > 6000) Q.splice(i, 1);
  while (Q.length > 2) { const i = Q.findIndex(q => !q.urgent); Q.splice(i < 0 ? 0 : i, 1); }
  const q = Q.shift(); if (!q) { G.speaking = false; return; }
  cur = q; G.speaking = true;
  const done = () => { if (cur !== q) return; cur = null; G.speaking = false; clearTimeout(q.timer); setTimeout(pump, 150); };
  q.timer = setTimeout(done, 2000 + q.text.length * 200);   // in case the browser never says it has finished
  try {
    const u = new SpeechSynthesisUtterance(q.text); u.lang = VLANG; if (voice) u.voice = voice; u.rate = 1.05;
    u.volume = Math.min(1, S.volume * (S.vVoice ?? 1)); u.onend = u.onerror = done; E.speak(u);
  } catch (e) { done(); }
}
G.say = (text, urgent) => {
  if (!S.voice || G.muted || !text) return;
  if (urgent) G.sayClear();
  else if ((cur && cur.text === text) || Q.some(q => q.text === text)) return;
  Q.push({ text, urgent: !!urgent, t: performance.now() }); pump();
};
G.sayClear = () => { Q.length = 0; if (cur) clearTimeout(cur.timer); cur = null; G.speaking = false; try { if (G.sayEngine) G.sayEngine.cancel(); } catch (e) { /* no speech */ } };
G.sayPause = on => { try { if (G.sayEngine) { if (on) G.sayEngine.pause(); else G.sayEngine.resume(); } } catch (e) { /* no speech */ } };
// phones (iOS) only speak once something has been said from a tap: an empty word on the first one
G.sayUnlock = () => { if (unlocked || !G.sayEngine) return; unlocked = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; G.sayEngine.speak(u); } catch (e) { /* no speech */ } };
// which controls the player is using right now: hints name those keys or buttons
G.input = matchMedia('(pointer: coarse)').matches ? 'touch' : 'key';

// ---- gamepad / wheel: left stick or wheel steers, triggers are pedals, buttons shift and signal
const pad = G.pad = { active: false, steer: null, thr: null, brk: null, look: 0, name: '' };
const prev = [];
const BTN = { 0: 'Digit4', 1: 'Digit2', 2: 'Space', 3: 'Digit1', 4: 'KeyQ', 5: 'KeyE', 8: 'KeyH', 11: 'KeyV', 12: 'Digit3' };
let returnT = 0;
G.pollPad = (dt, onPause) => {
  let gp = null;
  try { const list = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of list) if (g && g.connected) { gp = g; break; } } catch (e) { gp = null; }
  if (!gp) { pad.active = false; pad.steer = pad.thr = pad.brk = null; return; }
  const ax = gp.axes || [], b = gp.buttons || [], val = i => (b[i] ? (typeof b[i] === 'object' ? b[i].value : b[i]) : 0), pressed = i => b[i] && (b[i].pressed || val(i) > 0.5);
  const st = ax[0] || 0, dead = S.padDead;
  if (Math.abs(st) > dead) { pad.steer = Math.max(-1, Math.min(1, -(st - Math.sign(st) * dead) / (1 - dead))); returnT = 0.6; pad.active = true; G.input = 'pad'; }
  else if (returnT > 0) { returnT -= dt; pad.steer = 0; }
  else pad.steer = null;
  const thr = val(7), brk = val(6);
  pad.thr = thr > 0.02 ? thr : null; pad.brk = brk > 0.02 ? brk : null; if (thr > 0.02 || brk > 0.02) { pad.active = true; G.input = 'pad'; }
  pad.look = gp.mapping === 'standard' ? (Math.abs(ax[2] || 0) > 0.2 ? -(ax[2]) : 0) + (pressed(14) ? 1 : 0) - (pressed(15) ? 1 : 0) : 0;
  pad.name = gp.id;
  b.forEach((_, i) => {
    const now = pressed(i), was = prev[i]; prev[i] = now;
    if (now && !was) { pad.active = true; G.input = 'pad'; if (i === 9) onPause && onPause(); else if (BTN[i] && G.running) G.press(BTN[i]); if (i === 10) G.keys.KeyF = true; }
    if (!now && was && i === 10) G.keys.KeyF = false;
  });
};

// ---- settings panel
const pct = v => Math.round(v * 100) + '%';
const ROWS = [
  [L('그래픽', 'グラフィック'), [['quality', L('화질', '画質'), 'select', [['auto', L('자동 (기기에 맞춤)', '自動（端末に合わせる）')], ['high', L('높음', '高')], ['medium', L('보통', '中')], ['low', L('낮음 (그림자 끔)', '低（影なし）')]]], ['traffic', L('다른 차 수', 'ほかの車の数'), 'range', 15, 60, 1, v => L(`${v}대`, `${v}台`)]]],
  [L('시점', '視点'), [['fov', L('시야각', '視野角'), 'range', -10, 15, 1, v => (v > 0 ? '+' : '') + v + '°'], ['seatY', L('시트 높이', 'シートの高さ'), 'range', -0.1, 0.12, 0.01, v => Math.round(v * 100) + 'cm'], ['seatZ', L('시트 앞뒤', 'シートの前後'), 'range', -0.15, 0.15, 0.01, v => Math.round(v * 100) + 'cm'], ['pitch', L('시선 위아래', '目線の上下'), 'range', -0.15, 0.1, 0.01, v => Math.round(v * 57) + '°'], ['shake', L('흔들림 (연석·노면)', '揺れ（縁石・路面）'), 'range', 0, 1, 0.05, v => Math.round(v * 100) + '%']]],
  [L('조작', '操作'), [['steerSens', L('핸들 감도 (키보드)', 'ハンドル感度（キーボード）'), 'range', 0.5, 1.8, 0.05, v => '×' + v.toFixed(2)], ['steerReturn', L('핸들 자동 복귀', 'ハンドルの戻り'), 'range', 0.3, 1.6, 0.05, v => '×' + v.toFixed(2)], ['padDead', L('패드 데드존', 'パッドの遊び'), 'range', 0, 0.2, 0.01, v => Math.round(v * 100) + '%']]],
  [L('소리', '音'), [['volume', L('전체 음량', '全体の音量'), 'range', 0, 1, 0.05, pct], ['voice', L('음성 안내', '音声案内'), 'check'], ['vVoice', L('음성 안내 음량', '音声案内の音量'), 'range', 0, 1, 0.05, pct], ['vCar', L('차·주변 소리 (엔진, 노면, 비, 건널목)', '車・まわりの音（エンジン、路面、雨、踏切）'), 'range', 0, 1, 0.05, pct], ['vAlert', L('알림음 (주차 센서, 차임)', '合図音（コーナーセンサー、チャイム）'), 'range', 0, 1, 0.05, pct], ['sonar', L('주차 센서 소리', 'コーナーセンサー音'), 'check']]],
  [L('표시', '表示'), [['hints', L('초보 도움말', '初心者ヘルプ'), 'check'], ['minimap', L('미니맵', 'ミニマップ'), 'check'], ['backcam', L('후방 카메라 (검정 때는 꺼짐)', 'バックモニター（検定ではオフ）'), 'check'], ['guide', L('예상 진로선', '予想進路線'), 'select', [['auto', L('자동 (주차·코스·장면 연습)', '自動（駐車・コース・場面練習）')], ['on', L('항상 (검정 제외)', '常に（検定以外）')], ['off', L('끄기', 'オフ')]]], ['brands', L('실제 차 이름과 디자인', '実在の車名とデザインにする'), 'check'], ['allOpen', L('모든 단계 열기', 'すべてのステージを開く'), 'check']]]
];
G.buildSettings = (root, onChange) => {
  root.innerHTML = '';
  for (const [title, rows] of ROWS) {
    const sec = document.createElement('fieldset'); sec.className = 'set';
    const lg = document.createElement('legend'); lg.textContent = title; sec.appendChild(lg);
    for (const [key, label, type, a, b, step, fmt] of rows) {
      const row = document.createElement('label'); row.className = 'srow';
      const name = document.createElement('span'); name.textContent = label; row.appendChild(name);
      let input, out = null;
      if (type === 'select') { input = document.createElement('select'); for (const [v, t] of a) { const o = document.createElement('option'); o.value = v; o.textContent = t; input.appendChild(o); } input.value = S[key]; }
      else if (type === 'check') { input = document.createElement('input'); input.type = 'checkbox'; input.checked = !!S[key]; }
      else { input = document.createElement('input'); input.type = 'range'; input.min = a; input.max = b; input.step = step; input.value = S[key]; out = document.createElement('output'); out.textContent = fmt(+S[key]); }
      input.id = 'set-' + key;
      input.addEventListener('input', () => {
        S[key] = type === 'check' ? input.checked : type === 'select' ? input.value : +input.value;
        if (out) out.textContent = fmt(S[key]);
        G.saveSettings(); onChange && onChange(key);
      });
      row.appendChild(input); if (out) row.appendChild(out); sec.appendChild(row);
    }
    root.appendChild(sec);
  }
};
}
