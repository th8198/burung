// Global indices and save keys are stable, even when two rounds use the same scene.
{
const chapters = ['はじめの一歩','街のマナー','街角の配達便','府中を巡る','雨と街灯','暮らしの運転','府中マスター'];
const rewards = [['黄金',0xffb509],['桜',0xff98b3],['翡翠',0x12866e],['深海',0x1043b2],['月白',0xc9edff],['紅葉',0xbb2233],['紫電',0x612cab]];
// Each club supplies a car. Three independent legs, with durable progress per club.
const clubs=[
  ['街の案内人','yaris',[3,4,2],'dusk','clear','珊瑚',0xff6159],
  ['朝の送迎','sienta',[6,9,10],'day','rain','若葉',0x87d747],
  ['配達のプロ','jimny',[13,15,16],'night','clear','砂丘',0xe6ae67],
  ['夕立の巡回','prius',[20,22,21],'dusk','rain','氷河',0x67dffa],
  ['夜間教習','roadster',[27,25,24],'night','rain','真紅',0xb5103c],
  ['大型車の旅','alphard',[32,33,31],'dusk','rain','白金',0xbec5d9],
  ['府中の星','nbox',[37,38,40],'night','rain','極光',0x2affba]
].map(([name,car,legs,time,weather,paint,hex],index)=>({name,car,legs,time,weather,paint,hex,index}));
function legName(num){
  const r=G.career.rounds[num-1];
  if(r.setup.stops)return r.setup.stops===2?'二駅を巡る':'送迎先へ';
  if(r.id==='p1')return ({L:'左バック',R:'右バック',pole:'柱の横へ'})[r.setup.layout]||'直進バック';
  return {m1:'細道のすれ違い',m2:'自転車と左折',m3:'横断歩道',m4:'スーパーで駐車'}[r.id]||r.name;
}
function clubState(d,index){
  const c=clubs[index];
  if(!c || !d.best[G.career.rounds.filter(r=>r.chapter===index+1).at(-1).key])return null;
  const count=d.clubs?.[index]||0;
  return {...c,count,round:c.legs[count]};
}
const light = { D:'day', E:'dusk', N:'night' };
const scenes = {
  m1:['左に寄せて対向車とすれ違い、左端に停車。','10km/h以下・間隔30cm以上'],
  m2:['左後ろを確認し自転車を先に通す。左折後、左端で停車。','左の合図を出して停車'],
  m3:['歩行者が渡り終わるまで待ち、通過後は左端に停車。','左の合図を出して停車']
};
// id, title, lighting (+ rain), layout / destinations, parking star cm, error allowance.
const courses = [
  [['m2','左の死角','D'],['m3','夕陽の横断歩道','E'],['m1','帰宅の路地','E'],['r1','初めての送迎','D',1],['p1','右からバック','D','R',35],['m4','夕飯の買い物','E','',35]],
  [['p1','左の枠へ','D','L',30],['r2','夕暮れの配達便','E',1],['p1','日暮れの右寄せ','E','R',25],['m2','雨の自転車レーン','D+'],['p1','薄暮の柱','E','pole',20],['m4','雨の買い出し','D+','',25]],
  [['r2','夕暮れの迎え','E',1],['r4','雨の待ち合わせ','D+',1],['m2','帰宅の自転車','E'],['r1','府中の二駅','D',2],['m3','雨宿りの帰り','D+'],['r2','夕方の二駅','E',2]],
  [['p1','夜の車庫','N','R',25],['m3','夜の横断歩道','N'],['r3','街灯をたどる','N',1],['m1','雨のすれ違い','D+'],['m2','雨音の向こう','D+'],['m4','閉店前の駐車場','N','',20]],
  [['r4','雨の二駅','D+',2],['p1','夜の左バック','N','L',20],['m1','夜の細道','N'],['m2','暗がりの左折','N'],['r3','夜の二駅','N',2],['m4','雨の夕飯支度','E+','',20]],
  [['m3','雨夜の横断歩道','N+'],['m1','雨夜の細道','N+'],['p1','雨夜の柱','N+','pole',15],['r3','夜間巡回','N+',2],['m4','最後のおつかい','N+','',15]]
];
function expand(rounds) {
  rounds.forEach(r=>Object.assign(r,{key:r.id,chapter:1,setup:{time:'day',weather:'clear'}}));
  courses.forEach((rows,j)=>rows.forEach(([id,name,sky,task,cm],k)=>{
    const chapter=j+2, setup={time:light[sky[0]],weather:sky.endsWith('+')?'rain':'clear'};
    let [goal,bonus]=scenes[id]||[];
    if(id==='p1'||id==='m4'){
      const bay={R:'右の枠',L:'左の枠',pole:'左に柱のある枠'};
      if(task){
        setup.layout=task;
        const approach={'3.3':.8,'3.5':1.5,'5.1':1,'6.2':1.5,'7.3':2};
        setup.approach=approach[chapter+'.'+(k+1)]||0;
      }
      if(chapter===7&&id==='m4')setup.marketBay='pole';
      goal=(task?bay[task]+'に':setup.marketBay?'スーパーの柱の横に':'スーパーまで走り、')+'バック駐車してPに。';
      if(setup.approach) goal='まず'+setup.approach+'m直進バック。'+goal;
      bonus='中央から'+cm+'cm以内・傾き'+(chapter>=6?4:6)+'°以内';
    } else if(id[0]==='r'){
      setup.stops=task;
      goal='目的地で左に寄せて停車。'+(task===2?'次の目的地を選び、計2回到着。':'1回到着でクリア。');
      bonus='すべての到着で左の合図';
    }
    const limit=[null,null,null,null,5,4,3,2][chapter];
    if(limit!=null) goal+=' 注意'+limit+'件以内。';
    // Reward the driving task, not its position in a chapter.
    const pay=id==='p1'?90+10*j+(task==='pole'?30:0):
      id==='m4'?350+40*j:setup.stops?180+30*j+(task===2?160:0):
      (id==='m1'?140:165)+15*j;
    rounds.push({id,key:'ch'+chapter+'.'+(k+1),chapter,name,goal,bonus,setup,cm,limit,pay});
  }));
}
function assess(r,s,tr,has){
  if(r.limit!=null && s.log.length>r.limit) return null;
  if(r.cm){
    if(!s.outcome.parked || tr?.how!=='parked' || tr.demo || (r.id==='m4'&&!s.inLot)) return null;
    return Math.abs(tr.off)*100<=r.cm && tr.ang<=(r.chapter>=6?4:6);
  }
  if(r.setup.stops) return s.arrived>=r.setup.stops ? s.signalled===s.arrived : null;
  if(!s.complete || !s.sc?.done || has('ped','bike','makikomi','passgap','passfast','passleft') || s.sc.hit) return null;
  return r.id==='m1' ? s.sc.maxKmh<=10 && s.sc.minGap>=.3 && s.sc.minGap<8 : !has('stopsig');
}
function daily(d,day){
  return d.tour?.day===day ? d.tour : {day,m:0,safe:false,scenic:0};
}
function mission(date=new Date()){
  const day=date.getFullYear()*10000+(date.getMonth()+1)*100+date.getDate();
  const [type,label]=[['day','昼'],['dusk','夕方'],['night','夜'],['rain','雨']][Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000)%4];
  return {day,type,label};
}
// One write commits both the wallet and the progress that earned each payment.
function replay(r){
  if(r.id==='t0')return 10;
  if(r.id==='p1')return r.setup.layout==='pole'?10:8;
  if(r.id==='m1')return 20;
  if(r.id==='m2'||r.id==='m3')return 25;
  return Math.round(r.pay/5);
}
function apply(d,e){
  if(e.kind==='gp')return G.league.apply(d,e);
  if(e.kind==='circuit')return G.rallyModel.apply(d,e);
  if(e.kind==='club'){
    const c=clubState(d,e.index);
    if(!c || c.count!==e.leg || c.round!==e.round || c.count>=3)return {gain:0,duplicate:true};
    const gain=[40,60,150][c.count];
    d.clubs={...d.clubs,[e.index]:c.count+1};
    d.points+=gain;
    return {gain,leg:c.count+1};
  }
  if(e.kind==='round'){
    const r=G.career.rounds[e.i],prev=d.best[r.key]||0;
    const gain=(prev?replay(r):r.pay)+Math.max(0,e.n-Math.max(1,prev))*30;
    d.best[r.key]=Math.max(prev,e.n);
    d.points+=gain;
    return {gain,first:!prev,best:d.best[r.key]};
  }
  const totals=d.odometer={...d.odometer}, before=totals[e.car]||0;
  totals[e.car]=before+e.m;
  const old=daily(d,e.day), t={...old};
  const paid=m=>Math.min(20,Math.floor(m/250))*15;
  t.m+=e.m;
  t.scenic+=e.scenic;
  t.safe ||= !e.hit && e.m>=500;
  const parts=[];
  let gain=0;
  function add(label,n){ if(n){parts.push(label+' +'+n);gain+=n;} }
  if(!d.tour || e.day>=d.tour.day){
    add('距離',paid(t.m)-paid(old.m));
    if(!old.safe && t.safe) add('無接触',35);
    if(old.scenic<500 && t.scenic>=500) add('日替り',50);
    // A stamp needs 40 metres in a sector during a single drive.
    t.tiles=[...new Set([...(old.tiles||[]),...(e.tiles||[])])];
    if((old.tiles?.length||0)<4 && t.tiles.length>=4)add('街巡り',60);
    d.atlas=[...new Set([...(d.atlas||[]),...t.tiles])];
    d.tour=t;
  }
  if(before<2000 && totals[e.car]>=2000) add('愛車2km',80);
  d.points+=gain;
  return {gain,parts};
}
G.tour={legName,clubs,clubState,replay,expand,assess,chapters,rewards,apply,mission,daily};
}
