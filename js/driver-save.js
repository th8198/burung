// Shared schema for manual transfer. The receipt/entitlement store never travels with a save.
{
const validCar=k=>['nbox','yaris','jimny','sienta','prius','roadster','alphard'].includes(k);
const object=x=>x&&Object.getPrototypeOf(x)===Object.prototype;
const fields=(x,s)=>object(x)&&Object.keys(x).every(k=>s.split(' ').includes(k));
const uint=(x,limit=1e9)=>Number.isSafeInteger(x)&&x>=0&&x<=limit;
const array=(x,n,f)=>Array.isArray(x)&&x.length<=n&&x.every(f);
const table=(x,fn)=>x===undefined||object(x)&&Object.entries(x).every(([k,v])=>fn(k,v));
const tiles=x=>x===undefined||array(x,5000,v=>typeof v==='string'&&/^[0-9,.:/-]{1,30}$/.test(v)||uint(v));
const level=x=>x===undefined||uint(x,3);
function validTeam(t){
 if(t===undefined)return true;
 const unique=(a,size)=>array(a,size,i=>uint(i,size-1))&&a.length===new Set(a).size;
 return fields(t,'pilot slots pilotList partList')&&unique(t.pilotList,11)&&unique(t.partList,9)&&
  (t.pilot===null||t.pilotList.includes(t.pilot))&&Array.isArray(t.slots)&&t.slots.length===3&&
  t.slots.every((id,j)=>id===null||t.partList.includes(id)&&id%3===j);
}
globalThis.FDWallet=data=>{
 if(!fields(data,'version wallet')||data.version!==1)return false;
 const w=data.wallet;
 return !!(fields(w,'points best cars selected parts builds odometer clubs circuits tour atlas draws gp team')&&validTeam(w.team)&&
   uint(w.points)&&array(w.cars,7,validCar)&&w.cars.includes('nbox')&&validCar(w.selected)&&
   array(w.parts,150,v=>typeof v==='string'&&/^[a-z0-9:]{1,50}$/.test(v))&&
   object(w.best)&&table(w.best,(k,v)=>/^(t0|p1|m[134]|ch[2-7]\.\d)$/.test(k)&&uint(v,3))&&
   object(w.builds)&&table(w.builds,(k,b)=>validCar(k)&&fields(b,'paint rim motor brake')&&uint(b.paint,28)&&uint(b.rim,3)&&level(b.motor)&&level(b.brake))&&
   table(w.clubs,(k,v)=>/^[0-6]$/.test(k)&&uint(v,3))&&
   table(w.odometer,(k,v)=>validCar(k)&&Number.isFinite(v)&&v>=0)&&tiles(w.atlas)&&
   (w.tour===undefined||fields(w.tour,'day m scenic safe tiles')&&uint(w.tour.day)&&Number.isFinite(w.tour.m)&&Number.isFinite(w.tour.scenic)&&typeof w.tour.safe==='boolean'&&tiles(w.tour.tiles))&&
   table(w.circuits,(k,r)=>/^[0-8]$/.test(k)&&fields(r,'medal score car splits trace')&&validCar(r.car)&&
    uint(r.medal,3)&&r.medal>0&&uint(r.score)&&array(r.splits,4,n=>uint(n))&&r.splits.length===4&&
    array(r.trace,2400,p=>array(p,2,n=>Number.isSafeInteger(n)&&Math.abs(n)<100000)&&p.length===2))&&
   (w.gp===undefined||array(w.gp,9,r=>fields(r,'score car')&&uint(r.score)&&validCar(r.car)))&&
   (w.draws===undefined||array(w.draws,12,x=>validCar(x)||/^paint[0-5]$/.test(x)||x==='points')));
};
}
