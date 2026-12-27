// A destination-free trip. The route and mileage live separately from lessons, points and store entitlements.
{
const $ = id => document.getElementById(id), P = G.player;
const key = 'pd.drive.v1', history = () => G.store.get(key, null) || { meters:0, trips:0, last:null };
const times = { day:'昼', dusk:'夕暮れ', night:'夜' }, weather = { clear:'晴れ', rain:'雨' };
const views = ['運転席','追従視点','上空'], traffic = {0:'車なし', 12:'少なめ', 42:'ふつう', 70:'多め'};
const distance = m => m < 999.5 ? Math.round(m) + ' m' : (m / 1000).toFixed(2) + ' km';
const duration = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2,'0');
const popup = document.createElement('dialog');
popup.id = 'drivePanel'; popup.setAttribute('aria-label','ドライブ');
document.body.appendChild(popup);
let screen, oldView, draft;
const options = (list, current) => Object.entries(list).map(([v,t]) => `<option value="${v}" ${String(current)===v?'selected':''}>${t}</option>`).join('');
function show(name, html) {
  screen = name; popup.innerHTML = html;
  if (!popup.open) popup.showModal();
  popup.scrollTop = 0;
}
function setup(preferredCar) {
  const fleet = G.career.fleet(), log = history(), pref = draft || G.store.get('pd.drive.settings',{}) || {};
  draft = null;
  const cars = Object.fromEntries(fleet.cars.map(c => [c.id,G.carName(c.id)]));
  const car = Object.hasOwn(cars,preferredCar) ? preferredCar : fleet.current;
  const today=G.career.mileage(car);
  show('setup', `<div class="dv-hero"><div><small>FUCHU　/　FREE DRIVE</small><h2>気ままにドライブ</h2>
    <span>目的地も採点もなし。好きな道を、好きなだけ。</span></div><button id="dvClose" aria-label="閉じる">×</button></div>
    <div class="dv-body"><div class="dv-meta"><b>総走行距離　${distance(log.meters)}</b><span>${log.trips} 回のドライブ</span></div>
    <div class="dv-goal">本日　250mで15 P（${Math.min(300,Math.floor(today.m/250)*15)}/300 P） · 無接触500m ${today.safe?'✓':'+35 P'} · ${today.label} ${Math.min(500,Math.floor(today.scenic))}/500m ${today.scenic>=500?'✓':'+50 P'}</div>
    <div class="dv-setup"><label>愛車<button type="button" id="dvCar" value="${car}">${cars[car]}　 /　ガレージ ›</button></label>
    <label>視点<select id="dvView">${options(views,pref.view ?? 1)}</select></label>
    <label>時間帯<select id="dvTime">${options(times,pref.time || 'dusk')}</select></label>
    <label>天気<select id="dvWeather">${options(weather,pref.weather || 'clear')}</select></label>
    <label>車の量<select id="dvTraffic">${options(traffic,pref.traffic ?? 12)}</select></label>
    <label>出発地点<select id="dvStreet">${options(['いつもの道','別の通り','ランダム'],pref.street ?? 0)}</select></label></div>
    <div class="dv-buttons"><small>愛車ごとに初の2kmで +80 P　${distance(today.carMeters)}<br>街巡り 4エリア +60 P　${today.atlas>=12?'星空 獲得済':'累計 '+today.atlas+'/12 で限定色'}</small>
    <button class="go" id="dvStart">出発する　→</button></div></div>`);
  const sky = () => popup.querySelector('.dv-hero').dataset.sky = $('dvTime').value + ($('dvWeather').value === 'rain'?'-rain':'');
  $('dvTime').onchange = $('dvWeather').onchange = sky; sky();
  $('dvClose').onclick = back;
  const readControls = () => ({ car:$('dvCar').value, time:$('dvTime').value, weather:$('dvWeather').value,
      view:+$('dvView').value, traffic:+$('dvTraffic').value, street:+$('dvStreet').value });
  $('dvCar').onclick=()=>{
    draft=readControls();popup.close();
    const garage=$('career');
    garage.addEventListener('close',()=>{
      if (draft && !popup.open && !G.running && $('start').classList.contains('home')) setup(G.career.fleet().current);
      draft=null;
    },{once:true});
    G.career.garage();
  };
  $('dvStart').onclick = () => {
    const prefs=readControls();
    if (!G.career.fleet().cars.some(c => c.id === prefs.car)) { setup(); return; }
    if (!G.devRun) G.store.set('pd.drive.settings',prefs);
    popup.close();
    G.ui.begin('free',{...prefs, cruise:true});
  };
}
function start(s, opts) {
  // A cruise departs in the centre of the left lane. Lessons still start at the kerb.
  G.spawn(opts.street === 2 ? 2 + Math.floor(Math.random()*15) : opts.street ? 1 : 0, true);
  oldView = P.view;
  s.followYaw = P.yaw;
  Object.assign(P,{ gear:'D', pbrake:false, view:opts.view, thrHold:0, brk:0 });
  s.mission=G.tour.mission(); s.scenic=0; s.hit=false;
  const daily=G.career.mileage(P.id);
  s.sectors=new Map(); s.stamps=new Set(daily.tiles||[]); s.visits=new Set();
  s.waitGas = true; s.meters = 0; s.px = P.x; s.pz = P.z;
  s.trail.push([P.x,P.z]); s.spacing = 3;
  G.noGuide = true;
  $('toasts').replaceChildren(); $('hint').textContent = '';
  document.querySelectorAll('#touch .pulse').forEach(b => b.classList.remove('pulse'));
  $('driveHud').hidden = false;
  document.body.classList.add('cruising');
  hud(s);
}
// A slight delay in the heading lets the player see the side of the car through a turn.
// Follow the actual position every frame so that the camera cannot overshoot a stop.
function follow(cam,s,dt) {
  const a = P.yaw - s.followYaw;
  const lag = Math.atan2(Math.sin(a), Math.cos(a)) * Math.exp(-dt * 6);
  s.followYaw = P.yaw - Math.max(-.32, Math.min(.32,lag));
  const dist = P.len + 3.4 + Math.min(1.4, Math.abs(P.v)*.09);
  cam.position.set(P.x + Math.sin(s.followYaw)*dist, G.carSpec.H+1.35, P.z + Math.cos(s.followYaw)*dist);
  cam.lookAt(P.x - Math.sin(P.yaw)*5.8, .53, P.z - Math.cos(P.yaw)*5.8);
}
function tick(s,dt) {
  if (s.finalizedAt) return;
  s.t += dt;
  if(P.wall) s.hit=true;
  const d = Math.hypot(P.x-s.px, P.z-s.pz);
  if (d < 5 && dt>0) {
    s.meters += d;
    const tile=Math.floor(P.x/300)+','+Math.floor(P.z/300);
    const metres=(s.sectors.get(tile)||0)+d;
    s.sectors.set(tile,metres);
    if(metres>=40){s.stamps.add(tile);s.visits.add(tile);}
    s.area=tile;
    if(s.mission.type===G.env.time || s.mission.type===G.env.weather) s.scenic+=d;
  }
  s.px = P.x; s.pz = P.z;
  const last = s.trail[s.trail.length-1];
  if (Math.hypot(P.x-last[0], P.z-last[1]) >= s.spacing) {
    s.trail.push([P.x,P.z]);
    if (s.trail.length > 1600) { s.trail = s.trail.filter((_,i)=>!(i%2)); s.spacing *= 2; }
  }
}
function hud(s) {
  const label = P.view===0 ? distance(s.meters)+'  ◆ '+Math.min(4,s.stamps.size)+'/4 ↻' : distance(s.meters) + '　◆ '+Math.min(4,s.stamps.size)+'/4'+(s.area&&!s.stamps.has(s.area)?' · '+Math.ceil(40-s.sectors.get(s.area))+'m':'') + '　·　' + views[P.view] + ' ↻';
  if ($('driveHud').textContent !== label) $('driveHud').textContent = label;
}
function snapshot(s) {
  return { car:P.id, seconds:Math.floor(s.t), meters:Math.round(s.meters), time:G.env.time, weather:G.env.weather };
}
function card(s, done, message='') {
  const trip = snapshot(s), log = history();
  show(done?'summary':'pause', `<div class="dv-body"><div class="dv-meta"><b>FUCHU　/　${done?'TRIP LOG':'PAUSE'}</b>
    ${done ? '<span>' + times[trip.time] + '・' + weather[trip.weather] + '</span>' :
    '<div class="dv-change"><select id="dvSky" aria-label="時間帯">' + options(times,trip.time) + '</select><select id="dvRain" aria-label="天気">' + options(weather,trip.weather) + '</select></div>'}</div>
    <div class="dv-log"><canvas id="dvMap" width="600" height="310" aria-label="走った道"></canvas><div>
    <h2>${done?'今日のドライブ':'ひと休み'}</h2><strong>${distance(trip.meters)}</strong>
    <p>${duration(trip.seconds)}　/　${G.carName(trip.car)}</p>
    <small>${message || '街巡り '+s.stamps.size+' エリア　·　各エリアを40m走って発見'}</small>
    </div></div><div class="dv-buttons">
    <button id="dvLeft" class="go alt">${done?'ホームへ':'ここで終了'}</button>
    ${done?'':'<button id="dvLook" class="go alt">愛車を眺める</button>'}
    <button id="dvRight" class="go">${done?'もう一度走る':'運転を続ける'}</button>
    </div></div>`);
  const [x,z] = s.trail[0];
  G.ui.drawPlaces([{x,z,label:'S',col:'#ffda68'}],s.trail.concat([[P.x,P.z]]),$('dvMap'));
  if(!done){
    // Use drawPlaces' projection: show visited 300 m districts and the current one.
    const canvas=$('dvMap'),ctx=canvas.getContext('2d');
    const trail=s.trail.concat([[P.x,P.z]]).filter(Boolean);
    const xs=trail.map(p=>p[0]),zs=trail.map(p=>p[1]);
    const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
    const scale=Math.min((canvas.width-40)/Math.max(80,x1-x0),(canvas.height-40)/Math.max(80,z1-z0));
    for(const key of new Set([...s.stamps,s.area].filter(Boolean))){
      const [i,j]=key.split(',').map(Number);
      const a=canvas.width/2+(300*i-(x0+x1)/2)*scale,b=canvas.height/2+(300*j-(z0+z1)/2)*scale;
      ctx.fillStyle=s.stamps.has(key)?'#36f7ad36':'#ffda6826';
      ctx.strokeStyle=s.stamps.has(key)?'#55e8b0':'#ffda68';
      ctx.fillRect(a,b,300*scale,300*scale);ctx.strokeRect(a,b,300*scale,300*scale);
    }
  }
  if (!done) $('dvSky').onchange = $('dvRain').onchange = () => {
    const time = $('dvSky').value, weather = $('dvRain').value;
    G.env.set(time,weather); G.env.resetHeadlights();
    if (!G.devRun) G.store.set('pd.drive.settings',{...G.store.get('pd.drive.settings',{}),time,weather});
  };
  if(!done)$('dvLook').onclick=()=>look(s);
  $('dvLeft').onclick = () => { if (done) back(); else G.finishStage('done'); };
  $('dvRight').onclick = () => { if (done) { back(); setup(); } else back(); };
  $('dvRight').focus({preventScroll:true});
}
function pause(s) {
  G.ui.paused(true);
  card(s,false);
}
function end(s) {
  if(s.settled) return;
  s.settled=true;
  G.ui.paused(true);
  const log = history(), trip = snapshot(s);
  let message = '';
  if (s.meters < 1 || G.devRun || s.opts.demo) message = '今回は記録していません';
  else {
    const reward=G.career.rewardDrive({kind:'drive',day:s.mission.day,m:s.meters,car:trip.car,scenic:s.scenic,hit:s.hit,tiles:[...s.visits]});
    if(!reward) {card(s,true,'保存できませんでした。ポイント未加算');return;}
    const progress=G.career.mileage(trip.car);
    message=reward.gain?'+'+reward.gain+' P　'+reward.parts.join(' ／ '):progress.m>=5000?'本日の距離ボーナス達成':'次の +15 P まで '+Math.ceil(250-progress.m%250)+'m';
    if(reward.ticket)message+='　◆ ガチャ券 +1';
    message+='　·　愛車 '+distance(progress.carMeters)+'　·　街巡り '+progress.atlas+' エリア';
    const ok = G.store.set(key,{meters:log.meters + trip.meters, trips:log.trips+1, last:trip});
    if (!ok) message += '　走行履歴の保存に失敗しました。';
    G.track('drive_end',{meters:trip.meters,seconds:trip.seconds,car:trip.car});
  }
  card(s,true,message);
}
// Park the simulation while the player frames the actual city and vehicle.
// The original view, weather, trip timer and reward state are left untouched.
let orbit=null;
function look(s){
  if(orbit||screen!=='pause'||s.finalizedAt)return;
  const state=orbit={s,previous:G.camOverride,angle:2.46,raise:.19,zoom:1,drag:null,dirty:3};
  document.body.classList.add('drive-look');popup.classList.add('dv-look');
  show('look',`<div id="dvOrbit" aria-label="ドラッグして回転"></div>
    <div class="look-tools"><button id="dvReturn" aria-label="休憩に戻る">‹　戻る</button>
    <span>FUCHU　/　${G.carName(P.id)}</span>
    <button id="dvHide">表示を隠す</button></div>
    <div class="look-lens"><button id="dvFront">前</button><button id="dvSide">横</button><button id="dvRear">後</button>
    <label>− <input id="dvZoom" aria-label="拡大" type="range" min="72" max="148" value="100"> ＋</label>
    <small>ドラッグで回転</small></div>`);
  const zone=$('dvOrbit');
  const hide=()=>popup.classList.toggle('clean');
  $('dvHide').onclick=hide;
  $('dvReturn').onclick=back;
  for(const [k,v] of [['Front',Math.PI],['Side',Math.PI/2],['Rear',0]]){
    $('dv'+k).onclick=()=>{state.angle=v;state.raise=.2;state.dirty=2};
  }
  $('dvZoom').oninput=e=>{state.zoom=Number(e.target.value)/100;state.dirty=2;};
  zone.onpointerdown=e=>{
    if(state.drag)return;
    state.drag={id:e.pointerId,x:e.clientX,y:e.clientY,a:state.angle,h:state.raise};
    zone.setPointerCapture(e.pointerId);
  };
  zone.onpointermove=e=>{
    const d=state.drag;if(!d||d.id!==e.pointerId)return;
    state.dirty=2;
    state.angle=d.a-(e.clientX-d.x)*Math.PI*2/innerWidth;
    state.raise=Math.min(.97,Math.max(.023,d.h+(e.clientY-d.y)*1.35/innerHeight));
  };
  zone.onpointerup=e=>{
    const d=state.drag;if(!d||d.id!==e.pointerId)return;
    state.drag=null;
    if(popup.classList.contains('clean')&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<7)hide();
  };
  zone.onlostpointercapture=zone.onpointercancel=e=>{if(state.drag?.id===e.pointerId)state.drag=null;};
  G.camOverride=cam=>{
    state.dirty=Math.max(0,state.dirty-1);
    state.cam=cam;
    const a=P.yaw+state.angle, dx=Math.sin(a), dz=Math.cos(a);
    const target=G.carSpec.H*.43;
    const desired=Math.max(4.8,P.len*1.42),near=Math.abs(Math.cos(state.angle))*P.len*.45+1.04;
    let dist=desired;
    // Move the lens closer where a building or pole is directly in the way.
    for(let t=near;t<desired+.25;t+=.25){
      if(G.hitSolid(P.x+dx*t,P.z+dz*t,.15)){dist=Math.max(near,t-.35);break;}
    }
    cam.position.set(P.x+dx*dist,target+state.raise*dist,P.z+dz*dist);
    cam.lookAt(P.x,target,P.z);
    // Leave clearance for the lens controls on tall kei cars and short displays.
    const height=G.carSpec.H+(.22+Math.max(0,state.raise-.2)*.55)*P.len;
    const frame=Math.min(.61/height,.74*cam.aspect/P.len)*(innerHeight<350?.89:1);
    cam.zoom=Math.max(.37,2*Math.tan(cam.fov*Math.PI/360)*frame*dist*state.zoom);
    cam.updateProjectionMatrix();
  };
  $('dvReturn').focus({preventScroll:true});
}
function stopLook(){
  if(!orbit)return;
  const {previous,cam}=orbit;orbit=null;G.camOverride=previous;
  if(cam){cam.zoom=1;cam.updateProjectionMatrix();}
  document.body.classList.remove('drive-look');popup.classList.remove('dv-look','clean');
}
function back() {
  if (!popup.open) return;
  if(orbit){const {s}=orbit;stopLook();card(s,false);return;}
  popup.close();
  if (screen === 'pause') G.ui.resume();
  if (screen === 'summary') G.ui.menu();
}
function leave(s) {
  stopLook();
  if (popup.open) popup.close();
  if (!s?.cruise || oldView == null) return;
  P.view = oldView; oldView = null;
  G.noGuide = false;
  $('driveHud').hidden = true;
  document.body.classList.remove('cruising');
}
popup.oncancel = e => { e.preventDefault(); back(); };
$('qDrive').onclick = () => setup();
$('rDrive').onclick = () => { G.ui.menu(); setup(G.career.fleet().current); };
$('driveHud').onclick = () => { if (G.running && G.mode.s?.cruise) { G.press('KeyV'); hud(G.mode.s); } };
G.drive = { setup, start, tick, hud, pause, end, back, leave, follow, inspecting:()=>!!orbit, movingCamera:()=>!!orbit?.dirty, active:()=>popup.open };
}
