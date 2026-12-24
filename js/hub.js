// Group the actual stage buttons. Unlocks, scores and store conditions stay in modes.js.
{
const $ = id => document.getElementById(id);
const groups = [
  ['街乗り','CITY DRIVE', [
    ['はじめての運転','発進と駐車','t0 p1'],
    ['買い物ドライブ','スーパーへの往復','m4 m5'],
    ['街の危険予測','対向車・自転車・歩行者','m1 m2 m3'],
    ['時間と天気','昼・夕暮れ・夜・雨・自由運転','r1 r2 r3 r4 free']]],
  ['教習所','DRIVING SCHOOL', [
    ['第一段階・基本操作','発進から交差点まで','c0 c1 c7'],
    ['第一段階・場内課題','踏切・S字・クランク','c2 c3 c4'],
    ['第二段階・路上教習','車線変更・交差点・歩行者','d1 d2 d3 d4 d5'],
    ['第二段階・応用','駐車・危険予測・自主経路','c5 c6 d6 d7']]],
  ['技能検定','LICENSE TEST', [
    ['修了検定','乗り降りの練習・仮免許','x0 x1'],
    ['卒業・免許試験','卒業検定・本免許・外免切替','x2 x4 g1']]]
];
const start = $('start'), root = $('catalog'), list = $('stagelist');
let group = -1, course = -1, panel = 'stages', paused = false, switchPanel;
const pad = v => String(v).padStart(2,'0');
const ids = item => item[2].split(' ');
const progress = arr => {
  const p = G.progressRaw();
  return arr.filter(id => p[id] || (id==='free' && G.tripRuns(id))).length;
};
const top = $('breadcrumb'), garage = $('hubCar');
const extra = document.createElement('button');
extra.id='hubExtra';
extra.textContent='成長・図鑑　☰';
extra.onclick=()=>switchPanel('growth');
const packButton=document.createElement('button');
packButton.id='hubPack';packButton.hidden=true;
packButton.onclick=()=>switchPanel('shop');
$('hubTop').append(packButton,extra);
function draw() {
  const g = groups[group], c = g?.[2][course], current = c ? ids(c) : [];
  const buttons = [...list.querySelectorAll('.stage')];
  const label = document.querySelector('[data-panel="'+panel+'"]')?.textContent || '';
  top.textContent = panel !== 'stages' ? label : c ? g[0] + '　/　' + c[0] : g ? g[0] + '　/　コース' : 'カテゴリー選択';
  garage.hidden = panel !== 'stages' || paused;
  extra.hidden = garage.hidden;
  packButton.hidden = garage.hidden || !G.shop?.on;
  packButton.textContent = G.shop?.pack ? '購入済み ✓' : '合格パック';
  start.dataset.panel=panel;
  garage.textContent = '練習車　' + G.carName(G.player.id) + '　›';
  $('freeopts').hidden = !current.includes('free');
  start.dataset.depth = c ? 'lesson' : g ? 'course' : 'group';
  for (const b of buttons) {
    b.hidden = !current.includes(b.dataset.id);
    if (b.dataset.id==='free' && G.tripRuns('free')) b.querySelector('em').textContent='到着済み ✓';
  }
  list.hidden = !c;
  root.style.setProperty('--pic',group<0?'0%':group*50+'%');
  if (!g) {
    root.innerHTML = groups.map(([name, en, courses],i)=>{
      const all = courses.flatMap(ids), n = progress(all);
      return `<button data-group="${i}" style="--pic:${50*i}%"><i>0${i+1}　/　${en}</i><strong>${name} <span>›</span></strong>
        <small>${courses.length} コース　・　${n} / ${all.length} クリア</small><div><u style="width:${100*n/all.length}%"></u></div></button>`;
    }).join('');
  } else {
    const items = c ? current : g[2].flatMap(ids);
    root.innerHTML = `<aside><i>${g[1]}</i><strong>${c?'カリキュラム':g[0]}</strong><small>${progress(items)} / ${items.length} クリア</small></aside>` +
      (c?'': '<section>'+g[2].map((item,i)=>{
        const arr=ids(item);
        return `<button data-course="${i}"><i>${pad(i+1)}</i><div><b>${item[0]}</b><small>${item[1]}</small></div><em>${progress(arr)} / ${arr.length}</em>　›</button>`;
      }).join('')+'</section>');
  }
}
function select(g,c=-1) {
  group=g;course=c;draw();list.scrollTop=0;
  (root.querySelector('button') || list.querySelector('button:not([hidden]):enabled') || $('hubBack')).focus({preventScroll:true,focusVisible:false});
}
root.onclick = e => {
  const b=e.target.closest('button'); if(!b)return;
  if(b.hasAttribute('data-group')) select(+b.dataset.group);
  else select(group,+b.dataset.course);
};
function back(){
  if (paused) { if (start.dataset.screen === 'pause') G.ui.resume(); else start.dataset.screen='pause'; }
  else if(panel!=='stages') { if(start.dataset.entry==='settings') G.showHome(true); else switchPanel('stages'); }
  else if(course>=0) select(group);
  else if(group>=0) select(-1);
  else G.showHome(true);
}
$('hubBack').onclick = back;
garage.onclick = () => G.career.practice(G.player.id);
function pause(m) {
  paused = true;
  start.dataset.screen='pause';
  $('pitTitle').textContent = m?.st.name || '一時停止';
  $('go').focus({preventScroll:true,focusVisible:false});
}
function page(name) {
  if(name==='stages' && panel===name && !paused) group=course=-1;
  if (name==='stages') start.dataset.entry='courses';
  panel=name;start.dataset.screen=paused?'options':'hub';
  draw();
}
const actions=$('pitActions');
$('pitInfo').append($('pauseStat'));
actions.append($('go'),$('redest'));
const settings=document.createElement('button');
settings.textContent='設定・操作方法';settings.id='pitSettings';settings.onclick=()=>switchPanel('settings');
actions.append(settings,$('quit'));
$('settings').append($('fsBtn'),$('installBtn'),$('installNote'),$('updNote'));
$('about').append($('legalNote'));
G.hub={
  draw,back,pause,page,init(fn){switchPanel=fn},
  home(){paused=false;group=course=-1;panel='stages';start.dataset.screen='home'},
  settings(){start.dataset.entry='settings';switchPanel('settings')},
  courses(){group=course=-1;paused=false;switchPanel('stages')},
  returnFromStage(){
    const g=group, c=course; G.ui.menu();
    if (c<0) return;
    $('qMenu').click(); select(g,c);
  },
  afterPractice(){draw()}
};
}
