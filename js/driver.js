// Driver passport, free draw and manual transfer. All game state stays on
// the device until the driver explicitly confirms a cloud operation.
{
const $=id=>document.getElementById(id),C=G.career,L=G.league;
const dlg=document.createElement('dialog');dlg.id='passport';dlg.setAttribute('aria-label','ドライバー');document.body.append(dlg);
const cfg=window.PD_PLATFORM?.account||{origin:document.querySelector('meta[name="fd-accounts"]')?.content};
const enabled=!!cfg.origin&&/^https:\/\/[a-z0-9.-]+$/.test(cfg.origin)&&!!window.crypto?.subtle;
const wallet='pd.career.v1',sessionKey='fd.login',pendingKey='fd.verifier';
const now=()=>Date.now(),valid=s=>typeof s==='string'&&/^[\w-]{43}$/.test(s);
const stored=key=>{try{return JSON.parse(sessionStorage.getItem(key))}catch{return null}};
let user=enabled?stored(sessionKey):null,cloud=null,mode='',waiting=false,backToGarage=false;
if(!valid(user?.token)||!valid(user?.id)||!['google','apple'].includes(user?.kind))user=null;
const label=()=>user?(user.kind==='apple'?'Apple':'Google'):'ゲスト';
const nickname=()=>String(G.store.get('pd.driver.name','')).slice(0,12);
const nameOf=r=>r.type==='car'?G.carName(r.id):r.type==='paint'?L.colors[r.i][0]+' 塗装':'100 P';
function refresh(d=C.read()){
 const left=L.state(d).left;
 $('ticketCount').textContent=left;
 $('ticketOpen').classList.toggle('ready',left>0);
 $('driverName').textContent=nickname()||label();
 $('driverOpen').classList.toggle('linked',!!user);
 $('crDraw').textContent='ガチャ '+left;
}
function release(){if(dlg.contains($('preview')))C.displayCar(null)}
function close(goBack=true){
 if(waiting)return;
 release();dlg.close();dlg.innerHTML='';mode='';refresh();
 if(goBack&&backToGarage)C.garage();
 backToGarage=false;
}
dlg.oncancel=e=>{e.preventDefault();close()};
function shell(title,body){
 release();
 dlg.innerHTML=`<header><button id="dpClose" aria-label="戻る">←</button><b>${title}</b><span>FUCHU <em>／</em> DRIVE</span></header>${body}<p id="dpStatus" role="status"></p>`;
 $('dpClose').onclick=()=>close();
 if(!dlg.open)dlg.showModal();
 $('dpClose').blur();
}
function status(text){if($('dpStatus'))$('dpStatus').textContent=text}
function button(id,text,cls=''){return '<button id="'+id+'" class="'+cls+'">'+text+'</button>'}
function cards(d){
 const s=L.state(d);
 return '<div class="dp-counts"><span>ROUND<b>'+s.rounds+' / 40</b></span><span>CIRCUIT<b>'+s.events+' / 9</b></span><span>GP WIN<b>'+s.wins+' / 9</b></span></div>';
}
function goRace(gp=false){close(false);gp?G.rally.gp():G.rally.select()}
function showDraw(){
 if(waiting)return;
 if(C.active()){backToGarage=true;C.close()}
 mode='draw';
 const d=C.read(),s=L.state(d),rows=L.pool(d,C.owns),type=rows[0].type;
 const signature=JSON.stringify([d,rows]);
 const first=rows[0],id=type==='car'?first.id:C.fleet().current;
 const opportunities=type==='car'?'未所持の車だけが出ます':type==='paint'?'全車収集済み・限定色が出ます':'全車・全色収集済み';
 shell('カーガチャ',`<div class="dp-grid"><section class="dp-stage"><div class="dp-tag">PIT LANE　/　${type==='car'?'CAR DROP':'COLLECTION'}</div>
 <div id="dpStudio"></div><h2 id="dpCarName"></h2><p>${opportunities}。重複なし。</p></section>
 <section class="dp-side dp-draw"><div class="dp-count">提供割合　／　プレビュー <b>◆ ${s.left}</b></div>
 <div class="dp-pool">${rows.map((r,i)=>`<button data-pick="${i}" aria-pressed="${!i}">${nameOf(r)} <b>${+(r.w/r.total*100).toFixed(2)}%</b></button>`).join('')}</div>
 <details><summary>無料券の条件・履歴 ${s.spent} 回　›</summary><p>購入不可。割合は小数第2位まで表示。</p>
 <p>初回は3ラウンド、サーキット1種目、ドライブ計2kmのいずれか。以降は10ラウンドごと、3種目ごと、GP 各クラス制覇、ドライブ12エリア発見で各1枚。再走は対象外。</p>
 <p>車6台 → 限定色6色 → 100 P。未獲得の候補で毎回再計算します。</p>
 <p>${(d.draws||[]).map(x=>nameOf(x==='points'?{type:'points'}:x.startsWith('paint')?{type:'paint',i:+x.slice(5)}:{type:'car',id:x})).join(' ・ ')||'まだ抽選していません'}</p></details>
 ${button('dpSpin',s.left?'1枚で引く　›':'サーキットへ　›','dp-red')}
 <p>次の1枚　${s.next}</p></section></div>`);
 function preview(i){
   const r=rows[i];
   C.displayCar($('dpStudio'),r.type==='car'?r.id:id,r.type==='paint'?L.colors[r.i][1]:undefined);
   $('dpCarName').textContent=nameOf(r);
   dlg.querySelectorAll('[data-pick]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.pick)===i));
 }
 preview(0);
 dlg.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>preview(+b.dataset.pick));
 const spin=$('dpSpin');
 spin.onclick=()=>{
   if(!s.left)return goRace();
   if(spin.disabled||!spin.isConnected)return;
   spin.disabled=true;
   const r=C.draw(signature);
   if(!r){showDraw();status('記録を再確認してください。新たな消費はありません。');return}
   G.sfx?.('ok');mode='prize';
   shell('獲得完了',`<div class="dp-grid"><section class="dp-stage dp-win"><div class="dp-tag">NEW　/　${r.type==='car'?'MACHINE':'REWARD'}</div><div id="dpStudio"></div><h2>${nameOf(r)}</h2><p>保存しました　／　残り ◆ ${s.left-1}</p></section>
   <section class="dp-side"><small>COLLECTION　/　${C.fleet().cars.length} OF 7</small>
   <h2>${r.type==='car'?'新しい愛車で走ろう':'ガレージをチェック'}</h2>
   ${r.type==='car'?'<div class="dp-counts"><span>POWER<b>'+Math.round(G.CARS[r.id].kw*1.36)+' PS</b></span><span>WEIGHT<b>'+G.CARS[r.id].kg+' kg</b></span><span>WIDTH<b>'+G.CARS[r.id].W.toFixed(2)+' m</b></span></div>':''}
   ${button('dpUse',r.type==='car'?'この車でサーキットへ　›':'サーキットへ　›','dp-red')}
   ${button('dpGarage','ガレージで見る')}${button('dpAgain','抽選一覧へ')}</section></div>`);
   C.displayCar($('dpStudio'),r.type==='car'?r.id:id,r.type==='paint'?L.colors[r.i][1]:undefined);
   $('dpGarage').onclick=()=>{close(false);C.prize(r)};
   $('dpUse').onclick=()=>{if(r.type==='car'&&!C.equip(r.id))return status('装着を保存できませんでした。');goRace()};
   $('dpAgain').onclick=showDraw;
 };
}
const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
async function request(path,method='GET',body){
 const r=await fetch(cfg.origin+path,{method,credentials:'omit',redirect:'error',cache:'no-store',
   signal:AbortSignal.timeout(16000),headers:{...(user?{Authorization:'Bearer '+user.token}:{}),...(body?{'Content-Type':'application/json'}:{})},
   body:body?JSON.stringify(body):undefined});
 if(!r.ok)throw Object.assign(Error('Account'),{status:r.status});
 return r.json();
}
function forget(){user=null;cloud=null;sessionStorage.removeItem(sessionKey)}
async function task(fn){
 if(waiting)return;
 waiting=true;dlg.inert=true;
 status('通信中…');
 try{await fn()}
 catch(e){
   if(e.status===401)forget();
   if(e.status===409)cloud=null;
   account();
   status(({401:'ログインをやり直してください。',403:'本人確認のため、再ログインしてから削除してください。',409:'別の端末で更新されました。再取得してください。',413:'記録の容量が上限を超えています。'})[e.status]||'完了できませんでした。通信と保存領域を確認してください。');
 }finally{waiting=false;dlg.inert=false;refresh()}
}
async function login(kind){
 if(!enabled)return;
 const verifier=b64(crypto.getRandomValues(new Uint8Array(32)));
 const challenge=b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
 const obj={kind,verifier,at:now()};
 if(cfg.scheme)localStorage.setItem(pendingKey,JSON.stringify(obj));
 else sessionStorage.setItem(pendingKey,JSON.stringify(obj));
 status('ブラウザで本人確認後にゲームへ戻ってください。');
 location.assign(cfg.origin+'/start?'+new URLSearchParams({challenge,kind,flow:cfg.scheme?'app':'web',platform:cfg.platform||'web'}));
}
async function fetchSave(){
 cloud=null;
 const r=await request('/save');
 if(!Number.isSafeInteger(r.rev)||r.rev<0||r.data&&!FDWallet(r.data))throw Error('Invalid save');
 cloud=r;
}
function receive(code){
 if(!enabled||!valid(code)||waiting||user)return;
 const storage=cfg.scheme?localStorage:sessionStorage;
 let pending;
 try{pending=JSON.parse(storage.getItem(pendingKey))}catch{return}
 if(!pending||now()-pending.at>720000||!valid(pending.verifier))return;
 storage.removeItem(pendingKey);
 if(!dlg.open)account();
 task(async()=>{
   const u=await request('/exchange','POST',{code,verifier:pending.verifier});
   if(!valid(u.token)||!valid(u.id)||u.kind!==pending.kind)throw Error('Invalid session');
   sessionStorage.setItem(sessionKey,JSON.stringify(u));user=u;
   await fetchSave();account();status('ログインしました。端末の記録はそのままです。');
 });
}
function account(){
 mode='account';
 const d=C.read(),s=L.state(d),f=C.fleet(),store=G.shop.adapter;
 const loginButtons=button('dpApple','Apple でサインイン','dp-apple')+button('dpGoogle','Google でログイン','dp-google');
 const actions=cloud?`
 <p>${cloud.data?'クラウド　'+new Date(cloud.changed).toLocaleString('ja-JP')+'　／　'+cloud.data.wallet.points+' P'+cards(cloud.data.wallet):'クラウドの記録はありません。'}</p>
 ${button('dpPush','この端末の記録を保存','dp-red')}${cloud.data?button('dpPull','クラウドから読み込む'):''}`:'';
 shell('ドライバー',`<div class="dp-grid"><section class="dp-info">
 <div class="dp-tag">DRIVER　/　${user?'CONNECTED':'LOCAL'}</div>
 <h2>${label()}${user?'　·　'+user.id.slice(0,8):''}</h2>
 <div class="dp-inline"><input type="text" id="dpNick" aria-label="端末のニックネーム" maxlength="12" placeholder="ニックネーム"><button id="dpName">変更</button></div>
 ${cards(d)}<p>${G.carName(f.current)}　／　${d.points.toLocaleString('ja-JP')} P</p>
 ${button('dpGP','GRAND PRIX　'+(s.unlocked?s.wins+' / 9':'参戦条件')+'　›','dp-red')}
 ${button('dpDraw','カーガチャ　◆ '+s.left+'　›')}
 </section><section class="dp-side"><small>ACCOUNT　／　引き継ぎ</small>
 ${user?actions+button('dpCheck','クラウドを確認')+button('dpLogout','ログアウト')+button('dpDelete','アカウントを削除','dp-delete'):
 loginButtons+(enabled?'':'<p>この版ではログインの準備中です。ゲストでもレースとガチャを楽しめます。</p>')}
 <p>ログインは任意です。連携先ごとに別の記録です。チャレンジ・車庫・抽選・レースは手動で引き継ぎます。ログアウトやアカウント削除後も端末の記録は残ります。</p>
 ${store?button('dpRestore','ストアの購入を復元'):''}
 <p>購入は同じストアのアカウントで復元します。購入権、練習成績、端末設定はクラウド対象外です。</p></section></div>`);
 refresh(d);
 $('dpNick').value=nickname();
 $('dpName').onclick=()=>{
   const text=$('dpNick').value.trim();
   if(!G.store.set('pd.driver.name',text))return status('保存できませんでした。');
   refresh();status('この端末のニックネームを保存しました。');
 };
 $('dpDraw').onclick=showDraw;
 $('dpGP').onclick=()=>goRace(true);
 if(store){
   $('dpRestore').disabled=store.status==='unavailable';
   $('dpRestore').onclick=()=>task(async()=>{const ok=await G.shop.restore();account();status(ok===true?'購入を復元しました。':ok===false?'復元できる購入がありません。':'購入を確認できませんでした。')});
 }
 if(!user){
   for(const kind of ['Apple','Google']){
     const b=$('dp'+kind);b.disabled=!enabled;b.onclick=()=>task(()=>login(kind.toLowerCase()));
   }
   return;
 }
 $('dpCheck').onclick=()=>task(async()=>{await fetchSave();account()});
 $('dpLogout').onclick=()=>task(async()=>{
   let offline=false;try{await request('/logout','POST')}catch{offline=true}
   forget();account();status(offline?'この端末でログアウトしました。サーバーのセッションは期限まで残る場合があります。':'ログアウトしました。');
 });
 function confirm(action,text,handler){
   const pane=dlg.querySelector('.dp-side');
   pane.innerHTML='<small>CONFIRM　／　確認</small><h2>'+action+'</h2><p>'+text+'</p>'+button('dpConfirm',action,'dp-red')+button('dpCancel','キャンセル');
   pane.scrollTop=0;$('dpConfirm').onclick=()=>task(handler);$('dpCancel').onclick=account;
 }
 $('dpDelete').onclick=()=>confirm('アカウントを削除','クラウドの全記録を削除し、すべての端末で連携を解除します。元には戻せません。端末の記録・ストアでの購入は残ります。',async()=>{
   await request('/account','DELETE');forget();account();status('アカウントを削除しました。');
 });
 if(!cloud)return;
 const saved=cloud;
 const snapshot={version:1,wallet:d};
 const writable=!window.PD_PLATFORM?.pendingWallet&&FDWallet(snapshot);
 $('dpPush').disabled=!writable;
 $('dpPush').onclick=()=>confirm('クラウドに保存','この端末の '+d.points+' P・'+s.rounds+' ラウンドの記録でクラウドを更新します。以前の記録とは合算しません。',async()=>{
   if(JSON.stringify(d)!==JSON.stringify(C.read()))throw Error('Changed');
   cloud=await request('/save','PUT',{rev:saved.rev,data:snapshot});account();status('クラウドに保存しました。');
 });
 if(saved.data){
   $('dpPull').disabled=!writable;
   $('dpPull').onclick=()=>confirm('この端末に読み込む','端末の '+d.points+' P を含む進行状況をクラウドの '+saved.data.wallet.points+' P の記録に置き換えます。端末での未保存の進行は失われます。',async()=>{
     await fetchSave();
     if(cloud.rev!==saved.rev||JSON.stringify(C.read())!==JSON.stringify(d))throw Object.assign(Error(),{status:409});
     if(!cloud.data||!G.store.set(wallet,cloud.data.wallet))throw Error('Write failed');
     C.refresh();account();status('クラウドの記録を読み込みました。');
   });
 }
}
$('driverOpen').onclick=account;
$('ticketOpen').onclick=$('crDraw').onclick=showDraw;
G.driver={active:()=>dlg.open,close,receive,refresh};
refresh();
const code=location.hash.match(/^#driver=([\w-]{43})$/)?.[1];
if(code&&!cfg.scheme){history.replaceState(null,'',location.pathname+location.search);receive(code)}
}
