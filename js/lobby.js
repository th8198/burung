// Title -> two routes. The career wallet is shared, but only circuit races take crew stats.
{
const $=id=>document.getElementById(id),home=$('home');
const labels={title:'府中ドライブ',choose:'モード選択',practice:'運転練習',race:'レーシング'};
function zone(){return home.dataset.zone}
function refresh(){
 const d=G.career.read(),s=G.league.state(d),t=G.team.setup(d),f=G.career.fleet();
 $('gpWins').textContent=s.wins+'/9';
 $('raceRide').textContent=G.carName(f.current);
 $('raceFace').innerHTML=t.pilot?G.driver.icon('pilot',t.pilot.i):'<i>+</i>';
 $('racePilot').textContent=t.pilot?'★'.repeat(t.pilot.rank)+'　'+t.pilot.name:'パイロット未選択';
 $('teamValues').textContent='加速 +'+t.bonus[0]+'%　旋回 +'+t.bonus[1]+'%　制動 +'+t.bonus[2]+'%';
 $('raceContinue').textContent=s.unlocked?(s.wins===9?'GP　／　再挑戦　›':'GP '+G.league.cups[Math.floor(s.wins/3)]+'　・　第'+(s.wins%3+1)+'戦　›'):'サーキットへ　'+s.events+'/3　›';
}
function go(where){
 if(!Object.hasOwn(labels,where))return;
 home.dataset.zone=where;
 home.setAttribute('aria-label',labels[where]);
 home.removeAttribute('aria-labelledby');
 $('lobbyTitle').innerHTML=where==='practice'?'<span>運転</span>練習':'<span>府中</span>ドライブ';
 const logo=$('lobbyTitle').nextElementSibling;
 logo.innerHTML='<i></i>'+(where==='practice'?'DRIVING SCHOOL':'FUCHU DRIVE')+'<i></i>';
 $('modeReturn').setAttribute('aria-label',where==='choose'?'タイトルに戻る':'モード選択に戻る');
 $('modeReturn').querySelector('b').textContent=where==='choose'?'タイトル':'モード';
 refresh();
}
function back(){
 if(zone()==='title')return false;
 go(zone()==='choose'?'title':'choose');return true;
}
$('enterGrid').onclick=()=>go('choose');
$('trainingMode').onclick=()=>go('practice');
$('racingMode').onclick=()=>go('race');
$('modeReturn').onclick=back;
$('crewOpen').onclick=()=>G.driver.team('pilot');
$('raceSquad').onclick=()=>G.driver.team('pilot',!G.team.load(G.career.read()).pilotList.length);
$('partsOpen').onclick=()=>G.driver.team('part');
$('gpOpen').onclick=()=>G.rally.gp();
$('raceContinue').onclick=()=>G.league.state(G.career.read()).unlocked?G.rally.gp():G.rally.select();
G.lobby={go,back,zone,refresh};
refresh();
}
