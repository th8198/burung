// Tickets can only be earned by driving. No store or ad balance participates.
{
const cars={yaris:30,jimny:24,sienta:18,prius:13,roadster:9,alphard:6};
const colors=[['ライム',0xb9fe26],['アイス',0x75e3ff],['フレア',0xfa2042],['オーロラ',0x6c62f9],['銅色',0xc76b36],['桃花',0xff70b5]];
const cups=['CLUB','PRO','ELITE'];
function state(d){
 const rounds=G.career.rounds.filter(r=>d.best[r.key]).length;
 const events=Array.from({length:9},(_,i)=>d.circuits?.[i]?.medal>0).filter(Boolean).length;
 const km=Object.values(d.odometer||{}).reduce((s,n)=>s+n,0);
 const wins=d.gp?.length||0;
 const first=rounds>=3||events>0||km>=2000;
 const earned=Number(first)+Number(d.atlas?.length>=12)+Math.floor(rounds/10)+Math.floor(events/3)+Math.floor(wins/3);
 const spent=d.draws?.length||0;
 const next=!first?'3ラウンド・サーキット1種目・ドライブ計2km のどれか':
    events<9?'サーキット '+(Math.floor(events/3)+1)*3+'種目クリア':
    rounds<40?'チャレンジ '+(Math.floor(rounds/10)+1)*10+'ラウンド':
    wins<9?'GP '+cups[Math.floor(wins/3)]+' 制覇':!(d.atlas?.length>=12)?'ドライブで12エリアを発見':'すべてのチケットを獲得しました';
 return {rounds,events,wins,earned,spent,left:Math.max(0,earned-spent),next,unlocked:rounds>=5||events>=3};
}
function pool(d,owns){
 const rows=Object.entries(cars).filter(([id])=>!owns(d,id)).map(([id,w])=>({id,w,type:'car'}));
 if(!rows.length)colors.forEach((_,i)=>{
   if(!d.draws?.includes('paint'+i))rows.push({id:'paint'+i,w:1,type:'paint',i});
 });
 if(!rows.length)rows.push({type:'points',id:'points',w:1});
 const total=rows.reduce((n,r)=>n+r.w,0);
 return rows.map(r=>({...r,total}));
}
function pick(rows,rand=()=>crypto.getRandomValues(new Uint32Array(1))[0]){
 const total=rows[0].total,limit=2**32-(2**32%total);
 let x;do{x=rand();}while(x>=limit);
 x%=total;
 for(const r of rows)if((x-=r.w)<0)return r;
}
function draw(d,owns){
 if(!state(d).left)return;
 const r=pick(pool(d,owns));
 if(r.type==='car')d.cars=[...d.cars,r.id];
 if(r.type==='points')d.points+=100;
 d.draws=[...(d.draws||[]),r.id];
 return r;
}
// Each GP consists of three head-to-head ghost races, all using the normal track physics.
function stage(i){
 const tier=Math.floor(i/3),leg=i%3;
 const race=leg*3,opponent=['yaris','jimny','sienta','prius','roadster','alphard','prius','yaris','roadster'][i];
 // Fixed targets were calibrated against the starter car on each track.
 const pace=[4307,5417,6250][leg];
 return {i,tier,leg,race,opponent,cup:cups[tier],goal:Math.ceil(pace*[1.32,1.16,1.035][tier]/10)*10,
  reward:[90,130,180][tier]+(leg===2?120:0)};
}
function distance(goal,time,length){
 const duration=goal/100,u=Math.min(duration,time);
 const f=(u-4*(1-Math.exp(-u/4)))/(duration-4*(1-Math.exp(-duration/4)));
 return length*(f+.015*Math.sin(Math.PI*4*f));
}
function apply(d,e){
 const s=state(d);
 if(!s.unlocked||s.wins!==e.i||s.wins>=9)return {duplicate:true,gain:0};
 const q=stage(e.i);
 if(!Number.isInteger(e.score)||e.score<=0||e.score>q.goal||!e.medal||e.id!==q.race)return {gain:0};
 d.gp=[...(d.gp||[]),{score:e.score,car:e.car}];
 d.points+=q.reward;
 return {gain:q.reward,win:true};
}
G.league={cars,colors,state,pool,pick,draw,stage,apply,cups,distance};
}
