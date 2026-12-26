// Closed-course event browser, touch/keyboard controls and split-time HUD.
{
const $=id=>document.getElementById(id),M=G.rallyModel;
const dlg=document.createElement('dialog');dlg.id='circuit';dlg.setAttribute('aria-label','サーキット');document.body.appendChild(dlg);
let page='off',id=0,a,view,car,pb,started=false,acc=0;
const pressed=new Map(),keys=new Set(),fmt=cs=>(cs/100).toFixed(2)+'s',badge=n=>['—','BRONZE','SILVER','GOLD'][n||0];
function clear(){G.circuitAudio();pressed.clear();keys.clear();}
function close(){
 clear();view?.dispose();view=null;page='off';dlg.close();dlg.innerHTML='';
 $('start').style.visibility='';G.career.home();$('circuitOpen').focus({preventScroll:true});
}
function open(num){
 clear();id=num;page='select';view?.dispose();view=null;
 if(!dlg.open)dlg.showModal();
 const records=G.career.circuitRecords(),fleet=G.career.fleet();
 car=fleet.cars.find(q=>q.id===fleet.current);pb=records[id];
 a=M.create(id,car);
 const {track:t,type,index,marks,par}=a;
 const info=['1周 '+(par*1.8).toFixed(1)+'秒以内。接触は '+a.limit+'回まで（+2秒）。','緑の門を '+(marks.length-2)+' / '+marks.length+' 以上通過。ミスは +5秒。','全 '+marks.length+' か所のオレンジ帯で各1秒停止。'][type];
 dlg.dataset.state=page;dlg.style.setProperty('--accent',t.v.color);dlg.style.setProperty('--scene',index*50+'%');
 dlg.innerHTML=`<header><button id="rxExit" aria-label="ホームへ">←</button><b>CIRCUIT <em>／</em> 閉鎖コース</b><span>◆ ${Object.keys(records).length} / 9</span></header>
 <div class="rx-tabs">${M.venues.map((v,j)=>`<button data-v="${j}" aria-pressed="${j===index}">0${j+1}　${v.name}</button>`).join('')}</div>
 <section class="rx-deck"><article><strong>${t.v.tag}</strong><canvas width="540" height="350"></canvas><small>${t.L.toLocaleString()} m　／　${[0,1,2].filter(j=>records[3*index+j]).length}/3 限定色</small></article>
 <div class="rx-list">${M.types.map((name,j)=>`<button data-t="${j}" aria-pressed="${j===type}">${name}<small>${badge(records[3*index+j]?.medal)}</small></button>`).join('')}
 <p>${info}<br>金  ${par}s  ·  無接触・全通過　／　${pb?'自己ベスト '+fmt(pb.score):'初回 +'+[110,130,150][index]+' P'}</p></div></section>
 <footer><span>${G.carName(car.id)}　／　${pb?'自己ベストのゴースト':'車庫の仕様で走行'}</span><button class="rx-go" id="rxGo">スタート　›</button></footer>`;
 $('rxExit').onclick=close;$('rxGo').onclick=race;
 dlg.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>open(3*Number(b.dataset.v)+type));
 dlg.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>open(3*index+Number(b.dataset.t)));
 drawMap(dlg.querySelector('canvas'));
}
function drawMap(el,live=false){
 const g=el.getContext('2d');
 if(el.base){
   g.clearRect(0,0,el.width,el.height);g.drawImage(el.base,0,0);const pt=a.track.at(a.s);
   g.fillStyle='#ff5257';g.beginPath();g.arc(el.project.x(pt),el.project.y(pt),12,0,Math.PI*2);g.fill();return;
 }
 const pts=a.track.samples,w=el.width,h=el.height;
 const xs=pts.map(p=>p.x),zs=pts.map(p=>p.z),minX=Math.min(...xs),minZ=Math.min(...zs),W=Math.max(...xs)-minX,H=Math.max(...zs)-minZ;
 const scale=Math.min((w-48)/W,(h-48)/H),x=p=>w/2+(p.x-minX-W/2)*scale,y=p=>h/2+(p.z-minZ-H/2)*scale;
 g.clearRect(0,0,w,h);g.beginPath();
 for(let i=0;i<pts.length;i+=3)g.lineTo(x(pts[i]),y(pts[i]));
 g.closePath();g.lineWidth=live?13:18;g.strokeStyle='#071636';g.stroke();g.lineWidth=live?6:8;g.strokeStyle=a.track.v.color;g.stroke();
 function dot(p,c,r){g.fillStyle=c;g.beginPath();g.arc(x(p),y(p),r,0,Math.PI*2);g.fill();}
 for(const m of a.marks)dot(a.track.at(m.s),m.s<a.s?'#547690':'#ffb842',7);
 dot(pts[0],'#fff',9);
 if(live){
   el.base=document.createElement('canvas');el.base.width=w;el.base.height=h;
   el.base.getContext('2d').drawImage(el,0,0);el.project={x,y};dot(a.track.at(a.s),'#ff5257',12);
 }
}
function race(continuing){
 clear();if(continuing!==true){a=M.create(id,car);pb=G.career.circuitRecords()[id];started=false;acc=0;}
 G.circuitAudio(car.id);if(continuing===true)G.circuitAudio();
 if(!view)view=G.rallyView(a,car,pb);
 $('start').style.visibility='hidden';page='run';dlg.dataset.state='run';
 dlg.innerHTML=`<div class="rx-status"><button id="rxPause" aria-label="一時停止">Ⅱ</button><div class="rx-meter"><b id="rxSpeed"></b> km/h<i></i></div><div class="rx-clock"><b id="rxTime"></b><span id="rxDist"></span></div><canvas width="220" height="156"></canvas></div>
 <div id="rxGuide"></div><div id="rxTip">アクセルで発進　／　← → 操舵　↑ 加速　↓ ブレーキ</div>
 <div class="rx-pad">${['‹','›','BRAKE','GAS'].map((s,i)=>`<button data-action="${['left','right','brake','gas'][i]}" aria-label="${['左','右','ブレーキ','アクセル'][i]}">${s}</button>`).join('')}</div>
 <div class="rx-progress"><i></i></div>`;
 for(const b of dlg.querySelectorAll('[data-action]')){
   b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);pressed.set(e.pointerId,b.dataset.action);};
   b.onlostpointercapture=b.onpointerup=b.onpointercancel=e=>pressed.delete(e.pointerId);
 }
 $('rxPause').onclick=pause;
 hud();view.draw();
}
function hud(){
 const m=a.marks[a.next],d=m?m.s-a.s:Infinity;
 const split=a.splits.length-1,delta=pb&&split>=0?a.splits[split]-pb.splits[split]:null;
 const speed=Math.round(a.v*3.6);
 if($('rxSpeed').textContent!==String(speed)){
   $('rxSpeed').textContent=speed;
   $('rxSpeed').parentElement.style.setProperty('--pace',Math.min(100,speed/1.6)+'%');
 }
 $('rxTime').textContent=fmt(Math.round((a.t+a.penalty)*100));
 $('rxDist').textContent=Math.floor(a.s)+' / '+a.track.L+' m';
 const look=a.track.at(a.s+Math.max(16,a.v*1.25)).bend;
 const guide=Math.abs(look)<.008?'直進':(look>0?'◀ 左':'右 ▶')+(Math.abs(look)>.032?'　急カーブ':'　カーブ');
 $('rxGuide').textContent=m&&d<90?(a.type===1?(m.x<0?'◀ 左ゲート':'右ゲート ▶')+' '+Math.ceil(d)+'m':
    Math.abs(d)<=7?'停止　'+Math.floor(a.hold*100)+' %':(d<a.v*a.v/19+8?'ブレーキ！':'停止帯')+' '+Math.ceil(d)+'m'):guide;
 if(started)$('rxTip').textContent=a.t<a.until?a.notice:(a.type?'✓ '+a.passed+' / '+a.marks.length:'接触 '+a.hits+' / '+a.limit)+(delta!=null?'　PB '+(delta>0?'+':'')+fmt(delta):'')+(a.penalty?'　+'+a.penalty+'s':'');
 dlg.querySelector('.rx-progress i').style.width=Math.min(100,100*a.s/a.track.L)+'%';
 drawMap(dlg.querySelector('canvas'),true);
}
function overlay(done){
 clear();page=done?'result':'pause';dlg.dataset.state='overlay';
 const result=done&&a.medal?G.career.circuitFinish(a,car.id):null;
 const complete=result&&[0,1,2].every(j=>G.career.circuitRecords()[a.index*3+j]);
 const message=!done?'中断中':!a.medal?(a.type?'通過条件を確認しよう':a.hits>a.limit?'接触回数オーバー（上限 '+a.limit+' 回）':'制限タイムを超えました'):result?(result.record?'自己ベスト！　':'')+'+'+result.gain+' P'+(complete?'　限定色 開放済み':''):'保存できませんでした';
 dlg.innerHTML=`<div class="rx-card"><small>${a.track.v.name}　／　${M.types[a.type]}${done?(pb?'　／　自己ベスト差':'　／　区間タイム'):''}</small>
 <strong>${done?(badge(a.medal)+'　'+fmt(a.score)):'PAUSE'}</strong>
 <b>${message}</b><p>走行 ${a.t.toFixed(2)}s　+ ${a.penalty}s　／　接触 ${a.hits} 回${a.type?'　通過 '+a.passed+'/'+a.marks.length:''}</p>
 ${done?'<div class="rx-splits">'+a.splits.map((s,i)=>{
   const time=pb?s-pb.splits[i]:s-(a.splits[i-1]||0);
   return '<span>S'+(i+1)+'　'+(pb&&time>0?'+':'')+fmt(time)+'</span>';
 }).join('')+'</div>':''}
 <div><button id="rxList">コース一覧</button><button id="rxAgain">再挑戦</button><button id="rxNext" class="rx-go">${!done?'続ける':a.medal?'次の種目':'もう一度'}</button></div></div>`;
 $('rxList').onclick=()=>open(id);
 $('rxAgain').onclick=()=>{view.dispose();view=null;race();};
 $('rxAgain').hidden=done&&!a.medal;
 $('rxNext').onclick=done?(a.medal?()=>open((id+1)%9):$('rxAgain').onclick):resume;
}
function pause(){if(page==='run'||page==='resume')overlay(false);}
function resume(){
 // Restore controls without recreating the scene or resetting simulation time.
 race(true);
 if(started){page='resume';let remaining=3;const label=$('rxGuide');label.textContent=remaining;
   const timer=setInterval(()=>{if(page!=='resume'||label!==$('rxGuide'))return clearInterval(timer);
     if(--remaining===0){clearInterval(timer);page='run';}else label.textContent=remaining;
   },700);}
}
function back(){if(page==='run'||page==='resume')pause();else if(page==='pause')resume();else if(page==='result')open(id);else close();}
function frame(real){
 if(page!=='run')return;
 const active=new Set([...pressed.values(),...keys]);
 const input={gas:active.has('gas'),brake:active.has('brake'),turn:Number(active.has('right'))-Number(active.has('left'))};
 if(input.gas)started=true;
 if(started){
   const hits=a.hits,passed=a.passed,penalty=a.penalty;
   a.braking=input.brake;acc+=Math.min(.15,real);
   while(acc>=1/60&&!a.done){M.step(a,input,1/60);acc-=1/60;}
   G.circuitAudio(car.id,a.v,input.gas&&!input.brake);
   if(a.hits>hits||a.penalty>penalty){G.sfx('bad');if(navigator.vibrate)navigator.vibrate(32);}else if(a.passed>passed||a.done&&a.medal)G.sfx('ok');
 }
 view.draw();hud();if(a.done)overlay(true);
}
const codes={ArrowUp:'gas',KeyW:'gas',ArrowDown:'brake',KeyS:'brake',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right'};
addEventListener('keydown',e=>{if((page==='run'||page==='resume')&&codes[e.code]){e.preventDefault();keys.add(codes[e.code]);}});
addEventListener('keyup',e=>keys.delete(codes[e.code]));
addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
dlg.oncancel=e=>{e.preventDefault();back();};
$('circuitOpen').onclick=()=>open(id);
G.rally={active:()=>dlg.open,frame,pause,back};
}
