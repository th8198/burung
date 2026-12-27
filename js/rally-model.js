// Closed-course arcade physics. Metres, seconds and radians. No city graph or exam scoring.
{
const venues=[
  {name:'潮風海岸',tag:'PACIFIC',color:'#26ecd3',rise:2,points:[[0,0],[0,-95],[56,-160],[153,-152],[226,-198],[303,-140],[292,-48],[209,8],[119,-14],[44,45]]},
  {name:'紅葉峠',tag:'MAPLE PASS',color:'#ffbc58',rise:14,points:[[0,0],[0,-82],[-52,-146],[4,-203],[67,-142],[135,-205],[220,-184],[253,-117],[204,-76],[120,-102],[76,-54],[155,3],[124,74],[28,61]]},
  {name:'星波ふ頭',tag:'NEON DOCKS',color:'#e399ff',rise:5,points:[[0,0],[0,-114],[55,-170],[135,-124],[187,-177],[143,-253],[220,-300],[333,-243],[322,-162],[251,-94],[303,-25],[242,53],[147,45],[94,-22],[52,24]]}
];
const types=['タイムアタック','ゲートスラローム','ピットストップ'];
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function route(index){
  const v=venues[index], pts=v.points,n=pts.length,raw=[];
  let length=0;
  // Centred Catmull-Rom splines resampled by arc length for constant-distance markers.
  for(let k=0;k<=n*100;k++){
    const j=Math.floor(k/100),u=k/100-j;
    const component=axis=>{
      const [a,b,c,d]=[-1,0,1,2].map(offset=>pts[(j+offset+n)%n][axis]);
      return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*b-a-3*c+d)));
    };
    const x=component(0),z=component(1),p=raw.at(-1);
    if(p)length+=Math.hypot(x-p.x,z-p.z);
    raw.push({x,z,s:length});
  }
  const L=Math.round(length),samples=[];
  for(let i=0,j=1;i<L;i++){
    const s=i*length/L;
    while(raw[j].s<s)j++;
    const a=raw[j-1],b=raw[j],f=(s-a.s)/(b.s-a.s);
    samples.push({x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,y:v.rise*(1-Math.cos(i*4*Math.PI/L))*.5});
  }
  const get=i=>samples[(i%L+L)%L];
  samples.forEach((p,i)=>{
    const a=get(i-2),b=get(i+2);
    p.yaw=Math.atan2(a.x-b.x,a.z-b.z);p.slope=(b.y-a.y)/4;
  });
  const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
  samples.forEach((p,i)=>p.bend=angle(get(i+4).yaw-get(i-4).yaw)/8);
  function at(s,offset=0){
    const i=Math.floor(s),t=s-i,a=get(i),b=get(i+1),yaw=a.yaw+angle(b.yaw-a.yaw)*t;
    return {x:a.x+(b.x-a.x)*t+Math.cos(yaw)*offset,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t-Math.sin(yaw)*offset,yaw,slope:a.slope,bend:a.bend};
  }
  return {v,L,at,samples};
}
function create(id,car){
  const index=Math.floor(id/3),type=id%3,track=route(index);
  const count=type===1?8+index*2:type===2?2+index:0;
  const marks=Array.from({length:count},(_,j)=>({s:Math.round(track.L*(j+1)/(count+1)),x:type===1?(j%2?1:-1)*(2.2+index*.25):0}));
  const par=Math.ceil(track.L/[21,18,18][type]+[0,6,9][index]+(type===2?count*4:0));
  return {id,track,type,index,marks,par,limit:index?1:2,s:0,x:0,v:0,steer:0,lateral:0,t:0,penalty:0,wall:false,hits:0,hold:0,next:0,passed:0,
    kit:car.kit||{},width:G.CARS[car.id].W,trace:[],splits:[],done:false};
}
function step(a,input,dt){
  if(a.done)return;
  const r=a.track.at(a.s);
  a.t+=dt;
  const corner=a.kit.corner||1;
  a.steer+=(input.turn-a.steer)*(1-Math.exp(-9*corner*dt));
  const throttle=input.gas?5.3*(a.kit.motor||1):0;
  a.v=clamp(a.v+dt*((input.brake?-10*(a.kit.brake||1):throttle)-.68-.004*a.v*a.v-9.81*r.slope),0,35);
  // Tangent-following assist cancels most centrifugal drift at low speed.
  const drift=r.bend*a.v*a.v*.44/corner;
  a.lateral+=dt*(a.steer*Math.min(22,a.v*2)*corner+drift-a.lateral*3.5);
  if(a.v<.2)a.lateral=0;
  a.x+=dt*a.lateral;
  const edge=5.8-a.width/2;
  if(Math.abs(a.x)>edge){
    if(!a.wall){a.penalty+=2;a.hits++;a.v*=.62;a.notice='バリア接触 +2秒';a.until=a.t+1.4;}
    a.wall=true;a.x=Math.sign(a.x)*edge;a.lateral=0;a.v=Math.min(10,a.v);
  }else if(Math.abs(a.x)<edge-.45)a.wall=false;
  a.s+=dt*Math.sqrt(Math.max(0,a.v*a.v-a.lateral*a.lateral));
  const m=a.marks[a.next];
  if(m){
    if(a.type===2 && Math.abs(a.s-m.s)<=7 && a.v<.35)a.hold+=dt;
    else a.hold=0;
    const pit=a.type===2,pass=pit?a.hold>=1:a.s>=m.s&&Math.abs(a.x-m.x)<=1.9;
    if(pass||a.s>m.s+(pit?7:0)){
      a.next++;a.hold=0;
      if(pass){a.passed++;a.notice=pit?'停車 OK  ›  発進':'GATE  ✓';}
      else{a.penalty+=5;a.notice='通過ミス +5秒';}
      a.until=a.t+1.3;
    }
  }
  if(a.trace.length<2400&&a.t>=a.trace.length*.15)a.trace.push([Math.round(a.s*10),Math.round(a.x*10)]);
  if(a.s>=a.track.L*(a.splits.length+1)/4)a.splits.push(Math.round(100*(a.t+a.penalty)));
  if(a.s>=a.track.L){
    a.done=true;a.score=Math.round((a.t+a.penalty)*100);
    const qualified=a.type===0?a.hits<=a.limit&&a.score<=a.par*180:a.passed>=a.marks.length-(a.type===1?2:0);
    a.medal=!qualified?0:a.score<=a.par*100&&!a.hits&&a.passed===a.marks.length?3:a.score<=a.par*125&&a.passed===a.marks.length?2:1;
  }
}
function apply(d,e){
  const old=d.circuits?.[e.id],best=old?.medal||0,record=!old||e.score<old.score;
  const first=[110,130,150][Math.floor(e.id/3)];
  const gain=(best?15:first)+Math.max(0,e.medal-Math.max(1,best))*30;
  const result=record?{score:e.score,trace:e.trace,splits:e.splits,car:e.car}:{...old};
  result.medal=Math.max(best,e.medal);
  d.circuits={...d.circuits,[e.id]:result};d.points+=gain;
  return {record,gain};
}
G.rallyModel={venues,types,create,step,apply};
}
