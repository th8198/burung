// Permanent unlocks. Index = atlas cell and persistent ID. Append only.
{
const pilots=[
 ['青井 ハル','HARU',2,3,1,0],['佐藤 健','KEN',2,0,3,1],
 ['水城 凛','RIN',3,2,5,1],['高橋 拓','TAKU',3,5,1,2],
 ['紫乃 レイ','REI',4,7,3,2],['森山 大地','DAICHI',4,2,7,3],
 ['白石 セナ','SENA',5,5,9,3],['黒瀬 蓮','REN',5,9,4,4]
].map(([name,tag,rank,accel,corner,brake],i)=>({i,name,tag,rank,bonus:[accel,corner,brake],w:[58,27,12,3][rank-2]}));
const slots=['パワー','旋回','制動'];
const parts=['スポーツ吸気','車高調','強化ディスク','ターボ','グリップタイヤ','スリットローター','ツインターボ','GT ウイング','カーボンブレーキ']
 .map((name,i)=>{
   const tier=Math.floor(i/3),slot=i%3;
   return {i,name,tag:slots[slot],slot,rank:tier+3,w:[70,24,6][tier],bonus:slots.map((_,j)=>j===slot?[3,6,9][tier]:0)};
 });
const catalog={pilot:pilots,part:parts};
const base=()=>({pilot:null,slots:[null,null,null],pilotList:[],partList:[]});
function load(d){return d.team||base()}
function active(d,kind,i){
 const t=load(d);
 return kind==='pilot'?t.pilot===i:t.slots[i%3]===i;
}
function setup(d){
 const t=load(d),pilot=pilots[t.pilot],items=t.slots.map(i=>parts[i]);
 const bonus=[0,0,0];
 for(const r of [pilot,...items])if(r)r.bonus.forEach((v,i)=>bonus[i]+=v);
 return {pilot,items,bonus};
}
function state(d,kind){
 const {events,wins}=G.league.state(d);
 const owned=load(d)[kind+'List'];
 const step=kind==='pilot'?3:2;
 const gold=Object.values(d.circuits||{}).filter(r=>r.medal===3).length;
 const earned=Math.min(catalog[kind].length,1+Math.floor(events/2)+Math.floor(wins/step)+Number(gold>=6));
 const available=catalog[kind].filter(r=>!owned.includes(r.i));
 const total=available.reduce((s,r)=>s+r.w,0);
 const rows=available.map(r=>({...r,total}));
 const next=earned>=catalog[kind].length?'全チケット獲得済み':events<8?'サーキット '+(2+events-events%2)+' 種目クリア':'GP '+(step+wins-wins%step)+' 勝';
 return {owned,earned,rows,step,left:Math.max(0,earned-owned.length),next};
}
function draw(d,kind){
 const s=state(d,kind);
 if(!s.left||!s.rows.length)return;
 const item=G.league.pick(s.rows);
 d.team={...load(d),[kind+'List']:[...s.owned,item.i]};
 return item;
}
function equip(d,kind,i){
 if(!catalog[kind]?.[i]||!load(d)[kind+'List'].includes(i))return false;
 const value=active(d,kind,i)?null:i;
 const t=load(d),equipped=t.slots.slice();
 if(kind==='part')equipped[i%3]=value;
 d.team={...t,slots:equipped,pilot:kind==='pilot'?value:t.pilot};
 return true;
}
// Clone the active setup at grid entry. Nothing is written to car, driving lessons or practice.
function raceCar(d,car){
 const team=setup(d),[power,grip,stop]=team.bonus,kit=car.kit||{};
 return {...car,team,kit:{...kit,motor:(kit.motor||1)*(1+power/100),corner:1+grip/100,brake:(kit.brake||1)*(1+stop/100)}};
}
function sum(d){return G.league.state(d).left+state(d,'pilot').left+state(d,'part').left}
G.team={catalog,slots,state,load,setup,draw,equip,active,raceCar,sum};
}
