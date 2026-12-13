// Stages: everyday practice first (back-in parking at a supermarket, driving to places in Fuchu by day, at
// dusk, at night and in the rain), then the driving-school course lessons, the two exams (仮免許 技能検定,
// 卒業検定) and free driving. Practice is never scored: mistakes come back as one thing to look at next time.
// Exams keep the 減点 scoring with a pass line of 70 and stop at once on a serious mistake.
{
const net = G.net, P = G.player, hyp = Math.hypot, F = G.COURSE.feats, $ = id => document.getElementById(id), L = G.L;

// ---- mistakes: what they are, how to avoid them, and (in exams) what they cost. Points and 検定中止 (fatal) follow
// the police scoring standard for driving tests (運転免許技能試験実施基準 別添6「採点基準」, 警察庁 2024, and its
// 運用の標準, 2026); p is the road test (路上), pc the course test (場内) where the two differ
const PEN = G.PEN = {
  red: { t: L('신호 위반 (빨간불)', '信号無視（赤）'), tip: L('빨간불에서는 차의 어느 부분도 정지선을 넘으면 안 돼요. 넘으면 검정 중지예요.', '赤信号では、車体のどこも停止線を越えてはいけません。越えると検定中止です。'), p: 20, fatal: true },
  yellow: { t: L('신호 위반 (노란불)', '信号無視（黄）'), tip: L('노란불로 바뀌었을 때 안전하게 멈출 수 있는 거리였어요. 그럴 땐 정지선 앞에서 멈추고, 너무 가까워 멈출 수 없을 때만 그대로 지나가요.', '黄色に変わったとき、安全に止まれる距離でした。止まれるときは停止線の手前で止まり、近すぎて止まれないときだけそのまま進みます。'), p: 20, fatal: true },
  stopover: { t: L('정지 위치 부적절 (정지선을 조금 넘음)', '停止位置不適（停止線を少し越えた）'), tip: L('빨간불에서는 차 앞 끝이 정지선을 넘지 않는 자리에 멈춰요. 더 넘어가면 신호 위반이에요.', '赤信号では、車の先端が停止線を越えない位置で止まります。それ以上越えると信号無視です。'), p: 5 },
  stopfar: { t: L('정지 위치 부적절 (너무 앞에서 멈춤)', '停止位置不適（手前すぎ）'), tip: L('止まれ에서는 정지선 2m 안쪽, 정지선 바로 앞에서 멈춰요. 멀리서 멈췄다면 정지선 앞까지 가서 한 번 더 멈춰요.', '「止まれ」は停止線の直前、2m以内で止まります。手前で止まったら、停止線の前まで進んでもう一度止まります。'), p: 5 },
  stop: { t: L('일시정지 위반 (止まれ)', '指定場所不停止（止まれ）'), tip: L('「止まれ」에서는 정지선 바로 앞에서 바퀴가 완전히 멈춰야 해요.', '「止まれ」では停止線の直前でタイヤを完全に止めます。'), p: 20, fatal: true },
  stoproll: { t: L('완전히 멈추지 않고 통과 (止まれ)', '止まりきらずに通過（止まれ）'), tip: L('속도는 줄였지만 완전히 멈추기 전에 정지선을 넘었어요. 정지선 바로 앞에서 바퀴가 멈출 때까지 브레이크를 유지해요.', '速度は落ちましたが、完全に止まる前に停止線を越えました。停止線の直前でタイヤが止まるまでブレーキを保ちます。'), p: 20, fatal: true },
  lx: { t: L('건널목 일시정지 위반', '踏切不停止'), tip: L('철도 건널목 앞에서는 정지선 바로 앞(2m 안쪽)에서 반드시 완전히 멈춰요.', '踏切の手前では、停止線の直前（2m以内）で必ず完全に止まります。'), p: 20, fatal: true },
  lxroll: { t: L('건널목에서 완전히 멈추지 않음', '踏切で止まりきらない'), tip: L('천천히 지나가도 위반이에요. 건널목 앞에서 바퀴를 완전히 멈춘 뒤 좌우를 봐요.', 'ゆっくりでも通過は違反です。踏切の手前でタイヤを完全に止めてから左右を見ます。'), p: 20, fatal: true },
  lxgate: { t: L('차단기 내려간 건널목 진입', '遮断機の下りた踏切に進入'), tip: L('경보가 울리면 절대 들어가지 않아요.', '警報が鳴ったら絶対に入りません。'), p: 40, fatal: true },
  lxcheck: { t: L('건널목 좌우 확인 부족', '踏切の左右確認不足'), tip: L('멈춘 채 왼쪽과 오른쪽을 둘 다 눈으로 확인해요.', '止まったまま左右を両方、目で確かめます。'), p: 10 },
  crash: { t: L('접촉 사고', '接触事故'), tip: L('앞차와 거리를 넉넉히, 옆은 1m 넘게 띄워요.', '前の車との距離を十分に、横は1m以上あけます。'), p: 20, fatal: true },
  train: { t: L('열차와 충돌', '列車と衝突'), tip: L('건널목에서는 멈추고, 보고, 건너요.', '踏切では止まって、見て、渡ります。'), p: 100, fatal: true },
  pedhit: { t: L('인명 사고', '人身事故'), tip: L('보행자가 보이면 속도를 줄이고 멈출 준비를 해요.', '歩行者が見えたら速度を落とし、止まれる準備をします。'), p: 50, fatal: true },
  bikehit: { t: L('자전거와 접촉', '自転車と接触'), tip: L('자전거는 흔들려요. 옆을 지날 땐 넉넉히 띄워요.', '自転車はふらつきます。横を通るときは十分にあけます。'), p: 50, fatal: true },
  ped: { t: L('횡단 보행자 방해', '横断歩行者妨害'), tip: L('횡단보도에 사람이 있거나 건너려 하면 정지선 앞에서 멈춰요.', '横断歩道を渡る人・渡ろうとする人がいたら停止線の手前で止まります。'), p: 20, fatal: true },
  wrong: { t: L('중앙선 넘음 (우측 통행)', '右側通行（センターライン越え）'), tip: L('일본은 왼쪽 통행이에요. 중앙선을 넘지 마세요.', '日本は左側通行です。センターラインを越えないようにします。'), p: 20, fatal: true },
  oneway: { t: L('일방통행 역주행', '一方通行の逆走'), tip: L('파란 一方通行 표지와 빨간 진입금지 표지를 봐요.', '青い「一方通行」と赤い「進入禁止」の標識を見ます。'), p: 20, fatal: true },
  fast: { t: L('속도 초과', '速度超過'), tip: L('표지의 최고 속도, 표지가 없으면 법정 속도(중앙선 없는 생활도로 30km/h, 그 밖의 일반도로 60km/h)를 넘지 않아요. 커브 전에 미리 줄여요.', '標識の最高速度、標識がなければ法定速度（中央線のない生活道路は30km/h、それ以外の一般道路は60km/h）を超えません。カーブの前に減速します。'), p: 20 },
  wall: { t: L('충돌 (건물·담·전봇대)', '衝突（建物・塀・電柱）'), tip: L('차 앞 끝과 옆 거울로 거리를 확인하며 천천히.', '車の先端とサイドミラーで距離を確かめながらゆっくり。'), p: 20, fatal: true },
  curb: { t: L('보도 턱에 올라탐', '縁石に乗り上げ'), tip: L('회전할 때 안쪽 뒷바퀴는 더 안쪽을 지나가요 (내륜차).', '曲がるとき、内側の後輪はさらに内側を通ります（内輪差）。'), p: 10 },
  curbc: { t: L('탈륜 (脱輪)', '脱輪'), tip: L('바퀴가 길 밖으로 나가면 멈추고 후진해서 다시 해요.', 'タイヤが道からはみ出したら止まり、バックしてやり直します。'), p: 5 },
  offc: { t: L('탈륜한 채 계속 진행', '脱輪したまま進行'), tip: L('탈륜하면 바로 멈추고 후진해서 고쳐요.', '脱輪したらすぐ止まり、バックして直します。'), p: 20, fatal: true },
  pole: { t: L('폴 접촉 (가볍게)', '接触（ポールに軽く）'), tip: L('거울로 폴과의 거리를 보며 아주 천천히 움직여요. 닿으면 바로 멈추고 고쳐요.', 'ミラーでポールとの距離を見ながら、ごくゆっくり動かします。触れたらすぐ止まって直します。'), p: 20 },
  polebig: { t: L('폴 접촉 (세게)', '接触（ポールに強く）'), tip: L('폴에 세게 닿으면 검정 중지예요. 좁은 곳은 걷는 속도보다 천천히.', 'ポールに強く当たると検定中止です。狭い所は歩くより遅く。'), p: 20, fatal: true },
  kiri: { t: L('다시 꺾기 (切り返し)', '切り返し'), tip: L('한 번에 들어가도록 시작 위치와 핸들 꺾는 시점을 맞춰요.', '一度で入れるよう、止める位置とハンドルを切るタイミングを合わせます。'), p: 10, pc: 5 },
  kiriover: { t: L('다시 꺾기 횟수 초과', '切り返しの回数超過'), tip: L('검정에서는 세 번 넘게 고치면 중지예요. 차를 길과 평행하게 세운 뒤 시작해요.', '検定では3回を超えると中止です。車を道と平行に止めてから始めます。'), p: 20, fatal: true },
  markover: { t: '止まる位置を越えた', tip: '白い線の手前で止まれるよう、早めにアクセルを離し、ブレーキを少しずつ強く踏みます。', p: 5 },
  pb: { t: L('주차 브레이크를 건 채 주행', 'パーキングブレーキの戻し忘れ'), tip: L('출발 전에 주차 브레이크를 풀어요.', '発進前にパーキングブレーキを戻します。'), p: 5 },
  hard: { t: L('급브레이크', '急ブレーキ'), tip: L('약 0.4G가 넘는 강한 브레이크는 위험을 피할 때 말고는 감점이에요. 노란불에 무리하게 서려다 급브레이크가 되는 것도 같아요. 정지선 30m 전부터 천천히 감속하고, 키보드는 S를 꾹 누르면 부드럽게 서요.', 'おおむね0.4Gを超える強いブレーキは、危険を避けるとき以外は減点です。黄色で無理に止まろうとして急ブレーキになるのも同じです。停止線の30m手前からゆっくり減速し、キーボードはSを押し続けると穏やかに止まります。'), p: 10 },
  close: { t: L('차간 거리 부족', '車間距離不保持'), tip: L('속도에서 15를 뺀 만큼의 미터를 띄워요 (40km/h면 25m).', '速度から15を引いた数のメートルを空けます（40km/hなら25m）。'), p: 10 },
  sig: { t: L('방향지시 안 함 (合図不履行)', '合図不履行'), tip: L('좌·우회전은 교차로 30m 앞에서 깜빡이를 켜요.', '右左折は交差点の30m手前で合図を出します。'), p: 5 },
  siglate: { t: L('방향지시가 늦음', '合図の時期が遅い'), tip: L('좌·우회전 깜빡이는 교차로 30m 앞에서 켜요. 천천히 가는 골목에서도 기준은 30m예요.', '右左折の合図は交差点の30m手前から。ゆっくり走る路地でも基準は30mです。'), p: 5 },
  lcsig: { t: L('진로 변경 방향지시 안 함', '進路変更の合図不履行'), tip: L('차선을 바꿀 때는 3초 전에 깜빡이를 켜요.', '進路変更は3秒前に合図を出します。'), p: 5 },
  lclate: { t: L('진로 변경 방향지시가 늦음', '進路変更の合図が遅い'), tip: L('깜빡이를 켜고 3초 지난 뒤에 차선을 바꿔요.', '合図を出して3秒たってから進路を変えます。'), p: 5 },
  turncheck: { t: L('회전 전 안전 확인 부족', '右左折時の安全不確認'), tip: L('좌회전 전엔 왼쪽 뒤(자전거), 우회전 전엔 오른쪽을 눈으로 확인해요.', '左折の前は左後方（自転車）、右折の前は右側を目で確かめます。'), p: 10 },
  startcheck: { t: L('발진 시 안전 확인 부족', '発進時の安全不確認'), tip: L('출발 전에 오른쪽 뒤를 눈으로 보고 출발해요.', '発進の前に右後方を目で確かめてから出ます。'), p: 10 },
  startsig: { t: L('발진 시 방향지시 안 함', '発進時の合図不履行'), tip: L('길가에서 출발할 때는 오른쪽 깜빡이를 켜요.', '道の端から発進するときは右の合図を出します。'), p: 5 },
  stopsig: { t: L('정차 시 방향지시 안 함', '停車時の合図不履行'), tip: L('왼쪽에 세울 때는 왼쪽 깜빡이를 켜요.', '左に寄せて止めるときは左の合図を出します。'), p: 5 },
  accel: { t: L('가속 부족 (指定速度)', '加速不良（指定速度）'), tip: L('외주 직선에서는 40km/h 가까이 가속해요.', '外周の直線では40km/hくらいまで加速します。'), p: 10 },
  bike: { t: L('자전거 옆 간격 부족', '側方等間隔不保持（自転車）'), tip: L('자전거 옆은 1m 넘게 띄우고 천천히 지나가요.', '自転車の横は1m以上あけ、ゆっくり通ります。'), p: 20 },
  hazard: { t: L('위험 예측 부족', '危険予測の不足'), tip: L('좁은 길에서 공이 굴러오면 아이가 뒤따라 나와요.', '狭い道でボールが転がってきたら、子どもが追って出てきます。'), p: 10 },
  // a wrong turn costs nothing in a test (the examiner leads you back): it is only noted in practice
  offroute: { t: L('지시한 길을 벗어남', '指示された道から外れた'), tip: L('안내를 잘 듣고, 미니맵 파란 선을 따라가요.', '案内をよく聞き、ミニマップの青い線に沿って走ります。'), p: 0 },
  passfast: { t: L('좁은 길에서 빠르게 엇갈림', '狭い道ですれ違いの速度が高い'), tip: L('좁은 길에서 마주 오는 차와는 10km/h 이하로, 아니면 멈춰서 엇갈려요.', '狭い道の対向車とは10km/h以下で、または止まってすれ違います。'), p: 10 },
  passgap: { t: L('마주 오는 차와 간격이 좁음', '側方等間隔不保持（対向車）'), tip: L('왼쪽에 붙여 30cm 넘게 띄워요. 안 되면 멈춰서 기다려요.', '左に寄せて30cm以上あけます。無理なら止まって待ちます。'), p: 20 },
  // making a car that goes first brake: a little is 優先判断不良, hard (or nearly a crash) is 進行妨害
  yield: { t: L('우선 판단 불량', '優先判断不良'), tip: L('우회전은 마주 오는 직진·좌회전 차가 먼저, 止まれ 뒤에는 교차하는 길의 차가 먼저예요. 상대가 속도를 줄이지 않아도 되도록 기다려요.', '右折は対向の直進車・左折車が先、「止まれ」のあとは交差する道の車が先です。相手が速度を落とさずにすむよう待ちます。'), p: 20, pc: 10 },
  block: { t: L('진행 방해', '進行妨害'), tip: L('먼저 갈 차 앞으로 나가서 급브레이크를 밟게 했어요. 우회전은 마주 오는 차가 지나간 뒤에, 止まれ 뒤에는 좌우의 차가 지나간 뒤에 가요.', '先に行く車の前に出て、急ブレーキを踏ませました。右折は対向車が通り過ぎてから、「止まれ」のあとは左右の車が通り過ぎてから進みます。'), p: 20, fatal: true },
  cutin: { t: L('뒤차 방해 (진로 변경)', '後車妨害（進路変更）'), tip: L('차선을 바꿀 때는 뒤차가 속도를 바꾸지 않아도 될 만큼 거리가 있을 때만. 거울과 눈으로 확인하고 3초 전에 깜빡이.', '進路変更は、後ろの車が速度を変えずにすむ距離があるときだけ。ミラーと目で確かめ、3秒前に合図を出します。'), p: 20, fatal: true },
  passleft: { t: L('왼쪽에 붙이지 않음', '左に寄せていない'), tip: L('마주 오는 차가 보이면 왼쪽에 붙여 지나갈 폭을 만들어요. 상대 차가 멈춰서 기다렸어요.', '対向車が見えたら左に寄せて、通れる幅をあけます。相手の車が止まって待っていました。'), p: 5 },
  makikomi: { t: L('좌회전 때 자전거 말려들게 함 (巻き込み)', '左折時の巻き込み'), tip: L('좌회전 전에 왼쪽 거울과 눈으로 자전거를 보고, 오고 있으면 먼저 보내요.', '左折の前に左ミラーと目で自転車を確かめ、来ていたら先に行かせます。'), p: 20, fatal: true },
  // getting in and out, and the car made ready (exams: exam.js). 安全不確認 [降車], 安全措置不適 [ドア] [鏡] [帯]
  // [Ａ変速] and 運転姿勢不良 [席], as in the 運用の標準 (警察庁 2026)
  doorlook: { t: '安全不確認（ドアを開ける前）', tip: 'ドアを開ける前に、後ろから車や自転車が来ていないか目で確かめます。乗るときも降りるときも同じです。', p: 10 },
  belt: { t: '安全措置不適（シートベルト）', tip: '発進の前にシートベルトを締めます。', p: 10 },
  door: { t: '安全措置不適（ドア）', tip: '運転席のドアを完全に閉めてから走ります。', p: 5 },
  mirror: { t: '安全措置不適（ミラー）', tip: '発進の前に、ルームミラーと左右のミラーが合っているか確かめます。', p: 5 },
  seat: { t: '運転姿勢不良（シート）', tip: 'ブレーキを奥まで踏めて、ハンドルに正対できる位置にシートを合わせます。', p: 5 },
  shiftnb: { t: '安全措置不適（ブレーキなしで変速）', tip: '止まっているときのシフト操作は、ブレーキを踏んだまま行います。', p: 5 },
  // the test is stopped (運転免許技能試験実施基準 第12, 警察庁 2024): the examiner had to brake, or the points lost
  // already rule out a pass
  assist: { t: '試験官補助（補助ブレーキ）', tip: '危険を避けるため、試験官がブレーキを踏みました。早めに速度を落とし、前と周りをよく見ます。', p: 0, fatal: true },
  over70: { t: '減点超過', tip: '減点の合計で、合格点の70点に届かないことが決まりました。多かったミスから練習しましょう。', p: 0, fatal: true }
};

// ---- stages
const STAGES = G.STAGES = [
  { id: 'p1', grp: L('생활 운전 연습', '暮らしの運転練習'), name: L('마트 후진 주차', 'スーパーでバック駐車'), desc: L('빈 칸 바로 앞에서 시작해요. 양옆에 차가 선 칸에 후진으로 넣고, 같은 자리에서 몇 번이든 다시', '空き枠のすぐ前からスタート。両側に車がいる枠にバックで入れて、同じ場所で何度でもやり直せます'), where: 'lot', kind: 'lot', rec: true },
  { id: 'm4', name: L('마트까지 운전해서 주차', 'スーパーまで運転して駐車'), desc: L('집에서 마트까지 안내를 따라 운전하고, 주차장에서 후진으로 세워요', '家からスーパーまで案内に従って運転し、駐車場でバックで止めます'), where: 'road', kind: 'scene', scene: 'market', time: 'day', weather: 'clear' },
  { id: 'm1', grp: L('장면 연습', '場面練習'), name: L('좁은 길에서 엇갈리기', '狭い道ですれ違い'), desc: L('마주 오는 차가 오면 왼쪽에 붙여 천천히, 아니면 멈춰서 먼저 보내요', '対向車が来たら左に寄せてゆっくり、または止まって先に通します'), where: 'road', kind: 'scene', scene: 'pass', time: 'day', weather: 'clear' },
  { id: 'm2', name: L('좌회전 때 자전거 확인', '左折の巻き込み確認'), desc: L('좌회전 전에 왼쪽 뒤의 자전거를 보고 먼저 보내요', '左折の前に左後ろの自転車を確かめ、先に行かせます'), where: 'road', kind: 'scene', scene: 'bike', time: 'day', weather: 'clear' },
  { id: 'm3', name: L('신호 없는 횡단보도', '信号のない横断歩道'), desc: L('건너려는 사람이 있으면 멈춰서 먼저 보내요', '渡ろうとする人がいたら止まって先に渡ってもらいます'), where: 'road', kind: 'scene', scene: 'cross', time: 'day', weather: 'clear' },
  { id: 'r1', grp: L('후추의 길을 달리기', '府中の道を走る'), name: L('목적지까지 운전 (낮)', '目的地まで運転（昼）'), desc: L('후추의 실제 거리. 안내를 따라가서 왼쪽에 붙여 세워요', '府中の実際の道。案内に従って走り、左に寄せて止めます'), where: 'road', kind: 'free', time: 'day', weather: 'clear' },
  { id: 'r2', name: L('해 질 녘', '夕暮れ'), desc: L('해가 후지산 쪽으로 질 때. 눈부심과 길어지는 그림자', '富士山の方へ日が沈むころ。まぶしさと長い影'), where: 'road', kind: 'free', time: 'dusk', weather: 'clear' },
  { id: 'r3', name: L('밤길', '夜道'), desc: L('전조등, 가로등, 어두운 골목의 보행자', 'ヘッドライト、街灯、暗い路地の歩行者'), where: 'road', kind: 'free', time: 'night', weather: 'clear' },
  { id: 'r4', name: L('비 오는 날', '雨の日'), desc: L('젖은 노면은 덜 서요. 와이퍼와 차간 거리', 'ぬれた路面は止まりにくい。ワイパーと車間距離'), where: 'road', kind: 'free', time: 'day', weather: 'rain' },
  // the 第一段階 lessons in driving-school order (no: their place; each opens when the one before has ★2), each with
  // its goal, why it matters, and what the examiner watches (looks: PEN keys)
  { id: 'c0', grp: '教習所コース（第一段階）', name: '発進と停止', desc: '運転の基本。発進の手順と、白い線の手前にぴたりと止まる練習', where: 'course', kind: 'lesson', plan: 'basics', no: 1, tag: 'はじめての人に',
    goal: 'ブレーキ → D → パーキングブレーキを戻す → 右の合図 → 右後方を目で確認、の順で発進し、白い線の手前にぴたりと止まる',
    why: '発進の手順は検定のいちばん最初に見られます。思った位置に止まる感覚は、停止線や一時停止の基本です',
    looks: ['startcheck', 'startsig', 'pb', 'hard', 'markover', 'stopsig'] },
  { id: 'c1', name: '外周と速度の調節', desc: '外周を左回りに1周。直線では40km/hまで加速し、カーブの手前で減速して発着点に止まります', where: 'course', kind: 'lesson', plan: 'loop', no: 2,
    goal: '外周の直線で40km/h近くまで加速し、カーブの手前でブレーキを終えてから曲がる',
    why: '指定速度まで加速できないと検定では減点です。カーブの手前で減速を終えるのが、安全な速度調節の基本です',
    looks: ['accel', 'fast', 'hard', 'wrong', 'stopsig'] },
  { id: 'c7', name: '交差点の右左折', desc: '30m手前の合図、左折の巻き込み確認、右折の確認。左折4回と右折2回', where: 'course', kind: 'lesson', plan: 'turns', no: 3,
    goal: '曲がる30m手前で合図を出し、左折は左に寄せて左後方を、右折は中央に寄せて右側を目で確認してから、ゆっくり曲がる',
    why: '合図の遅れと確認不足は、検定でいちばん多い減点です。左折の巻き込み事故を防ぐ確認でもあります',
    looks: ['sig', 'siglate', 'turncheck', 'curb', 'yield'] },
  { id: 'c2', name: '信号・止まれ・踏切', desc: '信号交差点、「止まれ」、踏切。停止線の直前で止まり、左右を確認します', where: 'course', kind: 'lesson', plan: 'cross', no: 4,
    goal: '「止まれ」と踏切では停止線の直前でタイヤを完全に止め、左右を目で確認してから進む。黄色・赤では停止線の手前で止まる',
    why: '止まらない・止まりきらないは、一回で検定中止になるいちばん重いミスです',
    looks: ['red', 'yellow', 'stop', 'stoproll', 'stopfar', 'lx', 'lxcheck'] },
  { id: 'c3', name: 'S字', desc: '狭いS字を縁石に触れずに通り抜けます', where: 'course', kind: 'lesson', plan: 's', no: 5,
    goal: '歩くくらいの速さで、外側の縁石との間隔を見ながら、ハンドルを少しずつ切って通り抜ける',
    why: '狭い道で車の幅と内輪差をつかむ練習です。脱輪したまま進むと検定中止です',
    looks: ['curbc', 'offc', 'curb'] },
  { id: 'c4', name: 'クランク', desc: '直角に曲がる狭い道。車の先端と内側の後輪の感覚', where: 'course', kind: 'lesson', plan: 'crank', no: 6,
    goal: 'ごくゆっくり進み、車の先端が角を過ぎてからハンドルを大きく切る',
    why: '切るのが早いと内側の後輪が縁石に乗ります。狭い直角の曲がり角の基本です',
    looks: ['curbc', 'offc', 'curb'] },
  // the exams: from getting in to getting out (proc), with the examiner beside you. 修了検定 is the 仮免許 course test
  // (外周 at the given speed, turns, a signal, 止まれ, the level crossing, S字 and クランク; no bays: those come in the
  // second stage), about 1.2 km from the 発着点 back to it
  { id: 'x1', grp: '修了検定', name: '修了検定（仮免許 技能検定）', desc: '乗車から降車まで。試験官の指示でコースを走り、発着点に止めます。70点以上で合格', where: 'course', kind: 'exam', plan: 'exam', exam: true, proc: true,
    goal: '外周（指示速度40km/h）、交差点の右左折、信号、一時停止、踏切、S字、クランク。試験官の指示どおりに走り、発着点に止めて降ります',
    why: '乗車 → 発進 → コース → 発着点で停止 → 降車。ドアを開ける前は、乗るときも降りるときも後方を目で確認します',
    looks: ['red', 'stop', 'lx', 'offc', 'polebig', 'assist', 'over70'] },
  { id: 'c5', grp: '第二段階と卒業検定', name: '方向変換（車庫入れ）', desc: '車庫のすぐ手前からスタート。通り過ぎてバックで入れ、前に出ます', where: 'course', kind: 'lesson', plan: 'garage',
    goal: '車庫を通り過ぎて止まり、ミラーと目で後ろを確かめながら、ごくゆっくりバックで入れる',
    why: '卒業検定では方向変換か縦列駐車のどちらかが出ます。ポールに強く当たると検定中止です',
    looks: ['kiri', 'pole', 'polebig', 'curbc'] },
  { id: 'c6', name: '縦列駐車', desc: '枠のすぐ手前からスタート。左の枠にバックで縦列駐車して出ます', where: 'course', kind: 'lesson', plan: 'park',
    goal: '枠を通り過ぎて止まり、左後ろを見ながらバックし、車を枠と平行にして止める',
    why: '卒業検定では方向変換か縦列駐車のどちらかが出ます。出るときは右の合図と後方確認です',
    looks: ['kiri', 'pole', 'polebig', 'startsig', 'startcheck'] },
  { id: 'x2', name: '卒業検定（路上）', desc: '乗車から降車まで。指示どおりに実際の道を走り、最後に左に寄せて停車します', where: 'road', kind: 'exam', plan: 'road', exam: true, proc: true, time: 'day', weather: 'clear',
    goal: '試験官の指示どおりに府中の実際の道を走り、最後に左に寄せて止めて降ります',
    why: '乗車 → 発進 → 路上 → 左に寄せて停車 → 降車。歩行者、自転車、ほかの車への気配りも見られます',
    looks: ['red', 'stop', 'ped', 'block', 'crash', 'assist', 'over70'] },
  { id: 'free', grp: L('자유 주행', '自由運転'), name: L('자유 주행', '自由運転'), desc: L('시간과 날씨를 골라 마음대로 달려요', '時間と天気を選んで自由に走ります'), where: 'road', kind: 'free', choose: true }
];
const progress = G.store.get('pd.progress', {});
progress.stars = progress.stars || {}; progress.tries = progress.tries || {}; progress.weak = progress.weak || {}; progress.exams = progress.exams || {};
const saveProgress = () => G.store.set('pd.progress', progress);
// the 第一段階 lessons go in order: the next one opens at ★2 (a lesson finished before stars existed counts as ★2);
// the rest is open, but the road exam waits for a pass in the course exam
const LESSONS = G.LESSONS = STAGES.filter(s => s.no);
const starsOf = G.starsOf = id => progress.stars[id] || (progress[id] ? 2 : 0);
const unlocked = st => G.settings.allOpen || (st.no > 1 ? starsOf(LESSONS[st.no - 2].id) >= 2 : st.id !== 'x2' || !!progress.x1);
// a lesson's mistakes as the exam would count them: how many points, and ★ from that
const examPts = s => s.log.reduce((a, l) => { const d = PEN[l.key]; return a + (d ? (s.st.where === 'course' && d.pc != null ? d.pc : d.p) : l.p || 0); }, 0);
const starsFor = s => s.result !== 'done' ? 0 : s.log.some(l => l.big) ? 1 : examPts(s) === 0 ? 3 : examPts(s) <= 10 ? 2 : 1;
const starText = n => '★'.repeat(n) + '☆'.repeat(3 - n);

// ---- course lane targets: the lane nearest a course point, heading one way
const H = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] }, tcache = new Map();
const tgt = (u, v, d) => {
  const k = `${u},${v},${d}`; if (tcache.has(k)) return tcache.get(k);
  const [x, z] = F.W(u, v); let best = null, bd = 1e9;
  for (const ln of net.lanes) { if (!ln.e.course) continue; for (let s = 0; s < ln.len; s += 1.5) { const p = G.polyAt(ln.pts, ln.cum, s); if (p.dx * H[d][0] + p.dz * H[d][1] < 0.7) continue; const dd = hyp(p.x - x, p.z - z); if (dd < bd) { bd = dd; best = ln; } } }
  tcache.set(k, best); return best;
};
const LV = F.LV, LU = F.LU;
const drive = (to, say) => ({ t: 'drive', to, say });
const PLANS = {
  basics: () => [{ t: 'start' }, { t: 'mark', u: -38, say: 'ブレーキを少しずつゆるめて、ゆっくり進みます。白い線の手前でぴたりと止まりましょう' }, { t: 'mark', u: 14, fast: true, say: '次は20km/hくらいまで加速してから、次の白い線の手前で止まります' }, { t: 'curbstop' }],
  turns: () => [{ t: 'start' }, drive(tgt(0, 45, 'N'), '中央通りへ左折します。交差点の30m手前で左の合図を出し、左に寄せます'), drive(tgt(20, 35, 'E'), '次の交差点を右折します。30m手前で右の合図を出し、中央に寄せます'), drive(tgt(LU, 20, 'N')), drive(tgt(60, 0, 'W')), drive(tgt(0, 20, 'S')), drive(tgt(-30, LV, 'W')), { t: 'curbstop' }],
  loop: () => [{ t: 'start' }, drive(tgt(LU, 30, 'N'), L('외주를 왼쪽으로 돌아요. 모퉁이 전에 왼쪽 깜빡이', '外周を左回りに走ります。角の手前で左の合図')), { t: 'accel' }, drive(tgt(20, -LV, 'W')), drive(tgt(-LU, 20, 'S')), drive(tgt(-80, LV, 'E')), { t: 'stopbox' }],
  cross: () => [{ t: 'start' }, drive(tgt(LU, 30, 'N')), drive(tgt(20, -LV, 'W')), drive(tgt(0, -45, 'S'), L('다음 교차로를 좌회전하세요. 이 길에는 철도 건널목이 있어요', '次の交差点を左折してください。この道には踏切があります')), drive(tgt(0, 20, 'S')), drive(tgt(0, 50, 'S')), { t: 'curbstop' }],
  s: () => [{ t: 'start' }, drive(tgt(LU, 30, 'N')), drive(tgt(40, 0, 'W'), L('다음을 좌회전해서 동서 길로 들어가요', '次を左折して東西通りへ入ります')), drive(tgt(-75, -14, 'N'), L('S자 코스입니다. 천천히, 바깥 연석을 보며', 'S字です。ゆっくり、外側の縁石を見ながら')), drive(tgt(-40, -LV, 'W')), drive(tgt(-LU, 20, 'S')), { t: 'curbstop' }],
  crank: () => [{ t: 'start' }, drive(tgt(LU, 30, 'N')), drive(tgt(70, 0, 'W'), L('다음을 좌회전해서 동서 길로', '次を左折して東西通りへ')), drive(tgt(52, -40, 'N'), L('크랭크 코스입니다. 아주 천천히, 앞 끝을 모서리 끝까지 보낸 뒤 꺾어요', 'クランクです。ごくゆっくり、車の前を角の先まで出してから切ります')), drive(tgt(20, -LV, 'W')), drive(tgt(-LU, 20, 'S')), { t: 'curbstop' }],
  // the bay lessons start on 車庫通り just before the bay: the reversing comes within half a minute
  garage: () => [{ t: 'start', at: [-78, 33.4] }, { t: 'garage', say: L('왼쪽 차고를 지나서 멈추세요', '左の車庫を通り過ぎて止まりましょう') }, drive(tgt(20, 35, 'E')), { t: 'curbstop' }],
  park: () => [{ t: 'start', at: [12, 33.4] }, { t: 'park', say: L('왼쪽 주차 칸을 지나서 멈추세요', '左の駐車枠を通り過ぎて止まりましょう') }, drive(tgt(80, 35, 'E')), { t: 'curbstop' }],
  // 修了検定, about 1.4 km (the test asks for 1200 m or more): from the 発着点 once round the outside (40 km/h on the
  // north straight), on past the 発着点 and left onto 東西通り, right into the クランク (止まれ at its end), left, left
  // onto 中央通り over the level crossing, right at the signal, right into the S字 (止まれ at its end), left, round the
  // west side and back to the 発着点. The turns themselves are announced on the way (modeUpdate)
  exam: () => [{ t: 'start' }, drive(tgt(LU, 30, 'N'), '外周を左回りに1周します'), drive(tgt(30, -LV, 'W')), { t: 'accel', at: [-40, -LV], d: 'W' }, drive(tgt(-LU, 20, 'S')), drive(tgt(-30, LV, 'E'), 'このまま外周を進みます'), drive(tgt(LU, 20, 'N')), drive(tgt(70, 0, 'W')), drive(tgt(52, -40, 'N')), drive(tgt(20, -LV, 'W')), drive(tgt(0, -45, 'S')), drive(tgt(-30, 0, 'W')), drive(tgt(-75, -14, 'N')), drive(tgt(-70, -LV, 'W')), drive(tgt(-LU, 20, 'S')), drive(tgt(-80, LV, 'E')), { t: 'stopbox' }]
};
// road exam: three public-road waypoints round the test centre, then pull over
function roadPlan() {
  const st = P.spawnLane;
  // waypoints stay well inside the map (a divided road near the edge has no way back) and each one must be
  // reachable from the one before; candidates are tried from the best-placed down
  const inside = p => Math.abs(p.x) < G.HX - 160 && Math.abs(p.z) < G.HZ - 160;
  const pick = (cond, near, far, fromLn) => {
    const from = G.polyAt(fromLn.pts, fromLn.cum, fromLn.len / 2), cands = [];
    for (const ln of net.lanes) { const e = ln.e; if (e.course || ln.k !== ln.n - 1 || ln.len < 50 || !cond(e)) continue; const p = G.polyAt(ln.pts, ln.cum, ln.len / 2), d = hyp(p.x - from.x, p.z - from.z); if (d < near || d > far || !inside(p)) continue; cands.push([Math.abs(d - (near + far) / 2), ln]); }
    cands.sort((x, y) => x[0] - y[0]);
    for (const [, ln] of cands.slice(0, 12)) if (net.route(fromLn, ln)) return ln;
    return null;
  };
  const a = pick(e => e.rank >= 5, 200, 520, st) || pick(e => e.rank >= 3, 200, 500, st) || pick(e => e.rank >= 2, 120, 700, st);
  const b = pick(e => e.rank <= 3 && e.rank >= 2, 250, 520, a) || pick(e => e.rank >= 2, 150, 700, a);
  const c = pick(e => e.rank >= 2 && e.rank <= 4, 150, 420, b) || pick(e => e.rank >= 2, 100, 700, b);
  return [{ t: 'start' }, drive(a, L('출발하면 안내를 따라 큰길로 나가요', '出発したら案内に従って大通りへ出ます')), drive(b, L('다음 지점까지 안내를 따라가요', '次の地点まで案内に従って走ります')), drive(c, L('이제 돌아갑니다', 'では戻りましょう')), { t: 'curbstop' }];
}

// ---- session
let S = null;
// in an exam the words on screen are the examiner's
const say = (text, urgent) => { G.say(text, urgent); if (S) S.say = (S.exam ? '試験官：' : '') + text; };
G.modeSay = say;
// where a mistake happened, for the score sheet: the course's parts by name, else the street's name
const placeOf = (x, z) => {
  const near = (p, r) => hyp(p[0] - x, p[1] - z) < r, loc = net.locate(x, z);
  if (G.inCourse(x, z)) {
    if (near(F.lx, 12)) return '踏切';
    if (hyp(F.start.x + 1.5 - x, F.start.z - z) < 9) return '発着点';
    if (loc.kind === 'junc') return near(F.sig, 16) ? '信号の交差点' : '交差点';
    return (loc.e && (loc.e.name || '')) || 'コース';
  }
  return loc.kind === 'junc' ? '交差点' : (loc.e && loc.e.name) || '';
};
G.mode = { get s() { return S; } };
G.stageById = id => STAGES.find(s => s.id === id);
G.startStage = (id, opts = {}) => {
  const st = G.stageById(id);
  G.LOT.leave();   // a parking result still to come belongs to the stage being left
  if (G.proc) G.proc.stop();   // (getting in or out of a stage left halfway)
  P.engineOff = false; P.exBrake = false;
  S = { st, kind: st.kind, exam: !!st.exam, practice: !st.exam, score: 100, log: [], trail: [], t: 0, i: 0, steps: [], over: false, say: '', announced: new Set(), depart: true, kiri: 0, task: null, lookLx: { l: 0, r: 0 } };
  // lessons coach by voice on the first tries, until the lesson has gone well (★3) or been driven three times
  S.lesson = st.kind === 'lesson'; S.coach = S.lesson && !opts.demo && starsOf(st.id) < 3 && (progress.tries[st.id] || 0) < 3; S.coached = new Set();
  S.rec = []; S.recT = 0; clearMarks();
  const time = opts.time || st.time || 'day', weather = opts.weather || st.weather || 'clear';
  G.env.set(time, weather);
  S.free = st.kind === 'free';
  G.hazard.enabled = st.where === 'road' && !st.scene;
  G.hazard.active = null; G.hazard.next = 40 + Math.random() * 40;
  if (st.where === 'lot') {
    S.depart = false; G.LOT.enter(opts.side);
    G.onStageStart && G.onStageStart(S);
    say(L('마트 후진 주차 연습이에요. 오른쪽 초록색 빈 칸에 후진으로 넣어 봐요. 브레이크를 밟은 채 R로 바꾸세요', 'スーパーでバック駐車の練習です。右側の緑の空き枠に、バックで入れてみましょう。ブレーキを踏んだままRに入れます'), true);
    return S;
  }
  if (st.where === 'course') G.spawnCourse(); else G.spawn();
  S.steps = st.scene ? (G.SCENES[st.scene].setup(S) || [{ t: 'start' }, { t: 'curbstop' }]) : st.plan === 'road' ? roadPlan() : st.plan ? PLANS[st.plan]() : [];
  // an exam goes from getting in to getting out (exam.js), with the car's engine off to begin with
  if (st.proc) S.steps = [{ t: 'board' }, ...S.steps, { t: 'alight' }];
  for (const m of S.steps) if (m.t === 'mark') m.line = markLine(m.u);
  const first = S.steps[0];
  if (first && first.at) { const [x, z] = F.W(first.at[0], first.at[1]); G.spawnAt(x, z, G.face(1, 0)); }
  G.onStageStart && G.onStageStart(S);
  const sceneSay = st.scene && (S.steps.find(x => x.say) || {}).say;
  if (sceneSay) say(sceneSay);
  else if (S.free) say(time === 'night' ? L('밤길이에요. 전조등이 켜져 있어요. 안내를 따라 목적지로 가세요.', '夜道です。ライトはついています。案内に従って目的地へ向かいましょう。') : weather === 'rain' ? L('비가 와요. 제동 거리가 길어져요. 차간 거리를 넉넉히.', '雨です。止まるまでの距離が長くなります。車間距離を十分に。') : L('도로 연습이에요. 안내를 따라 목적지로 가세요.', '路上の練習です。案内に従って目的地へ向かいましょう。'), true);
  else if (!st.proc) say(S.exam ? L(`${st.name}을 시작합니다. 출발 순서대로 출발하세요.`, `${st.name}を始めます。発進の手順どおりに出発してください。`) : L(`${st.name} 연습입니다. 출발 순서대로 출발하세요.`, `${st.name}の練習です。発進の手順どおりに出発しましょう。`), true);
  return S;
};
// every mistake goes through here, logged with place and time; exams deduct points and stop on serious ones,
// practice only remembers it for the feedback at the end
G.pen = (key, extra = {}) => {
  const d = PEN[key] || { t: key, p: extra.p || 5 };
  if (!S || (S.exam && S.over)) return 0;   // (once a test is stopped, nothing more is judged)
  const pts = S.exam ? (extra.p ?? (S.st.where === 'course' && d.pc != null ? d.pc : d.p)) : 0;
  S.score = Math.max(0, S.score - pts);
  S.log.push({ key, t: d.t, tip: d.tip || '', p: pts, big: !!d.fatal, time: S.t, x: P.x, z: P.z, where: extra.where ?? placeOf(P.x, P.z) });
  if (S.exam && d.fatal && !S.over) { const s0 = S; setTimeout(() => { if (S === s0) G.finishStage('fail', d.t); }, 900); S.over = true; say(L(`검정 중지. ${d.t}`, `検定中止。${d.t}`), true); }
  // 減点超過: once the points lost rule out a pass (under 70), the test stops there
  else if (S.exam && pts && S.score < 70 && !S.over) G.pen('over70', { where: '' });
  return pts;
};
G.finishStage = (result, why) => {
  if (!S) return; S.over = true; S.result = result; S.why = why || ''; G.LOT.leave();
  if (G.proc && G.proc.on) G.proc.stop();
  if (G.demo && G.demo.on) { G.demo.done(S, result); return; }   // お手本 ends: back to the lesson card
  if (S.lesson) {
    const id = S.st.id; S.stars = starsFor(S); S.examPts = examPts(S);
    if (result === 'done') progress.tries[id] = (progress.tries[id] || 0) + 1;
    if (S.stars > (progress.stars[id] || 0)) progress.stars[id] = S.stars;
    if (result === 'done') { const keys = [...new Set(S.log.filter(l => PEN[l.key] && PEN[l.key].p).map(l => l.key))]; if (keys.length) progress.weak[id] = { t: Date.now(), keys }; else delete progress.weak[id]; }
    saveProgress();
  }
  const passed = S.exam ? result === 'done' && S.score >= 70 : result === 'done';
  if (passed) { progress[S.st.id] = S.exam ? Math.max(+progress[S.st.id] || 0, S.score) : 1; saveProgress(); }
  // an exam's record (the last twenty, a run given up from the menu not among them): for the score sheet and the
  // card before the next try
  if (S.exam && result !== 'quit') {
    const h = progress.exams[S.st.id] = progress.exams[S.st.id] || [];
    h.push({ t: Date.now(), score: S.score, pass: passed, stop: result === 'fail', keys: S.log.filter(l => l.p || l.big).map(l => l.key) });
    if (h.length > 20) h.splice(0, h.length - 20);
    saveProgress();
  }
  G.showReport && G.showReport(S, passed);
};

// ---- per-frame examiner logic
const curLane = () => { const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), la = net.laneAt(P.x, P.z, fx, fz); return la && la.lane && P.loc && P.loc.kind === 'road' ? la : null; };
const inBox = (box, tol) => { const [x0, z0, x1, z1] = box; return G.footprint().every(([x, z]) => x > x0 - tol && x < x1 + tol && z > z0 - tol && z < z1 + tol); };
G.modeRoute = () => S && S.route;
G.inLotStage = () => !!S && (S.st.where === 'lot' || !!S.inLot);
G.modeUpdate = dt => {
  if (!S || S.over) return;
  S.t += dt;
  if (S.st.where === 'lot' || S.inLot) { G.LOT.update(dt); return; }
  if (!S.trail.length || hyp(P.x - S.trail[S.trail.length - 1][0], P.z - S.trail[S.trail.length - 1][1]) > 3) S.trail.push([P.x, P.z]);
  // the replay's recording: ten poses a second
  S.recT += dt; if (S.recT >= 0.1) { S.recT = 0; S.rec.push([+S.t.toFixed(2), +P.x.toFixed(2), +P.z.toFixed(2), +P.yaw.toFixed(3), +P.v.toFixed(2), P.blink, +P.steer.toFixed(2)]); }
  // departure check: right look and right indicator before pulling away from the kerb
  if (S.depart && Math.abs(P.v) < 0.05) S.waitAtKerb = true;
  if (S.depart && S.waitAtKerb && P.v > 0.9 && P.gear === 'D') {
    S.depart = false; S.waitAtKerb = false;
    if (G.time - G.looks.right > 8) G.pen('startcheck'); else G.good('startok', L('발진 확인 OK', '発進時の確認OK'));
    if (S.needStartSig !== false && P.blink !== -1 && !S.startSigSeen) G.pen('startsig');
  }
  if (S.depart && P.blink === -1) S.startSigSeen = true;
  if (S.st.proc && G.proc) G.proc.drive(S);   // (anything left undone before driving off)
  if (S.st.scene && S.sc) G.SCENES[S.st.scene].update(S, dt);
  const step = S.steps[S.i];
  if (!step) return;
  // getting in and getting out (exam.js): the car stands until the routine is done
  if (step.t === 'board' || step.t === 'alight') { if (G.proc) G.proc.update(S, step, dt); return; }
  const la = curLane();
  if (S.coach) coach(la);
  if (step.t === 'start') { S.i++; S.needStartSig = true; const nx = S.steps[S.i]; if (nx && nx.say && nx.t !== 'drive') say(nx.say); else if (nx && nx.say) setTimeout(() => S && S.steps[S.i] === nx && say(nx.say), 4000); return; }
  if (step.t === 'mark') {
    // stop with the front of the car just before a white line: within 1.5 m of it and not over it
    if (!S.task) S.task = { max: 0, t: 0, over: false };
    const k = S.task, g = G.stopGap(step.line);
    k.max = Math.max(k.max, P.v * 3.6);
    if (g > 0.3 && !k.over) { k.over = true; G.pen('markover'); }
    if (Math.abs(P.v) < 0.05 && (g > -1.5 || k.over)) {
      k.t += dt;
      if (k.t > 0.6) {
        if (!k.over) G.good('markok' + S.i, `ぴたり！ 線の${Math.max(0, Math.round(-g * 100))}cm手前で止まれました`);
        if (step.fast && k.max < 15) say('次はもう少し加速してから止まってみましょう');
        S.task = null; S.i++; const nx = S.steps[S.i]; if (nx && nx.say) say(nx.say); else if (nx && nx.t === 'curbstop') say('左の合図を出し、左に寄せて止まりましょう');
      }
    } else k.t = 0;
    if (Math.abs(P.v) < 0.05 && g <= -1.5 && g > -15 && k.max > 3 && !S.coached.has('short' + S.i)) { S.coached.add('short' + S.i); say('もう少し前へ。白い線の手前まで進んで止まります'); }
    return;
  }
  if (step.t === 'drive') {
    if (la && (la.lane === step.to || (la.lane.e === step.to.e && la.lane.dir === step.to.dir)) && la.s > 4) { S.i++; S.announced.clear(); if (S.steps[S.i] && S.steps[S.i].say) say(S.steps[S.i].say); return; }
    if (la && (!S.route || !S.route.includes(la.lane) || S.routeTo !== step.to)) {
      const r = net.route(la.lane, step.to);
      if (r) { if (S.route && S.routeTo === step.to && !S.route.includes(la.lane) && !S.free) { if (!S.exam) G.pen('offroute'); say(S.exam ? L('지시한 길에서 벗어났어요. 감점은 없어요. 새 길로 안내할게요.', '指示した道から外れました。減点はありません。新しい道を案内します。') : L('지시한 길에서 벗어났어요. 새 길로 안내할게요.', '指示した道から外れました。新しい道を案内します。')); } S.route = r; S.routeTo = step.to; }
    }
    // announce the next turn about 40 m ahead
    if (la && S.route) {
      const i = S.route.indexOf(la.lane); let d = la.lane.len - la.s;
      for (let k = i; k >= 0 && k < S.route.length - 1 && d < 60; k++) {
        const c = net.connBetween(S.route[k], S.route[k + 1]); if (!c) break;
        if (c.turn !== 'S' && !S.announced.has(c.id) && d < 45) {
          S.announced.add(c.id);
          const nx = S.route[k + 1].e, what = nx.kind === 's' ? L('S자로 들어가요', 'S字に入ります') : nx.kind === 'crank' ? L('크랭크로 들어가요', 'クランクに入ります') : (S.route[k + 1].marks || []).some(m => m.line) ? 'その先に踏切があります' : '';
          const turn = c.turn === 'L' ? L('좌회전', '左折') : L('우회전', '右折');
          say(L(`다음${c.J.sig ? ' 신호' : ''} 교차로를 ${turn}하세요${what ? '. ' + what : ''}`, `次の${c.J.sig ? '信号の' : ''}交差点を${turn}してください${what ? '。' + what : ''}`));
        }
        d += c.len + S.route[k + 1].len;
      }
    }
    return;
  }
  if (step.t === 'scene') {
    if (S.sc && S.sc.done) { S.i++; say(L('이대로 가다가 왼쪽에 붙여 세워요', 'このまま進んで、左に寄せて止まりましょう')); }
    return;
  }
  if (step.t === 'market') {
    // at the end of the street out to the supermarket: into its car park
    if (la && la.lane === S.sc.ln && la.s > S.sc.ln.len - 25) {
      S.i++; say(L('마트에 도착했어요. 주차장으로 들어가요', 'スーパーに着きました。駐車場に入ります'), true);
      G.fade(() => { S.inLot = true; S.depart = false; G.LOT.enter('R'); say(L('초록색 빈 칸에 후진으로 넣고 P에 넣어요', '緑の空き枠にバックで入れて、Pに入れましょう')); });
    }
    return;
  }
  if (step.t === 'accel') {
    // a straight given a speed (指示速度): reach about 40 km/h before a point on it (the east straight unless the step
    // names another: at [u, v], passed heading d)
    if (!S.task) { S.task = { max: 0 }; say(L('이 직선에서 40킬로까지 가속하세요', 'この直線で40キロまで加速してください')); }
    S.task.max = Math.max(S.task.max, P.v * 3.6);
    const [x, z] = F.W(...(step.at || [LU, -30])), d = step.d || 'N';
    if (d === 'N' ? P.z < z : d === 'S' ? P.z > z : d === 'E' ? P.x > x : P.x < x) { if (S.task.max < 34) G.pen('accel'); else G.good('accelok', L('가속 OK', '加速OK')); S.task = null; S.i++; }
    return;
  }
  if (step.t === 'garage' || step.t === 'park') {
    const garage = step.t === 'garage', box = garage ? F.garage.pad.box : F.park.pad.box;
    if (!S.task) { S.task = { phase: 0, rev: 0, lastGear: P.gear }; if (step.say) say(step.say); }
    const k = S.task;
    if (k.phase === 0) {
      // drive past the bay, then stop
      const passX = garage ? box[2] + 4.5 : box[2] + 2.5;
      if (P.x > passX) { k.phase = 1; say(garage ? L('멈추세요. 후진해서 왼쪽 차고에 넣으세요', '止まってください。バックで左の車庫に入れます') : L('멈추세요. 후진해서 왼쪽 칸에 종렬 주차하세요', '止まってください。バックで左の枠に縦列駐車します')); }
    } else if (k.phase === 1) {
      // 切り返し: deducted in the exam; in practice stopping to straighten up again is the right call
      if (P.gear !== k.lastGear) {
        if (P.gear === 'R') { k.rev++; S.kiri = k.rev - 1; if (k.rev > 1) { if (S.exam) { G.pen('kiri'); if (k.rev > 4) G.pen('kiriover'); } else G.good('kiriok', L('멈춰서 다시 맞췄어요. 좋은 판단이에요', '止まって切り返しました。良い判断です')); } }
        k.lastGear = P.gear;
      }
      const yawOk = garage ? true : Math.abs(Math.cos(P.yaw - Math.PI / 2)) > 0.96;
      if (Math.abs(P.v) < 0.05 && inBox(box, garage ? 0.12 : 0.2) && yawOk) {
        k.phase = 2; G.good('bayok', garage ? L('차고 넣기 OK', '車庫入れOK') : L('종렬 주차 OK', '縦列駐車OK'));
        say(garage ? L('좋아요. 앞으로 나와서 왼쪽으로 가세요. 오른쪽 확인', 'いいですね。前に出て左へ。右の確認も') : L('좋아요. 오른쪽 깜빡이를 켜고, 뒤를 확인한 뒤 나가세요', 'いいですね。右の合図を出し、後方を確かめてから出ます'));
        S.depart = true; S.startSigSeen = false; S.needStartSig = !garage;
      }
    } else if (k.phase === 2 && !inBox(box, 1.2)) { S.task = null; S.i++; }
    return;
  }
  if (step.t === 'curbstop' || step.t === 'stopbox') {
    if (!S.task) { S.task = { sig: false }; say(step.t === 'stopbox' ? L('발착점에 맞춰 정차하세요', '発着点に合わせて停車してください') : L('다음 지점에서 왼쪽에 붙여 정차하세요', '次の地点で左に寄せて停車してください')); }
    if (P.blink === 1) S.task.sig = true;
    let ok = false;
    if (step.t === 'stopbox') { const s = F.start; ok = Math.abs(P.x - (s.x + 1.5)) < 3.5 && Math.abs(P.z - s.z) < 1.3 && -Math.sin(P.yaw) > 0.9; }
    else if (la) { const e = la.lane.e, u = la.loc.u * (la.lane.dir > 0 ? 1 : -1), left = e.W / 2 - u - P.W / 2; ok = left < 1.1; }
    if (ok && Math.abs(P.v) < 0.03 && (P.gear === 'P' || P.pbrake)) {
      if (!S.task.sig) G.pen('stopsig');
      S.i++; S.task = null;
      // (an exam ends once out of the car: the alighting step comes next)
      if (!(S.steps[S.i] && S.steps[S.i].t === 'alight')) {
        say(S.exam ? L('검정 종료입니다. 수고하셨습니다.', '検定を終わります。お疲れさまでした。') : L('연습 끝. 잘했어요.', '練習終了です。よくできました。'), true);
        const s0 = S; setTimeout(() => { if (S === s0) G.finishStage('done'); }, 1200);
      }
    }
  }
};

// ---- coaching on a lesson's first tries: the voice says what to do just before it is needed, once each
let cid = 0;
const idOf = o => o.__cid || (o.__cid = ++cid);
const coachOnce = (key, text) => { if (S.coached.has(key)) return; S.coached.add(key); say(text); };
function coach(la) {
  if (!la) return;
  const ln = la.lane;
  if (S.route) {
    // the next turn on the route within 60 m
    const i = S.route.indexOf(ln); let d = ln.len - la.s;
    for (let k = i; k >= 0 && k < S.route.length - 1 && d < 60; k++) {
      const c = net.connBetween(S.route[k], S.route[k + 1]); if (!c) break;
      if (c.turn === 'L' || c.turn === 'R') {
        const want = c.turn === 'L' ? 1 : -1, side = c.turn === 'L' ? '左' : '右';
        if (d < 27 && d > 9 && P.blink !== want) coachOnce('sig' + c.id, `今、${side}の合図を出しましょう`);
        if (d < 13 && d > 2 && G.time - (want > 0 ? G.looks.left : G.looks.right) > 5) coachOnce('look' + c.id, want > 0 ? '左後方を目で確認しましょう（巻き込み確認）' : '右側を目で確認しましょう');
        break;
      }
      d += c.len + S.route[k + 1].len;
    }
  }
  if (ln.stopLine && ln.ctrl === 'stop') {
    const g = G.stopGap(ln.stopLine);
    if (g > -30 && g < -4) coachOnce('stop' + idOf(ln), '「止まれ」です。停止線の直前で、タイヤが止まるまでブレーキ');
    if (g > -2.5 && Math.abs(P.v) < 0.05) coachOnce('stopok' + idOf(ln), '止まれました。左右を目で確認してから進みます');
  }
  if (ln.stopLine && ln.ctrl === 'sig' && ln.end) {
    const g = G.stopGap(ln.stopLine), st = net.sigState(ln.to, ln.end.phase, G.time);
    if (st !== 'G' && g > -35 && g < -6) coachOnce('red' + idOf(ln) + '_' + Math.floor(G.time / 40), '信号が変わります。停止線の手前で止まりましょう');
  }
  for (const m of ln.marks || []) if (m.line) {
    const g = G.stopGap(m.line);
    if (g > -30 && g < -4) coachOnce('lx' + idOf(m.line), '踏切です。停止線の直前で止まります');
    if (g > -2.5 && g < 0.5 && Math.abs(P.v) < 0.05) coachOnce('lxok' + idOf(m.line), '止まったまま左右を目で確認し、止まらずに渡ります');
  }
}

// ---- the first lesson's stop marks: a white line across the eastbound lane of the south straight, cones beside it
const marks = new THREE.Group(); G.scene.add(marks);
const markMat = new THREE.MeshBasicMaterial({ color: 0xf4f4ee, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3 }), coneMat = G.std(0xff6a1a, { roughness: 0.5 });
function markLine(u) {
  const [x, z0] = F.W(u, LV), z = z0 - 1.75;
  const line = new THREE.Mesh(G.flat(0.35, 3.3), markMat); line.position.set(x + 0.18, 0.025, z); line.renderOrder = 3; marks.add(line);
  for (const dz of [-1.95, 1.95]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.48, 12), coneMat); c.position.set(x + 0.18, 0.24, z + dz); c.castShadow = true; marks.add(c); }
  return { x, z, nx: 1, nz: 0, hw: 1.75 };
}
function clearMarks() { for (const o of [...marks.children]) { marks.remove(o); if (o.geometry) o.geometry.dispose(); } }

// an exam's record: tries, passes, the best score, the recent average (runs driven to the end) and the mistakes that
// keep coming back
const examStats = id => {
  const h = progress.exams[id] || []; if (!h.length) return null;
  const passN = h.filter(r => r.pass).length, best = Math.max(...h.map(r => r.stop ? 0 : r.score)), ends = h.filter(r => !r.stop).slice(-5);
  const avg = ends.length ? Math.round(ends.reduce((a, r) => a + r.score, 0) / ends.length) : null;
  const cnt = {}; for (const r of h.slice(-10)) for (const k of new Set(r.keys)) if (PEN[k] && k !== 'over70') cnt[k] = (cnt[k] || 0) + 1;
  const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${PEN[k].t}（${n}回）`);
  return { line: `${h.length}回中 合格${passN}回${best ? `・最高${best}点` : ''}${avg !== null ? `・最近の平均${avg}点` : ''}`, top };
};
G.examStats = examStats;

// ---- the lesson card: before practice (and after the お手本) the goal, why it matters and what is watched. Exams
// get the same card: what the test covers, how it goes, what stops it at once, and the record so far
G.lessonIntro = (s, after) => {
  const st = s.st, exam = !!st.exam, best = starsOf(st.id), tries = exam ? (progress.exams[st.id] || []).length : progress.tries[st.id] || 0;
  $('lstep').textContent = exam ? (st.id === 'x1' ? '第一段階のしめくくり' : '第二段階のしめくくり') : st.no ? `第一段階 レッスン ${st.no} / ${LESSONS.length}` : '第二段階';
  $('ltitle').textContent = st.name; $('lgoal').textContent = st.goal || st.desc; $('lwhy').textContent = st.why || '';
  $('ldt1').textContent = exam ? '内容' : '目標'; $('ldt2').textContent = exam ? '流れ' : 'なぜ';
  $('lhead').textContent = exam ? 'その場で検定中止になること（ほかは減点、70点以上で合格）' : '検定で見られるところ（減点）';
  const pts = $('lpoints'); pts.innerHTML = '';
  for (const k of st.looks || []) { const d = PEN[k]; if (!d) continue; const c = document.createElement('span'), pp = d.pc != null ? d.pc : d.p; c.textContent = d.t + (exam ? '' : d.fatal ? '（検定中止）' : pp ? `（−${pp}）` : ''); pts.appendChild(c); }
  const rec = exam && examStats(st.id);
  $('lstars').textContent = exam ? (rec ? `記録：${rec.line}` : '') : best ? `これまでの最高 ${starText(best)}` : st.no && st.no < LESSONS.length ? '★2以上で次のレッスンが開きます' : '';
  $('lnote').textContent = after === 'demo' ? 'お手本はここまで。次はあなたの番です' : after === 'demofail' ? 'お手本を途中で終えました'
    : G.demo.tooBig(st) ? (exam ? 'この車は大きく、コースのクランクはほとんど通れません。N-BOXなど小さい車で受けるのがおすすめです（お手本もなし）' : 'この車は大きく、このクランクはほとんど通れません（お手本もなし）。N-BOXなど小さい車で練習しましょう')
    : exam ? (rec && rec.top.length ? `よくあるミス：${rec.top.join('、')}` : G.settings.hints ? '初心者ヘルプがオンなので、乗車と降車では次の操作が光ります（設定でオフにできます）' : '')
    : tries ? '' : 'はじめてなら、まずお手本を見てみましょう';
  const box = $('lesson'), start = demo => { box.hidden = true; G.ui.begin(st.id, Object.assign({}, s.opts, { noIntro: true, demo })); };
  $('lgo').onclick = () => start(false); $('ldemo').onclick = () => start(true);
  $('lgo').textContent = exam ? '検定をはじめる' : '練習をはじめる';
  // the お手本 comes first until it has been watched or the lesson driven; then practice does (only 第一段階 and
  // its exam have お手本)
  const demoFirst = !after && !tries, can = G.demo.can(st);
  $('ldemo').hidden = !can; $('ldemo').textContent = after === 'demo' ? 'もう一度お手本を見る' : 'お手本を見る';
  $('ldemo').className = can && demoFirst ? 'go' : 'go alt'; $('lgo').className = can && demoFirst ? 'go alt' : 'go';
  $('lmenu').onclick = () => { box.hidden = true; G.ui.menu(); };
  box.hidden = false;
};

// ---- stage list in the menu
G.renderStages = (root, onPick) => {
  root.innerHTML = '';
  let grp = null;
  for (const st of STAGES) {
    if (st.grp && st.grp !== grp) { grp = st.grp; const h = document.createElement('h3'); h.className = 'grp'; h.textContent = st.grp; root.appendChild(h); }
    const b = document.createElement('button'); b.className = 'stage' + (st.exam ? ' exam' : '') + (st.rec ? ' rec' : ''); b.dataset.id = st.id;
    const open = unlocked(st), best = progress[st.id], stars = st.kind === 'lesson' ? starsOf(st.id) : 0, weak = progress.weak[st.id];
    b.disabled = !open;
    const n = document.createElement('b'); n.textContent = (st.no ? `${st.no}. ` : '') + st.name;
    const d = document.createElement('span'); d.textContent = open ? st.desc : st.no ? '前のレッスンを★2以上で終えると開きます' : '修了検定に合格すると開きます';
    const m = document.createElement('em');
    // a lesson with mistakes left from a run at least half a day ago comes back as 復習
    const review = open && weak && Date.now() - weak.t > 12 * 3600e3;
    m.textContent = st.exam ? (best ? `最高 ${best}点` : '検定') : review ? '復習' : stars ? starText(stars) : best ? '済み ✓' : st.rec ? 'おすすめ' : st.tag ? st.tag : st.kind === 'free' ? '路上' : st.kind === 'scene' ? '場面' : '練習';
    if (best || stars || st.rec || st.tag || review) m.className = review || ((st.rec || st.tag) && !best && !stars) ? 'rec' : 'done';
    b.append(n, d, m);
    b.addEventListener('click', () => onPick(st));
    root.appendChild(b);
  }
};

// ---- report card: exams get the score; practice gets the one thing to look at next time
const groupLog = log => { const groups = new Map(); for (const l of log) { const g = groups.get(l.key) || { ...l, n: 0, sum: 0 }; g.n++; g.sum += l.p; groups.set(l.key, g); } return [...groups.values()]; };
G.showReport = (s, passed) => {
  const box = $('report'), list = $('rlist'), exam = s.exam, quit = s.result === 'quit';
  // a lesson's next is the next lesson (when it has opened); otherwise the next stage that is open
  const idx = STAGES.indexOf(s.st), next = s.st.no && s.st.no < LESSONS.length ? LESSONS[s.st.no] : STAGES.slice(idx + 1).find(st => unlocked(st));
  list.innerHTML = '';
  // (act: a button on the line that replays that moment)
  const item = (head, body, extra, cls, act) => { const li = document.createElement('li'); if (cls) li.className = cls; const b = document.createElement('b'); b.textContent = head; li.appendChild(b); if (extra) { const p = document.createElement('span'); p.className = 'pts'; p.textContent = extra; li.appendChild(p); } const sm = document.createElement('small'); sm.textContent = body; li.appendChild(sm); if (act) { const a = document.createElement('button'); a.className = 'see'; a.textContent = '▶ この場面'; a.onclick = act; li.appendChild(a); } list.appendChild(li); };
  const num = n => n < 20 ? String.fromCharCode(0x2460 + n) : `(${n + 1})`;
  const canReplay = !!(G.replay && s.st.where !== 'lot' && s.rec && s.rec.length > 20);
  const replayAt = (l, n) => () => { box.hidden = true; G.replay.play(s, () => { box.hidden = false; }, { at: l.time, n }); };
  const mins = Math.floor(s.t / 60), secs = Math.round(s.t % 60), time = L(`${mins}분 ${secs}초`, `${mins}分${secs}秒`);
  const groups = groupLog(s.log);
  if (s.st.where === 'lot') {
    // leaving the car park: how the tries went
    const st = G.LOT.stats;
    $('rtitle').textContent = L('연습 종료', '練習おわり'); $('rtitle').className = 'neutral';
    $('rscore').textContent = `${st.parked}/${st.tries}`; $('runit').textContent = L('주차 성공 / 시도', '駐車できた回数 / 挑戦');
    $('rsub').textContent = `${s.st.name} · ${time}`;
    item(L('다음에 볼 것', '次に見ること'), st.tries ? L('결과마다 알려 준 "다음에 해 볼 것"을 한 가지씩 바꿔 가며 해 봐요. 같은 자리에서 반복하면 꺾는 시점이 몸에 익어요', '毎回の「次に試すこと」を一つずつ変えてみましょう。同じ場所で繰り返すと、切るタイミングが身につきます') : L('먼저 한 번 끝까지 넣어 봐요. 결과에서 가장 가까웠던 쪽을 알려 줘요', 'まずは一度、最後まで入れてみましょう。結果でいちばん近かった側がわかります'), '', 'focus');
  } else if (exam) {
    $('rtitle').textContent = s.result === 'fail' ? '検定中止' : quit ? '検定中止（途中で終了）' : passed ? '合格' : '不合格';
    $('rtitle').className = passed ? 'good' : 'bad';
    $('rscore').textContent = s.score; $('runit').textContent = '点（合格ライン70点）';
    $('rsub').textContent = `${s.st.name}・${time}${s.why && !quit ? '・中止の理由：' + s.why : ''}`;
    // the score sheet (採点表): each mistake in the order it came, where it was and what it cost, with the moment to
    // watch again; then the record so far
    const marks = s.log.slice().sort((a, b) => a.time - b.time);
    if (!marks.length) item(quit ? '最後まで走ると合否が出ます' : '減点なし', quit ? 'ここまでは減点なしでした。次は最後まで走りましょう' : 'この調子で次の検定にも挑戦しましょう', '', 'clean');
    marks.forEach((l, n) => item(`${num(n)} ${l.where ? l.where + '　' : ''}${l.t}`, l.tip, l.big ? '中止' : l.p ? `−${l.p}` : '', l.big ? 'big' : '', canReplay && l.key !== 'over70' ? replayAt(l, n) : null));
    const rec = examStats(s.st.id);
    if (rec) item(`これまでの記録：${rec.line}`, rec.top.length ? `よくあるミス：${rec.top.join('、')}` : 'くり返しているミスはありません', '', 'tip');
  } else if (s.lesson) {
    // a lesson: ★ from the mistakes as the exam would count them, each with its points and how to avoid it
    const stars = s.stars || 0, pts = s.examPts || 0;
    $('rtitle').textContent = quit ? '練習おわり' : stars === 3 ? '練習完了 — 満点です' : '練習完了'; $('rtitle').className = quit ? 'neutral' : stars >= 2 ? 'good' : 'neutral';
    $('rscore').textContent = quit ? '—' : starText(stars); $('runit').textContent = quit ? '途中で終了' : pts ? `検定なら −${pts}点（${100 - pts}点）` : '検定なら減点なし';
    $('rsub').textContent = `${s.st.name} · ${time}${s.kiri ? `・切り返し${s.kiri}回` : ''}`;
    groups.sort((a, b) => (b.big - a.big) || (b.n - a.n));
    const ptsOf = g => { const d = PEN[g.key]; const one = d ? (s.st.where === 'course' && d.pc != null ? d.pc : d.p) : 0; return d && d.fatal ? '検定中止' : one ? `−${one * g.n}` : ''; };
    if (groups.length) {
      // (each kind of mistake with its first moment to watch again)
      const g = groups[0], see = o => canReplay ? replayAt(o, -1) : null;
      item(`次に見ること：${g.t}${g.n > 1 ? ` ×${g.n}` : ''}`, g.tip, ptsOf(g), 'focus', see(g));
      for (const o of groups.slice(1)) item(`${o.t}${o.n > 1 ? ` ×${o.n}` : ''}`, o.tip, ptsOf(o), '', see(o));
    } else item(quit ? 'ここまでは問題なし' : 'ばっちりでした！', next && unlocked(next) ? `次は「${next.name}」をやってみましょう` : 'もう一度、同じように走れるか試してみましょう', '', 'clean');
    if (!quit && s.st.no && stars < 2) item('★2以上で次のレッスンが開きます', '減点が10点以内なら★2です。リプレイで、ミスの場所を見てから走ってみましょう', '', 'tip');
  } else {
    // practice: no score; the most serious (then most frequent) mistake becomes the one thing to work on
    $('rtitle').textContent = quit ? L('연습 종료', '練習おわり') : L('연습 완료', '練習完了');
    $('rtitle').className = quit ? 'neutral' : 'good';
    $('rscore').textContent = groups.length ? groups.length : '✓'; $('runit').textContent = groups.length ? L('가지 확인할 점', '件の見直す点') : L('확인할 점 없음', '見直す点なし');
    $('rsub').textContent = `${s.st.name} · ${time}${s.kiri ? L(` · 다시 꺾기 ${s.kiri}번`, `・切り返し${s.kiri}回`) : ''}`;
    groups.sort((a, b) => (b.big - a.big) || (b.n - a.n));
    if (groups.length) {
      const g = groups[0];
      item(L(`다음에 볼 것: ${g.t}`, `次に見ること：${g.t}`), g.tip, g.n > 1 ? `×${g.n}` : '', 'focus');
      for (const o of groups.slice(1)) item(`${o.t}${o.n > 1 ? ` ×${o.n}` : ''}`, o.tip);
    }
    // the drive to the supermarket ends in its car park: how the parking went
    if (s.inLot) { const ls = G.LOT.stats; item(L('마트 주차', 'スーパーでの駐車'), L(`${ls.tries}번 중 ${ls.parked}번 칸에 넣었어요`, `${ls.tries}回中 ${ls.parked}回 枠に入れました`)); }
    if (groups.length) { /* the mistakes are listed above */ } else item(quit ? L('여기까지는 깔끔했어요', 'ここまでは問題なし') : L('깔끔했어요!', 'ばっちりでした！'), next ? L(`다음엔 「${next.name}」을 해 봐요`, `次は「${next.name}」をやってみましょう`) : L('다른 시간대나 날씨로도 달려 봐요', 'ほかの時間帯や天気でも走ってみましょう'), '', 'clean');
  }
  // the run on the map, with a dot for each mistake
  if (s.st.where !== 'lot') {
    const c = $('rmap'), g = c.getContext('2d'), W = c.width, Hh = c.height;
    const pts = s.trail.length ? s.trail : [[P.x, P.z]];
    const x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0])), z0 = Math.min(...pts.map(p => p[1])), z1 = Math.max(...pts.map(p => p[1]));
    const pad = 30, sc = Math.min((W - 2 * pad) / Math.max(40, x1 - x0), (Hh - 2 * pad) / Math.max(40, z1 - z0));
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, m = (x, z) => [W / 2 + (x - cx) * sc, Hh / 2 + (z - cz) * sc];
    g.fillStyle = '#20242a'; g.fillRect(0, 0, W, Hh);
    const img = G.mapImage; if (img) { g.save(); g.translate(W / 2, Hh / 2); g.scale(sc / img.scale, sc / img.scale); g.drawImage(img.canvas, -(cx + img.HX) * img.scale, -(cz + img.HZ) * img.scale); g.restore(); }
    g.strokeStyle = '#3aa0ff'; g.lineWidth = 4; g.lineJoin = g.lineCap = 'round'; g.beginPath(); pts.forEach((p, i) => { const q = m(p[0], p[1]); i ? g.lineTo(...q) : g.moveTo(...q); }); g.stroke();
    const st0 = m(pts[0][0], pts[0][1]); g.fillStyle = '#22e08a'; g.beginPath(); g.arc(st0[0], st0[1], 6, 0, 7); g.fill();
    // (an exam's pins carry the numbers of its score sheet; they lie over the start, where getting in and out happen)
    s.log.slice().sort((a, b) => a.time - b.time).forEach((l, n) => {
      if (l.key === 'over70') return;
      const q = m(l.x, l.z), r = exam ? 9 : 6; g.fillStyle = l.big ? '#ff4433' : '#ffb020'; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
      if (exam) { g.fillStyle = '#1b1d20'; g.font = '800 11px "M PLUS 1p",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n + 1), q[0], q[1] + 0.5); }
    });
  } else { const c = $('rmap'), g = c.getContext('2d'); g.fillStyle = '#20242a'; g.fillRect(0, 0, c.width, c.height); }
  // buttons: practice moves on regardless of mistakes; exams move on when passed
  const canNext = next && unlocked(next) && (exam ? passed : !quit) && s.st.where !== 'lot';
  $('rnext').hidden = !canNext; $('rnext').textContent = L('다음 단계', '次へ');
  $('rnext').onclick = () => { box.hidden = true; G.ui.begin(next.id); };
  $('rretry').textContent = L('다시 하기', 'もう一度'); $('rmenu').textContent = L('메뉴로', 'メニューへ');
  $('rretry').onclick = () => { box.hidden = true; G.ui.begin(s.st.id, Object.assign({}, s.opts, { demo: false, noIntro: true })); };
  // the replay: the drive again from above, stopping at each mistake (and the お手本's line, if it was watched)
  const rp = $('rreplay'); rp.hidden = !canReplay;
  rp.onclick = () => { box.hidden = true; G.replay.play(s, () => { box.hidden = false; }); };
  $('rmenu').onclick = () => { box.hidden = true; G.ui.menu(); };
  box.hidden = false; G.ui.paused(true);
};
}
