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
  { id: 't0', grp: '暮らしの運転練習', name: 'はじめての運転', desc: '教習所のコースで、ブレーキ・D・パーキングブレーキ、ゆっくり進んで線の手前で止まる。1分で終わります', where: 'course', kind: 'tutorial', plan: 'tut', quiet: true, tag: 'はじめての人に' },
  { id: 'p1', name: L('마트 후진 주차', 'スーパーでバック駐車'), desc: L('빈 칸 바로 앞에서 시작해요. 양옆에 차가 선 칸에 후진으로 넣고, 같은 자리에서 몇 번이든 다시', '空き枠のすぐ前からスタート。両側に車がいる枠にバックで入れて、同じ場所で何度でもやり直せます'), where: 'lot', kind: 'lot', rec: true },
  { id: 'm4', name: L('마트까지 운전해서 주차', 'スーパーまで運転して駐車'), desc: L('집에서 마트까지 안내를 따라 운전하고, 주차장에서 후진으로 세워요', '家からスーパーまで案内に従って運転し、駐車場でバックで止めます'), where: 'road', kind: 'scene', scene: 'market', time: 'day', weather: 'clear', card: true, mission: '夕飯の買い物に行く' },
  { id: 'm5', name: 'スーパーから家へ（夕方）', desc: 'スーパーの前の道から、夕方の府中を家まで帰ります。家の前の道で左に寄せて止めます', where: 'road', kind: 'scene', scene: 'home', time: 'dusk', weather: 'clear', card: true, mission: '夕方に家へ帰る', after: 'm4' },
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
  { id: 'c2', name: '信号・止まれ・踏切・横断歩道', desc: '横断歩道、信号交差点、「止まれ」、踏切。止まるべき所で、停止線の直前に止まります', where: 'course', kind: 'lesson', plan: 'cross', no: 4, xped: true,
    goal: '横断歩道を渡ろうとする人がいたら手前で止まって先に渡ってもらう。「止まれ」と踏切では停止線の直前でタイヤを完全に止め、左右を目で確認してから進む。黄色・赤では停止線の手前で止まる',
    why: '止まらない・止まりきらないは、一回で検定中止になるいちばん重いミスです。横断歩道の歩行者を妨げるのも同じです',
    looks: ['ped', 'red', 'yellow', 'stop', 'stoproll', 'stopfar', 'lx', 'lxcheck'] },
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
  { id: 'x0', grp: '修了検定', name: '乗車・降車の手順だけ練習', desc: '検定の前に、乗る前の確認からエンジンをかけるまでと、止めて降りるまでの手順だけを練習します（走りません・無料）', where: 'course', kind: 'tutorial', plan: 'proc0', proc: true, tag: '検定の前に' },
  { id: 'x1', name: '修了検定（仮免許 技能検定）', desc: '乗車から降車まで。試験官の指示でコースを走り、発着点に止めます。70点以上で合格', where: 'course', kind: 'exam', plan: 'exam', exam: true, proc: true, xped: true, examName: '修了検定', lstep: '第一段階のしめくくり',
    goal: '外周（指示速度40km/h）、横断歩道、交差点の右左折、信号、一時停止、踏切、S字、クランク。試験官の指示どおりに走り、発着点に止めて降ります',
    why: '乗車 → 発進 → コース → 発着点で停止 → 降車。ドアを開ける前は、乗るときも降りるときも後方を目で確認します',
    looks: ['red', 'stop', 'lx', 'offc', 'polebig', 'assist', 'over70'] },
  // ---- 第二段階: Fuchu's real streets round the test centre (路上), and the two bay tasks on the course, in
  // driving-school order (no2). They open once 修了検定 is passed (as the 仮免許 lets a learner onto the road), each
  // after the one before at ★2
  { id: 'd1', grp: '教習所（第二段階・路上）', name: '路上の走り方', desc: '車線の真ん中を、制限速度と車間距離を守って走ります', where: 'road', kind: 'lesson', plan: 'street', no2: 1, time: 'day', weather: 'clear', tag: '仮免のあとに',
    goal: '左側の車線の真ん中を走り、制限速度を守り、前の車とは「速度−15」メートル以上あける。カーブや曲がる前に速度を落とす',
    why: '路上では流れに乗りながら、安全な速度と車間距離を保つのが基本です。速度超過も車間距離不保持も減点です',
    looks: ['fast', 'close', 'wrong', 'curb', 'hard', 'stopsig'] },
  { id: 'd2', name: '進路変更', desc: '片側2車線の東八道路で、合図から3秒たってから隣の車線へ移ります', where: 'road', kind: 'lesson', plan: 'lanes', no2: 2, time: 'day', weather: 'clear',
    goal: 'ミラーで後ろを見て合図を出し、3秒たったら右後方（左後方）を目で確かめて、ゆっくり隣の車線へ移る。移り終えたら合図を消す',
    why: '合図が遅い、確かめずに移る、は減点です。後ろの車にブレーキを踏ませると後車妨害で検定中止です',
    looks: ['lcsig', 'lclate', 'cutin', 'fast', 'close'] },
  { id: 'd3', name: '交差点の通行（信号と右折）', desc: '信号のある交差点。右折は対向車を先に行かせてから、左折は巻き込み確認', where: 'road', kind: 'lesson', plan: 'junctions', no2: 3, time: 'day', weather: 'clear',
    goal: '右折は中央（右の車線）に寄せ、対向の直進車・左折車が来ないのを確かめてから曲がる。左折は左に寄せ、左後方を目で確認。黄色・赤では止まる',
    why: '右折で対向車にブレーキを踏ませると進行妨害（検定中止）です。交差点は事故がいちばん多い場所です',
    looks: ['yield', 'block', 'turncheck', 'sig', 'siglate', 'red', 'yellow'] },
  { id: 'd4', name: '歩行者の保護', desc: '信号のない横断歩道が2か所。渡ろうとする人がいたら手前で止まります', where: 'road', kind: 'lesson', plan: 'walkers', no2: 4, time: 'day', weather: 'clear',
    goal: '横断歩道に近づいたら速度を落とし、渡ろうとする人がいれば停止線（横断歩道）の手前で止まって先に渡ってもらう。自転車の横は1m以上あける',
    why: '横断歩道の歩行者を妨げるのは検定中止です。歩行者と自転車を守るのは運転する人の義務です',
    looks: ['ped', 'pedhit', 'bike', 'bikehit'] },
  { id: 'd5', name: '路端への停車と発進', desc: '「左に寄せて止めてください」で道路の左端に止め、合図と後方確認をしてから発進します（2回）', where: 'road', kind: 'lesson', plan: 'stops', no2: 5, time: 'day', weather: 'clear',
    goal: '左の合図を出してから、左端に沿って寄せて止まる。発進は右の合図を出し、右後方を目で確かめてから',
    why: '卒業検定と本免許の試験には、言われた所で左に寄せて止まり、また発進する課題があります',
    looks: ['stopsig', 'startsig', 'startcheck', 'curb'] },
  { id: 'c5', name: '方向変換（車庫入れ）', desc: '車庫のすぐ手前からスタート。通り過ぎてバックで入れ、前に出ます', where: 'course', kind: 'lesson', plan: 'garage', no2: 6,
    goal: '車庫を通り過ぎて止まり、ミラーと目で後ろを確かめながら、ごくゆっくりバックで入れる',
    why: '卒業検定と本免許の試験では方向変換か縦列駐車のどちらかが出ます。ポールに強く当たると検定中止です',
    looks: ['kiri', 'pole', 'polebig', 'curbc'] },
  { id: 'c6', name: '縦列駐車', desc: '枠のすぐ手前からスタート。左の枠にバックで縦列駐車して出ます', where: 'course', kind: 'lesson', plan: 'park', no2: 7,
    goal: '枠を通り過ぎて止まり、左後ろを見ながらバックし、車を枠と平行にして止める',
    why: '卒業検定と本免許の試験では方向変換か縦列駐車のどちらかが出ます。出るときは右の合図と後方確認です',
    looks: ['kiri', 'pole', 'polebig', 'startsig', 'startcheck'] },
  { id: 'd6', name: '危険予測', desc: '3つの場面。危ない瞬間の手前で止めて「何に気をつける？」を選び、そのあと自分で走ります', where: 'road', kind: 'lesson', plan: 'hazards', no2: 8, time: 'day', weather: 'clear',
    goal: '止まった画面で、この先に起きそうな危険を選ぶ。走り出したら、それに備えて速度を落とし、止まれるようにする',
    why: '事故の多くは「来ないだろう」で起きます。教習所の第二段階でも、危険を先に予測する練習をします',
    looks: ['hazard', 'ped', 'makikomi', 'pedhit'] },
  { id: 'd7', name: '自主経路設定', desc: '目的地だけが示されます。道順は地図を見て自分で決めて走ります', where: 'road', kind: 'lesson', plan: 'self', no2: 9, time: 'day', weather: 'clear',
    goal: '地図で目的地への道を決め、曲がる場所の手前で合図と確認をして、着いたら左に寄せて止める',
    why: '卒業検定には、目的地だけを言われて自分で道を選ぶ自主経路設定があります。道を間違えても減点はありません',
    looks: ['sig', 'siglate', 'turncheck', 'stopsig'] },
  // the road exams: from getting in to getting out, 4.5 km or more on the road (the test standard's 路上試験課題設定基準
  // for 普通免許: signals, turns both ways, crosswalks, one stop at the kerb and away again), then back on the course for
  // 方向変換 or 縦列駐車 and the 発着点. 卒業検定 has a stretch of 自主経路設定; 本免 runs one fixed course
  { id: 'x2', grp: '卒業検定', name: '卒業検定（路上・場内）', desc: '乗車から降車まで。指示どおりに府中の道を約4.5km走り、自主経路も。最後はコースで方向変換か縦列駐車', where: 'road', kind: 'exam', plan: 'grad', exam: true, proc: true, time: 'day', weather: 'clear', examName: '卒業検定', lstep: '第二段階のしめくくり',
    goal: '路上：信号、右左折、横断歩道、左に寄せて停車と発進、自主経路設定（目的地まで自分で道を選ぶ）。場内：方向変換か縦列駐車、発着点で停止',
    why: '乗車 → 路上 → 自主経路 → 試験場のコースへ → 方向変換か縦列駐車 → 発着点 → 降車。歩行者、自転車、ほかの車への気配りも見られます',
    looks: ['red', 'stop', 'ped', 'block', 'cutin', 'crash', 'polebig', 'assist', 'over70'] },
  { id: 'x4', grp: '運転免許試験場（一発試験）', name: '本免許 技能試験', desc: '試験場で直接受ける本免の技能試験。決まった路上コース約4.5km、最後はコースで方向変換か縦列駐車', where: 'road', kind: 'exam', plan: 'honmen', exam: true, proc: true, time: 'day', weather: 'clear', examName: '技能試験', stopWord: '試験中止', lstep: '運転免許試験場で受ける人に',
    goal: '路上：決まったコースを試験官の指示で走る（信号、右左折、横断歩道、左に寄せて停車と発進）。場内：方向変換か縦列駐車、発着点で停止',
    why: '試験場の路上コースはいつも同じなので、道順を覚えて練習できます。採点は警察庁の採点基準をもとにした、このゲームの模擬採点です',
    looks: ['red', 'stop', 'ped', 'block', 'cutin', 'crash', 'polebig', 'assist', 'over70'] },
  // 外免切替 (a licence from abroad changed for a Japanese one): the 技能確認 on the test-centre course. Since
  // 2025-10-01 it has the 横断歩道 task too, and signals and turns are marked as strictly as for a first licence;
  // the pass line stays 70 of 100
  { id: 'g1', grp: '外免切替', name: '外免切替 技能確認', desc: '外国の免許を日本の免許に切り替えるときの技能確認。乗車から降車まで場内コースを走ります。70点以上で合格', where: 'course', kind: 'exam', plan: 'gaimen', exam: true, proc: true, xped: true, examName: '技能確認', stopWord: '技能確認 中止', lstep: '外国免許からの切り替え',
    goal: '横断歩道（歩行者あり）、交差点の右左折、信号、指示速度（40km/h）、一時停止、踏切、S字、クランク。警察庁の採点基準をもとにした模擬採点で、実際の技能確認の結果とは異なることがあります',
    why: '2025年10月から、横断歩道の通過などの課題が加わり、合図や右左折の方法の採点も厳しくなりました。合図は30m手前、左折は左に寄せて巻き込み確認、右折は中央に寄せて',
    looks: ['ped', 'sig', 'turncheck', 'red', 'stop', 'lx', 'offc', 'assist', 'over70'],
    glossary: '左側通行（さそくつうこう：車は道の左を走る）・合図（あいず：ウインカー）・安全確認（あんぜんかくにん：目で見て確かめる）・一時停止（いちじていし：止まれの線で完全に止まる）・徐行（じょこう：すぐ止まれる速さ）・脱輪（だつりん：タイヤが縁石から落ちる）・発着点（はっちゃくてん：スタートとゴールの場所）',
    notIn: '坂道発進、障害物の回避、方向変換・縦列駐車（試験場によってはあります）。実際のコースや手順は試験場ごとに違います' },
  { id: 'free', grp: L('자유 주행', '自由運転'), name: L('자유 주행', '自由運転'), desc: L('시간과 날씨를 골라 마음대로 달려요', '時間と天気を選んで自由に走ります'), where: 'road', kind: 'free', choose: true }
];
// the record is kept in parts: what was achieved (pd.p.best: stars, exams, what is done), the tries (attempts: runs,
// drives, park records), what is being learnt (mastery: weak points, skills, achievements) and what was found (found).
// A part that cannot be read comes back from its own copy or alone is lost; one that cannot be written leaves the
// others saved; the long lists are not written out again with every star. In memory it is one object, as before
const PARTS = { attempts: ['tries', 'runs', 'drives', 'trips', 'parkRec', 'trails', 'lastRun', 'recNo'], mastery: ['weak', 'weakSeen', 'skills', 'ach', 'yieldN'], found: ['postcards', 'cars', 'days', 'firstAt'] };
const partOf = k => Object.keys(PARTS).find(p => PARTS[p].includes(k)) || 'best';
// (no best part, a first visit with the parts or one whose best part is lost with its copy: the one-key record of
// before stands in for it, the other parts keep what they hold)
const progress = (() => {
  const out = Object.assign({}, G.store.get('pd.p.best', null) || G.store.get('pd.progress', {}) || {});
  for (const p of Object.keys(PARTS)) Object.assign(out, G.store.get('pd.p.' + p, {}) || {});
  return out;
})();
progress.stars = progress.stars || {}; progress.tries = progress.tries || {}; progress.weak = progress.weak || {}; progress.exams = progress.exams || {}; progress.trips = progress.trips || {};
const saveProgress = G.saveProgress = () => {
  const parts = { best: {} }; for (const p of Object.keys(PARTS)) parts[p] = {};
  for (const [k, v] of Object.entries(progress)) parts[partOf(k)][k] = v;
  let ok = true; for (const [p, v] of Object.entries(parts)) ok = G.store.set('pd.p.' + p, v) && ok;
  return ok;
};
// (the format has a version: a record from before each change is copied aside once, as it was, before it is changed:
// pd.progress.v1 from before the version, pd.progress.v2 the one-key record before the parts; both are left as they are)
if (!progress.saveVersion) { if (Object.keys(progress).length > 4 && G.store.get('pd.progress.v1', null) === null) G.store.set('pd.progress.v1', JSON.parse(JSON.stringify(progress))); progress.saveVersion = 2; }
if (progress.saveVersion < 3) {
  const had = G.store.get('pd.progress', null);
  if (had && G.store.get('pd.progress.v2', null) === null) G.store.set('pd.progress.v2', had);
  progress.saveVersion = 3; if (had) saveProgress();
}
G.progressRaw = () => progress;   // (dev checks)
// the game open in another tab saved a part: it is taken in here, so this tab's next save keeps it and does not write
// back what it had before (each tab saves as soon as a stage ends, so what it holds is never newer than what it saved)
addEventListener('storage', e => {
  if (!e.key || !/^pd\.p\.\w+$/.test(e.key) || !e.newValue) return;
  try { Object.assign(progress, JSON.parse(e.newValue)); } catch (err) { /* a damaged write: this tab's own stands */ }
});
// the 第一段階 lessons go in order: the next one opens at ★2 (a lesson finished before stars existed counts as ★2);
// the rest is open, but the road exam waits for a pass in the course exam
const LESSONS = G.LESSONS = STAGES.filter(s => s.no), LESSONS2 = G.LESSONS2 = STAGES.filter(s => s.no2);
const starsOf = G.starsOf = id => progress.stars[id] || (progress[id] ? 2 : 0);
// (the second stage and the road exams wait for a pass in 修了検定, as the road waits for the 仮免許; the two bays,
// 方向変換 and 縦列駐車, stay open to everyone as before, for parking practice)
const unlocked = st => G.settings.allOpen || st.id === 'c5' || st.id === 'c6' || (st.after ? !!progress[st.after] : (st.no > 1 ? starsOf(LESSONS[st.no - 2].id) >= 2 : st.no2 > 1 ? starsOf(LESSONS2[st.no2 - 2].id) >= 2
  : st.no2 === 1 || st.id === 'x2' || st.id === 'x4' ? !!progress.x1 : true));
G.unlocked = unlocked;
// ---- the next practice (the home screen's 今日の練習): the first drive and the straight-in parking for a newcomer;
// then a goal left unfinished last time, a serious mistake from the last days, mistakes coming back after half a
// day, an everyday mission not yet done, the lessons in order; everything done, a free drive. Only what this
// player can start (open in the list, and not only with the 合格パック where the app sells it). A suggestion
// passed over twice gives way to the next one
progress.recNo = progress.recNo || {};
const startable = st => st && unlocked(st) && !(G.shop && G.shop.on && !G.shop.pack && ((!st.exam && !G.shop.free(st)) || (st.exam && G.shop.examsLeft() <= 0)));
G.recommend = () => {
  const out = [], add = (id, why, opts) => { const st = G.stageById(id); if (startable(st) && !out.some(o => o.id === id && !o.opts === !opts)) out.push({ id, st, why, opts }); };
  const day = 24 * 3600e3, now = Date.now();
  if (!progress.t0) add('t0', '約1分で、発進から停車まで練習しよう。');
  if (!progress.p1a) add('p1', 'まっすぐバックで枠に入れる練習。位置はもう合わせてあります（1分）', { aligned: true });
  if (progress.firstAt && now - progress.firstAt > 28 * day && !progress.monthDone) add('m4', 'はじめてから1か月。最初のころの練習をもう一度やって、上達を確かめましょう');
  const lr = progress.lastRun;
  if (lr && lr.oc === 'needsPractice' && now - lr.t < 3 * day) add(lr.id, lr.severe ? `前回の「${(G.stageById(lr.id) || {}).name}」で、検定なら中止になるミスがありました。もう一度` : `前回の「${(G.stageById(lr.id) || {}).name}」で、できなかった課題があります`);
  for (const [id, w] of Object.entries(progress.weak)) if (now - w.t > 12 * 3600e3) add(id, `復習：前回のミス「${w.keys.map(k => PEN[k] ? PEN[k].t : k).slice(0, 2).join('・')}」をもう一度`);
  const MISSIONS = [['p1', 'スーパーでバック駐車。同じ場所で何度でもやり直せます'], ['m4', '家からスーパーまで運転して、駐車場で止めます'], ['m3', '信号のない横断歩道で、歩行者に先に渡ってもらいます'], ['m1', '狭い道で、向こうから来る車とすれ違います'], ['m2', '左折の前に、左後ろの自転車を確かめます'],
    ['r1', '府中の実際の道を、目的地まで走ります'], ['r2', '夕方の道。まぶしさと長い影'], ['r3', '夜道。ライトと暗い路地の歩行者'], ['r4', '雨の日。止まるまでの距離が長くなります']];
  for (const [id, why] of MISSIONS) if (!progress[id]) add(id, why);
  for (const st of LESSONS.concat(LESSONS2)) if (starsOf(st.id) < 2) add(st.id, `${st.no ? '第一段階' : '第二段階'} レッスン ${st.no || st.no2}：${st.desc}`);
  for (const st of STAGES.filter(s => s.exam)) if (!progress[st.id]) add(st.id, `${st.examName || '検定'}に挑戦。70点以上で合格です`);
  add('free', '時間と天気を選んで、府中の道を自由に走ります');
  // (passed over twice: after the others)
  return out.filter(o => (progress.recNo[o.id] || 0) < 2).concat(out.filter(o => (progress.recNo[o.id] || 0) >= 2));
};
// the car park's personal records, by layout and car: the last ten tries (parked or not, where in the bay)
progress.parkRec = progress.parkRec || {};
G.parkRecord = (key, rec) => {
  const list = progress.parkRec[key] = progress.parkRec[key] || [], last5 = list.slice(-5), lastOk = list.slice().reverse().find(r => r.ok);
  const out = { n: last5.length + 1, ok: last5.filter(r => r.ok).length + (rec.ok ? 1 : 0), last: lastOk || null };
  list.push(Object.assign({ t: Date.now() }, rec)); if (list.length > 10) list.splice(0, list.length - 10);
  if (!G.devRun) saveProgress();
  return out;
};
G.runsOf = id => (progress.runs || {})[id] || 0;   // (tries that came to a result: the scenes change with them)
const SET0 = () => G.settings || {};
// ---- growth: six skills instead of experience points, eight achievements with small rewards, and the week's and
// the month's goals. Only real tries count (not the お手本, a replay, a run left before anything, the dev checks);
// a try moves each skill one step at most; help (初心者ヘルプ, the lined-up start, the path lines) is no shame: it is
// the first step, and practice stays open with it on
const SKILLS = [['stop', '止まる', '決めた所でぴたりと止まる'], ['width', '車幅', '狭い所で車の幅と角をつかむ'], ['look', '左右の確認', '曲がる前・出る前に目で確かめる'],
  ['yield', '譲る', '歩行者・自転車・対向車に先を譲る'], ['park', 'バック駐車', '枠にバックで入れる'], ['solo', 'ひとりで走る', '道案内なしで目的地まで']];
const SKILL_LV = ['まだ', '手伝いありでできた', 'ひとりでできた', 'ちがう条件でもできた'];
const ACH = [['first_stop', 'はじめての安全な停止', '進んで、決めた所で止まる', '若葉マークのスタンプ'], ['park_lr', '左右どちらにも駐車', '右の枠と左の枠にバックで入れる', '車の色「若葉グリーン」'],
  ['yield3', '3か所で譲る', '横断歩道や狭い道で3回譲る', '横断歩道のスタンプ'], ['market_solo', 'ミスなしでスーパーへ', '見直す点なしでスーパーまで行って駐車', '買い物かごのスタンプ'],
  ['rain_home', '雨の日も走れた', '雨の日に目的地まで走る', 'かさのスタンプ'], ['three_cars', '3台に慣れる', '3種類の車で練習をやりとげる', '車の色「さくら」'],
  ['signs8', '標識を8つ見つける', '標識図鑑に8つ登録する', '標識のスタンプ'], ['comeback', '弱点をこえる', '前の日にミスした課題を、ミスなしでやりとげる', '花丸のスタンプ']];
G.SKILLS = SKILLS; G.ACH = ACH;
const COLORS_EARNED = { park_lr: 0x3f9b5e, three_cars: 0xe9b7c4 };
const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const weekKey = (d = new Date()) => { const m = new Date(d); m.setHours(0, 0, 0, 0); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return dayKey(m); };
function earnColors() { for (const [k, col] of Object.entries(COLORS_EARNED)) if (progress.ach && progress.ach[k]) for (const id of G.PLAYABLE || []) { const c = G.CARS[id]; if (c && !c.colors.includes(col)) c.colors.push(col); } }
// what this try showed, skill by skill (true where it was done)
function skillEvidence(s, r) {
  const ok = n => (s.checks || []).filter(c => n.test(c.name)), keys = new Set(s.log.map(l => l.key)), none = list => !list.some(k => keys.has(k));
  const stops = ok(/止ま|停車|止める/), turns = ok(/^(左|右)折/), lot = s.st.where === 'lot' || s.inLot ? G.LOT : null;
  return {
    stop: stops.length > 0 && stops.every(c => c.ok !== false) && none(['stopover', 'stoproll', 'stop', 'markover', 'stopfar']),
    width: (['c3', 'c4'].includes(s.st.id) && r.outcome === 'cleared' && none(['curbc', 'curb', 'offc'])) || (s.st.scene === 'pass' && r.outcome === 'cleared' && none(['passgap', 'passleft', 'wall'])) || !!(lot && lot.stats.parked && !lot.stats.touch),
    look: turns.length >= 2 && turns.every(c => c.ok) && none(['turncheck', 'startcheck']),
    yield: (ok(/譲る/).some(c => c.ok) || (['m1', 'm3'].includes(s.st.id) && r.outcome === 'cleared')) && none(['ped', 'yield', 'block', 'passleft']),
    park: !!(lot && lot.stats.parked && !lot.aligned) || ok(/車庫に入れる|縦列駐車で/).some(c => c.ok),
    solo: (s.st.kind === 'free' && r.arrived > 0 && G.noGuide) || (s.st.id === 'd7' && r.outcome === 'cleared')
  };
}
function grow(s, r) {
  const out = [], sk = progress.skills = progress.skills || {}, help = !!(SET0().hints || s.guideLevel > 0 || (G.LOT && G.LOT.aligned && (s.st.where === 'lot' || s.inLot)) || s.coach);
  const cond = `${G.env.time}|${G.env.weather}|${P.id}|${s.st.where === 'lot' ? G.LOT.layout : s.st.id}`;
  // (a try with a mistake that would stop an exam shows no skill, whatever else went well in it)
  const ev = r.severe ? {} : skillEvidence(s, r);
  for (const [k, name] of SKILLS) {
    if (!ev[k]) continue;
    const cur = sk[k] = sk[k] || { lv: 0 }, was = cur.lv;
    if (cur.lv === 0) cur.lv = 1;
    else if (cur.lv === 1 && !help) { cur.lv = 2; cur.cond = cond; }
    else if (cur.lv === 2 && !help && cur.cond !== cond) cur.lv = 3;
    if (cur.lv > was) { cur.t = Date.now(); out.push(`${name}：${SKILL_LV[cur.lv]}`); }
  }
  // achievements, each once, with the date it came. Those for a drive done (to the supermarket without a mistake, in
  // the rain, in three cars, a weak point overcome) only from a try that ended cleared; the rest count what was found
  // or practised (signs, yields, the parking record, the days)
  const ach = progress.ach = progress.ach || {}, got = [];
  const give = k => { if (!ach[k]) { ach[k] = Date.now(); got.push(k); try { G.platform.achievement.unlock(k); } catch (e) { /* the platform's own: not ours to stop on */ } } };
  if ((sk.stop || {}).lv >= 1) give('first_stop');
  const pr = progress.parkRec || {}; if (Object.keys(pr).some(k => k.startsWith('R|') && pr[k].some(x => x.ok)) && Object.keys(pr).some(k => k.startsWith('L|') && pr[k].some(x => x.ok))) give('park_lr');
  progress.yieldN = (progress.yieldN || 0) + (s.checks || []).filter(c => /譲る/.test(c.name) && c.ok).length + (['m1', 'm3'].includes(s.st.id) && r.outcome === 'cleared' ? 1 : 0);
  if (progress.yieldN >= 3) give('yield3');
  if (s.st.scene === 'market' && r.outcome === 'cleared' && !s.log.length) give('market_solo');
  if (G.env.weather === 'rain' && s.st.kind === 'free' && r.outcome === 'cleared') give('rain_home');
  const cars = progress.cars = progress.cars || []; if (r.outcome === 'cleared' && !cars.includes(P.id)) cars.push(P.id); if (cars.length >= 3) give('three_cars');
  if (G.zukan && G.zukan.entries.filter(e => G.zukan.found[e.k]).length >= 8) give('signs8');
  const wk = progress.weakSeen && progress.weakSeen[s.st.id];
  if (wk && dayKey(new Date(wk.t)) !== dayKey() && r.outcome === 'cleared' && !s.log.some(l => wk.keys.includes(l.key))) give('comeback');
  // the week: the days practised; three in a week earn that week's postcard (once, whatever the clock or the device does)
  const days = progress.days = progress.days || []; if (!days.includes(dayKey())) { days.push(dayKey()); if (days.length > 60) days.shift(); }
  const wkDays = days.filter(d => weekKey(new Date(d.replace(/-/g, '/'))) === weekKey()).length, cards = progress.postcards = progress.postcards || {};
  if (wkDays >= 3 && !cards[weekKey()]) { cards[weekKey()] = Date.now(); got.push('postcard'); }
  progress.firstAt = progress.firstAt || Date.now();
  if (s.st.id === 'm4' && r.outcome === 'cleared' && Date.now() - progress.firstAt > 28 * 86400e3) progress.monthDone = Date.now();
  if (got.length) earnColors();
  return { skills: out, ach: got };
}
// the 成長 tab: the six skills, this week, the four weeks' plan, the achievements
G.renderGrowth = root => {
  const g = G.growth(); root.innerHTML = '';
  const add = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; root.appendChild(e); return e; };
  const esc = t => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  add('h3', '', 'スキル');
  const sk = add('div', 'skills');
  for (const [k, name, what] of SKILLS) { const lv = (g.skills[k] || {}).lv || 0; sk.insertAdjacentHTML('beforeend', `<div class="skill"><b>${esc(name)}</b><div class="lvbar">${[1, 2, 3].map(i => `<i class="${i <= lv ? 'on' : ''}"></i>`).join('')}</div><small>${esc(SKILL_LV[lv])}・${esc(what)}</small></div>`); }
  const wkDays = g.days.filter(d => weekKey(new Date(d.replace(/-/g, '/'))) === g.week).length;
  add('h3', '', '今週');
  add('p', 'note', `練習した日 ${Math.min(3, wkDays)} / 3日${g.postcards[g.week] ? '・今週の旅の絵はがき：届きました' : '（3日練習すると旅の絵はがきが届きます）'}・これまでの絵はがき ${Object.keys(g.postcards).length}枚`);
  add('h3', '', '4週間のプラン');
  const steps = [['1日目：駐車', !!progress.p1 || !!progress.p1a], ['2日目：横断歩道', !!progress.m3], ['3日目：スーパーまで', !!progress.m4], ['そのあと：夕方の帰り道', !!progress.m5], ['そのあと：ちがう車で', g.cars.length >= 2], ['1か月後：はじめの練習をもう一度', !!progress.monthDone]];
  add('ol', 'plan', steps.map(([t, d]) => `<li class="${d ? 'done' : ''}">${d ? '✓ ' : ''}${esc(t)}</li>`).join(''));
  add('h3', '', `達成（${ACH.filter(a => g.ach[a[0]]).length} / ${ACH.length}）`);
  const ac = add('div', 'achs');
  for (const [k, name, how, reward] of ACH) { const on = g.ach[k]; ac.insertAdjacentHTML('beforeend', `<div class="ach ${on ? 'on' : ''}"><b>${on ? '★ ' : '☆ '}${esc(name)}</b>${esc(on ? 'ごほうび：' + reward : how)}</div>`); }
  add('p', 'note', 'お手本・リプレイ・途中でやめた練習は数えません。初心者ヘルプやガイドを使ってできたことも、最初の一歩として残ります');
};
G.growth = () => ({ skills: progress.skills || {}, ach: progress.ach || {}, days: progress.days || [], postcards: progress.postcards || {}, week: weekKey(), today: dayKey(), cars: progress.cars || [], yieldN: progress.yieldN || 0 });
// (on loading: what the saved record already shows, granted at once; the colours earned put back on the cars)
setTimeout(() => {
  const ach = progress.ach = progress.ach || {}; let any = false;
  if (((progress.skills || {}).stop || {}).lv >= 1 && !ach.first_stop) { ach.first_stop = Date.now(); any = true; }
  if (G.zukan && G.zukan.entries.filter(e => G.zukan.found[e.k]).length >= 8 && !ach.signs8) { ach.signs8 = Date.now(); any = true; }
  if (any && !G.devRun) saveProgress();
  earnColors();
}, 0);
// the distance driven, without the jumps (a road exam's move back into the test centre is a fade, not a drive)
const driveKm = s => +(s.rec.reduce((a, r, i) => { if (!i) return a; const d = Math.hypot(r[1] - s.rec[i - 1][1], r[2] - s.rec[i - 1][2]); return d < 15 ? a + d : a; }, 0) / 1000).toFixed(2);
G.driveKm = driveKm;
G.tripRuns = id => (progress.trips[id] || {}).runs || 0;
G.markDone = key => { progress[key] = 1; if (!G.devRun) saveProgress(); };
G.passOver = id => { progress.recNo[id] = (progress.recNo[id] || 0) + 1; if (!G.devRun) saveProgress(); };
// a lesson's mistakes as the exam would count them: how many points, and ★ from that
// what a mistake costs, one rule for the card, the deduction, the result and the replay: the course test's value
// (場内) where the two differ and the mistake was made on the course, the road test's (路上) otherwise. A road exam's
// last part, back in the test centre, is the course
const penPts = G.penPts = (key, area) => { const d = PEN[key]; return d ? (area === 'course' && d.pc != null ? d.pc : d.p) : 0; };
const areaOf = s => s && (s.st.where === 'course' || s.inCourse) ? 'course' : 'road';
const logArea = (s, l) => l.area || (s.st.where === 'course' ? 'course' : 'road');
const examPts = s => s.log.reduce((a, l) => a + (PEN[l.key] ? penPts(l.key, logArea(s, l)) : l.p || 0), 0);
// (a try with a serious incident, one that would stop a test, gets none: only cleared tries are given ★)
const starsFor = s => s.result !== 'done' || s.log.some(l => l.big) ? 0 : examPts(s) === 0 ? 3 : examPts(s) <= 10 ? 2 : 1;
const starText = n => '★'.repeat(n) + '☆'.repeat(3 - n);
const STAR_RULE = '★1 課題をすべて終えて重大なミスなし／★2 検定なら減点10点以内／★3 減点なし';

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
  proc0: () => [],   // (乗車 and 降車 only: exam.js adds them round an empty drive)
  // はじめての運転: one control at a time, each waiting for the player (nothing times out), then one gentle stop
  tut: () => [{ t: 'tut' }, { t: 'mark', u: -38, say: 'その調子です。白い線の手前で、ブレーキを踏んで止まりましょう' }, { t: 'end', say: '止まれました！ 進むことと止まることができました' }],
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
  exam: () => [{ t: 'start' }, drive(tgt(LU, 30, 'N'), '外周を左回りに1周します'), drive(tgt(30, -LV, 'W')), { t: 'accel', at: [-40, -LV], d: 'W' }, drive(tgt(-LU, 20, 'S')), drive(tgt(-30, LV, 'E'), 'このまま外周を進みます'), drive(tgt(LU, 20, 'N')), drive(tgt(70, 0, 'W')), drive(tgt(52, -40, 'N')), drive(tgt(20, -LV, 'W')), drive(tgt(0, -45, 'S')), drive(tgt(-30, 0, 'W')), drive(tgt(-75, -14, 'N')), drive(tgt(-70, -LV, 'W')), drive(tgt(-LU, 20, 'S')), drive(tgt(-80, LV, 'E')), { t: 'stopbox' }],
  // 外免切替 技能確認, about 0.8 km: the crosswalk (someone waiting) and left onto 中央通り, right at the signal, left into
  // the クランク (止まれ at its end), left, 40 km/h along the north side, round onto 東西通り and into the S字 (止まれ),
  // right, right again over the level crossing, straight on at the signal, right onto 車庫通り, left at its 止まれ and
  // round to the 発着点
  gaimen: () => [{ t: 'start' }, drive(tgt(0, 45, 'N'), 'この先、横断歩道を通って次の交差点を左折します'), drive(tgt(0, 20, 'N')), drive(tgt(20, 0, 'E')), drive(tgt(52, -40, 'N')), drive(tgt(20, -LV, 'W')), { t: 'accel', at: [-40, -LV], d: 'W' }, drive(tgt(-LU, -20, 'S')), drive(tgt(-90, 0, 'E')), drive(tgt(-75, -14, 'N')), drive(tgt(-20, -LV, 'E')), drive(tgt(0, -45, 'S')), drive(tgt(0, 20, 'S')), drive(tgt(-30, 35, 'W')), drive(tgt(-LU, 50, 'S')), drive(tgt(-80, LV, 'E')), { t: 'stopbox' }]
};
// ---- the way to go on the road: the best way to `to` from this lane or from one beside it (a lane change first). A
// right turn off a road with two lanes each way is taken from its right-hand lane, so the way may begin there
const sibs = ln => ln.dir > 0 ? ln.e.lanesF : ln.e.lanesB;
const routeFrom = G.routeFrom = (ln, to) => { let best = null, bc = 1e9; for (const s of sibs(ln)) { const r = net.route(s, to); if (!r) continue; const c = r.cost + 6 * Math.abs(s.k - ln.k); if (c < bc) { bc = c; best = r; } } return best; };
// where a lane is on a way: itself, or the lane of the way on the same street and side (one lane over)
const routeIdx = G.routeIdx = (route, ln) => { const i = route.indexOf(ln); return i >= 0 ? i : route.findIndex(l => l.e === ln.e && l.dir === ln.dir); };
const routeLen = r => r.reduce((a, ln, i) => a + ln.len + (i ? (net.connBetween(r[i - 1], ln) || { len: 0 }).len : 0), 0);

// ---- 路上 plans: places picked from the map round the test centre, the same ones every time (unless a plan asks for
// variety). A waypoint is the kerb lane of a street meeting cond, between near and far metres (as the crow flies)
// from the last one, inside the map (a divided road near its edge has no way back), reachable: the one nearest the
// middle of that range, kept away from places already on the drive
const inMap = p => Math.abs(p.x) < G.HX - 160 && Math.abs(p.z) < G.HZ - 160;
const midPt = ln => G.polyAt(ln.pts, ln.cum, ln.len / 2);
// another road with two lanes each way, the nearest one more than 120 m off that can be reached from here (a 進路変更
// that ran out of road is given once more there: the launch review's E03)
const laneAgain = from => {
  const c = net.lanes.filter(l => !l.e.course && l.e !== from.e && l.n >= 2 && l.k === l.n - 1 && l.len >= 280 && inMap(midPt(l))).map(l => [hyp(midPt(l).x - P.x, midPt(l).z - P.z), l]).filter(x => x[0] > 120).sort((a, b) => a[0] - b[0]);
  for (const [, l] of c.slice(0, 10)) if (routeFrom(from, l)) return l;
  return null;
};
function pickLane(cond, near, far, fromLn, opt = {}) {
  const from = midPt(fromLn), cands = [];
  for (const ln of net.lanes) {
    const e = ln.e; if (e.course || ln.k !== ln.n - 1 || ln.len < (opt.minLen || 50) || e.W < 5 || !cond(e, ln)) continue;
    // (a lane that leads nowhere but back, a dead end, is no place to send a car on from: the next leg would turn round)
    if (!ln.next.some(c => c.turn !== 'U' && !(c.dot < -0.6))) continue;
    const p = midPt(ln), d = hyp(p.x - from.x, p.z - from.z); if (d < near || d > far || !inMap(p)) continue;
    let sc = Math.abs(d - (near + far) / 2) + (opt.jitter ? opt.jitter() : 0);
    for (const q of opt.avoid || []) sc += Math.max(0, 300 - hyp(p.x - q.x, p.z - q.z)) * 1.5;
    cands.push([sc, ln, d]);
  }
  cands.sort((x, y) => x[0] - y[0]);
  // (reachable without a long way round: a street's far side can take a loop of the block to reach; and never by
  // turning round at a dead end)
  // (no U-turn, and no turn that doubles back at a tangled junction: a way a test would not ask for)
  const noU = r => r.every((l, i) => { if (!i) return true; const c = net.connBetween(r[i - 1], l) || {}; return c.turn !== 'U' && !(c.dot < -0.6 && !l.e.course); });
  for (const [, ln, d] of cands.slice(0, 16)) { const r = net.route(fromLn, ln); if (r && noU(r) && routeLen(r) < d * 2 + 250) return ln; }
  for (const [, ln] of cands.slice(0, 48)) { const r = net.route(fromLn, ln); if (r && noU(r)) return ln; }
  for (const [, ln] of cands.slice(0, 16)) if (net.route(fromLn, ln)) return ln;   // (a way round only when there is no other)
  return null;
}
// a turn at a junction with signals, nearest `fromLn` and reachable: the lane coming in and the connector. A right
// turn needs an arm straight across with traffic coming from it
function sigTurn(fromLn, turn, near = 40, far = 900) {
  const q = midPt(fromLn), cands = [];
  for (const c of net.conns) {
    if (c.turn !== turn || !c.J.sig || c.J.mid || c.from.e.course || c.to.len < 50 || c.from.len < 40 || !inMap(midPt(c.to))) continue;
    if (c.from.e.name && c.from.e.name === c.to.e.name) continue;   // (between the two halves of a divided road: not a turn)
    if (turn === 'R' && !c.J.ends.some(o => o !== c.endIn && o.in > 0 && o.dd[0] * c.endIn.dd[0] + o.dd[1] * c.endIn.dd[1] < -0.7)) continue;
    const p = midPt(c.from), d = hyp(p.x - q.x, p.z - q.z); if (d < near || d > far) continue;
    cands.push([d, c]);
  }
  cands.sort((a, b) => a[0] - b[0]);
  for (const [, c] of cands.slice(0, 24)) if (c.from === fromLn || net.route(fromLn, c.from)) return c;
  return null;
}
const straightish = (l, a, b) => { const p = G.polyAt(l.pts, l.cum, a), q = G.polyAt(l.pts, l.cum, b); return hyp(q.x - p.x, q.z - p.z) > (b - a) * 0.985; };
const startOn = (ln, s) => { const p = G.polyAt(ln.pts, ln.cum, s), [lx, lz] = G.leftOf(p.dx, p.dz), off = Math.max(0, ln.e.lw / 2 - P.W / 2 - 0.3); G.spawnAt(p.x + lx * off, p.z + lz * off, G.face(p.dx, p.dz)); P.spawnLane = ln; };
// the kerb lane nearest the test centre's gate, for the drive back
const gateLane = fromLn => { const [gx, gz] = G.testCenter ? G.testCenter.gate : [0, 0]; const c = net.lanes.filter(l => !l.e.course && l.k === l.n - 1 && l.len >= 60 && l.e.rank >= 2).map(l => [hyp(midPt(l).x - gx, midPt(l).z - gz), l]).sort((a, b) => a[0] - b[0]); for (const [, l] of c.slice(0, 12)) if (net.route(fromLn, l)) return l; return null; };
// a named place near a lane, for 自主経路設定 (station, convenience store, police box, supermarket ...)
const POIS = (G.MAP.pois || []).filter(p => p[3] && /conv|super|station|police|food|shop|fuel|school|hospital|post/.test(p[0])).map(p => ({ x: p[1] / 10, z: p[2] / 10, name: p[3], kind: p[0] }));
const placeName = p => { let best = null, bd = 90; for (const q of POIS) { const d = hyp(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = q; } } return best ? (best.kind === 'station' ? `${best.name}駅の前` : `${best.name}の前`) : null; };

const ROAD = {
  // 路上の走り方: out to a main road, along it, and back along a smaller one (about 1 km)
  street() {
    const s0 = P.spawnLane;
    const a = pickLane(e => e.rank >= 4 && !e.oneway, 250, 560, s0) || pickLane(e => e.rank >= 3, 250, 560, s0);
    const b = a && (pickLane(e => e.rank >= 3 && e.rank <= 5 && !e.oneway, 250, 560, a, { avoid: [midPt(s0)] }) || pickLane(e => e.rank >= 2, 200, 600, a));
    if (!b) return null;
    return [{ t: 'start' }, drive(a, '案内に従って、広い道へ出ます。左側の車線の真ん中を走りましょう'), drive(b, '制限速度と、前の車との間隔に気をつけて走ります'), { t: 'curbstop' }];
  },
  // 進路変更: onto the longest stretch of a road with two lanes each way near the test centre, by a left turn; over to
  // the right-hand lane and back, then off it to the left
  lanes() {
    const [gx, gz] = G.testCenter ? G.testCenter.gate : [0, 0], dist = l => hyp(midPt(l).x - gx, midPt(l).z - gz);
    const multi = net.lanes.filter(l => !l.e.course && l.n >= 2 && l.k === l.n - 1 && l.len >= 280 && inMap(midPt(l))).sort((a, b) => dist(a) - dist(b));
    for (const M of multi) {
      const f = net.conns.filter(c => c.turn === 'L' && c.to === M && !c.from.e.course && c.from.len >= 50 && c.from.e.rank >= 2 && c.from.n === 1 && c.from.e.name !== M.e.name).sort((a, b) => b.from.len - a.from.len)[0];
      if (!f) continue;
      // further along the road: the first street off it to the left (two junctions at most)
      let el = M, off = null;
      for (let k = 0; k < 3 && !off; k++) { off = el.next.find(c => c.turn === 'L' && c.to.n === 1 && c.to.len >= 60 && !c.to.e.course); if (!off) { const s = el.next.find(c => c.turn === 'S' && c.to.n >= 2); if (!s) break; el = s.to; } }
      if (!off) continue;
      startOn(f.from, Math.max(4, f.from.len - 45));
      return [{ t: 'start' }, drive(M, '次の交差点を左折して、片側2車線の道路に入ります'),
        { t: 'lane', want: 'R', say: '右の車線に移ります。ミラーで後ろを見て、右の合図。3秒たったら右後方を目で確かめて、ゆっくり移りましょう' },
        { t: 'lane', want: 'L', say: '左の車線に戻ります。左の合図を出して3秒、左後方を目で確かめてから移ります' },
        drive(off.to, 'この先の交差点を左折します'), { t: 'curbstop' }];
    }
    return null;
  },
  // 交差点の通行: a right turn at the nearest junction with signals that has traffic coming the other way, then a left
  // turn at the next one with signals
  junctions() {
    const s0 = P.spawnLane, r = sigTurn(s0, 'R'); if (!r) return null;
    const l = sigTurn(r.to, 'L', 60, 800) || sigTurn(r.to, 'L', 20, 1200);
    const steps = [{ t: 'start' }, drive(r.from, '信号のある交差点へ向かいます'), drive(r.to, '次の信号の交差点を右折します。対向車が来ないのを確かめてから曲がりましょう')];
    if (l) steps.push(drive(l.from), drive(l.to, '次の信号の交差点を左折します。左後方の巻き込み確認を'));
    steps.push({ t: 'curbstop' });
    return steps;
  },
  // 歩行者の保護: two crosswalks without signals at the end of a straight street, someone waiting at each (main
  // road crossings near the test centre first)
  walkers(S) {
    const [gx, gz] = G.testCenter ? G.testCenter.gate : [0, 0];
    const ok = l => !l.e.course && l.k === l.n - 1 && l.end && l.end.cross && !l.to.sig && l.e.rank >= 2 && l.e.rank <= 4 && l.len >= 60 && inMap(midPt(l)) && straightish(l, l.len - 55, l.len - 1) && l.next.some(c => c.turn === 'S' && c.to.len >= 25);
    const all = net.lanes.filter(ok).sort((a, b) => hyp(midPt(a).x - gx, midPt(a).z - gz) - hyp(midPt(b).x - gx, midPt(b).z - gz));
    const A = all[0]; if (!A) return null;
    const goA = A.next.find(c => c.turn === 'S' && c.to.len >= 25).to;
    const B = all.slice(1).find(l => l.e !== A.e && hyp(midPt(l).x - midPt(A).x, midPt(l).z - midPt(A).z) > 120 && net.route(goA, l));
    startOn(A, Math.max(4, A.len - 58));
    const steps = [{ t: 'start' }, drive(goA, 'この先に信号のない横断歩道があります。渡ろうとしている人がいたら、手前で止まって先に渡ってもらいます')];
    S.xlanes = [A];
    if (B) { const goB = B.next.find(c => c.turn === 'S' && c.to.len >= 25).to; steps.push(drive(B, '次の横断歩道へ向かいます'), drive(goB)); S.xlanes.push(B); }
    steps.push({ t: 'curbstop' });
    return steps;
  },
  // 路端への停車と発進: twice told to pull in at the left kerb and to pull away again, then a stop at the end
  stops() {
    const s0 = P.spawnLane, two = e => e.rank >= 2 && e.rank <= 4 && !e.oneway;
    const a = pickLane(two, 140, 380, s0, { minLen: 120 }), b = a && pickLane(two, 200, 450, a, { minLen: 120, avoid: [midPt(s0)] });
    if (!b) return null;
    return [{ t: 'start' }, drive(a, '案内に従って走ります'), { t: 'pullover' }, { t: 'go' }, drive(b), { t: 'pullover' }, { t: 'go' }, { t: 'curbstop' }];
  },
  // 自主経路設定: a named place 500-900 m off; only it is shown, the way is the driver's own
  self() {
    const s0 = P.spawnLane, o = midPt(s0), cands = [];
    for (const ln of net.lanes) {
      const e = ln.e; if (e.course || ln.k !== ln.n - 1 || ln.len < 60 || e.oneway || e.rank < 2 || e.rank > 5) continue;
      const p = midPt(ln), d = hyp(p.x - o.x, p.z - o.z); if (d < 500 || d > 900 || !inMap(p)) continue;
      const name = placeName(p); if (name) cands.push([Math.abs(d - 700), ln, name]);
    }
    cands.sort((a, b) => a[0] - b[0]);
    const c = cands.find(([, ln]) => net.route(s0, ln)); if (!c) return null;
    return [{ t: 'start' }, { t: 'self', to: c[1], name: c[2] }, { t: 'curbstop' }];
  }
};
// the road exams: about 4.2 km of waypoints round the test centre (one stop at the kerb and away again on the second
// leg), back toward the test centre (卒業検定: by the driver's own way, 自主経路設定), then onto the course for the bay
// the examiner names and the 発着点. 本免 keeps one fixed course; 卒業検定 varies its way
function examRoad(self, fixed) {
  const s0 = P.spawnLane, steps = [{ t: 'start' }], seen = [midPt(s0)];
  let cur = s0, total = 0;
  for (let n = 0; n < 14 && total < (self ? 3900 : 4600); n++) {
    const nx = pickLane(e => e.rank >= 2, 320, 720, cur, { avoid: seen, minLen: 70, jitter: fixed ? null : () => Math.random() * 160 });
    if (!nx) break;
    total += routeLen(net.route(cur, nx)); seen.push(midPt(nx));
    steps.push(drive(nx, n === 0 ? '出発したら、指示に従って走ります' : null));
    if (n === 1) steps.push({ t: 'pullover' }, { t: 'go' });
    cur = nx;
  }
  const back = gateLane(cur);
  if (back && self) { const p = midPt(back); steps.push({ t: 'self', to: back, name: '運転免許試験場の前', x: p.x, z: p.z }); }
  else if (back) steps.push(drive(back, 'では、試験場へ戻ります'));
  const task = Math.random() < 0.5 ? 'garage' : 'park';
  steps.push({ t: 'course', task }, { t: task }, drive(tgt(task === 'garage' ? 20 : 80, 35, 'E')), drive(tgt(LU, 20, 'N')), drive(tgt(20, -LV, 'W')), drive(tgt(-LU, 20, 'S')), drive(tgt(-80, LV, 'E')), { t: 'stopbox' });
  return steps;
}
ROAD.grad = () => examRoad(true, false);
ROAD.honmen = () => examRoad(false, true);

// ---- session
let S = null;
// in an exam the words on screen are the examiner's
const say = (text, urgent) => { G.say(text, urgent); if (S) { S.say = (S.exam ? '試験官：' : '') + text; S.saySeq = (S.saySeq || 0) + 1; } };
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
// each task of a stage as it is done (or not): what it was, done or not (null: not counted, through no fault), and
// the measure that goes with it. The result lists them; an exam keeps them with its record
const check = G.check = (name, ok, note = '') => { if (S && !S.finalizedAt) { (S.checks = S.checks || []).push({ name, ok, note, t: +S.t.toFixed(1) }); G.track('objective', { id: S.st.id, name, ok }); } };
let runSeq = 0;   // (each try its own number: a late timer or a fade from an earlier one can tell it is not its own)
// headless checks drive stages by themselves (#shot=): nothing they do is kept, unless &save=1 asks for it
G.devRun = G.dev && !/[#&]save=1/.test(location.hash);
G.stageById = id => STAGES.find(s => s.id === id);
G.startStage = (id, opts = {}) => {
  const st = G.stageById(id);
  if (st) G.track('stage_start', { id, car: P.id, demo: !!opts.demo, drill: !!opts.drill, guide: G.settings.guide, quality: G.settings.quality });
  G.LOT.leave();   // a parking result still to come belongs to the stage being left
  if (G.proc) G.proc.stop();   // (getting in or out of a stage left halfway)
  P.engineOff = false; P.exBrake = false;
  S = { st, opts, kind: st.kind, exam: !!st.exam, practice: !st.exam, score: 100, log: [], trail: [], t: 0, i: 0, steps: [], over: false, say: '', announced: new Set(), depart: true, kiri: 0, task: null, lookLx: { l: 0, r: 0 },
    runId: ++runSeq, arrived: 0, missed: [], stop: '', complete: false, finalizedAt: 0, startedAt: Date.now() };
  // lessons coach by voice on the first tries, until the lesson has gone well (★3) or been driven three times
  S.lesson = st.kind === 'lesson'; S.coach = S.lesson && !opts.demo && starsOf(st.id) < 3 && (progress.tries[st.id] || 0) < 3; S.coached = new Set();
  if ((st.id === 'c3' || st.id === 'c4') && !opts.demo) S.guideLevel = [2, 1, 0][Math.min(2, progress.tries[st.id] || 0)];
  S.rec = []; S.recT = 0; clearMarks();
  const time = opts.time || st.time || 'day', weather = opts.weather || st.weather || 'clear';
  G.env.set(time, weather);
  S.free = st.kind === 'free';
  G.hazard.enabled = st.where === 'road' && !st.scene;
  G.hazard.active = null; G.hazard.next = 40 + Math.random() * 40; G.hazard.manual = false;
  if (G.quiz) G.quiz.close();
  if (G.sceneReset) G.sceneReset();
  if (st.where === 'lot') {
    S.depart = false; G.LOT.enter(opts.side, opts);
    // (the straight-in start and the 柱 layout say what they are)
    if(opts.approach || opts.layout==='L'){
      const side=G.LOT.side==='R'?'右':'左';
      say((opts.approach?'まず約'+opts.approach+'mまっすぐ下がり、':'')+side+'にハンドルを切って、緑の枠にバックで入れましょう。'+(opts.layout==='pole'?'左の柱に注意。':''),true);
      G.onStageStart?.(S);return S;
    }
    if (opts.layout === 'pole') { say(`柱のある枠の練習です。${G.LOT.LAYOUTS.pole.way}`, true); G.onStageStart && G.onStageStart(S); return S; }
    G.onStageStart && G.onStageStart(S);
    say(opts.aligned ? 'まっすぐバックで駐車する練習です。緑の枠はすぐ後ろ、車の向きも合わせてあります。ブレーキを踏んだままRに入れ、ハンドルはまっすぐのまま、ブレーキをゆるめてゆっくり下がります'
      : 'スーパーでバック駐車の練習です。右側の緑の空き枠に、バックで入れてみましょう。ブレーキを踏んだままRに入れます', true);
    return S;
  }
  if (id === 'free' && opts.cruise) {
    S.cruise = true; S.steps = []; S.depart = false;
    G.hazard.enabled = false;
    G.drive.start(S, opts);
    return S;
  }
  if (st.where === 'course') G.spawnCourse(); else G.spawn();
  // (a stage whose tasks could not be laid out here, no suitable street found, drives as a plain start and stop: that
  // is not the lesson, so it ends without ★ or a pass, as an environment problem rather than the driver's)
  const plain = () => { S.planFail = true; return [{ t: 'start' }, { t: 'curbstop' }]; };
  const build = () => st.scene ? G.SCENES[st.scene].setup(S) : st.plan === 'hazards' ? G.HZT.plan(S) : ROAD[st.plan] ? ROAD[st.plan](S) : st.plan ? PLANS[st.plan]() : [];
  let steps = build();
  // (and before that, the same lesson from other kerbs near the test centre: the next three streets the car could
  // start from)
  for (let k = 1; !steps && k <= 3 && st.where !== 'course' && !st.scene; k++) { G.spawn(k); steps = build(); }
  S.steps = steps || plain();
  if (S.planFail) S.missed.push({ t: 'この場所では課題を用意できませんでした', tip: 'もう一度はじめると、別の場所で課題が用意されます', env: true });
  // crosswalks where someone waits to cross: the course's one (xped), or those a road plan names
  if (st.xped) S.xlanes = [cwLane()];
  // an exam goes from getting in to getting out (exam.js), with the car's engine off to begin with
  if (st.proc) S.steps = [{ t: 'board' }, ...S.steps, { t: 'alight' }];
  if (st.kind === 'tutorial') S.depart = false;   // (the first drive teaches the controls, not the departure checks yet)
  for (const m of S.steps) if (m.t === 'mark') m.line = markLine(m.u);
  // ここから練習: the lesson again from the start of the step a mistake came in, at the place the car was then (a
  // similar moment: the traffic is not the same). It is practice of that part only, and nothing of it is kept.
  // (はじめての運転's stop again is judged as the first drive is: the departure checks are not taught there yet)
  if (opts.drill && S.steps[opts.drill.i] && opts.drill.at) {
    const [x, z, yaw] = opts.drill.at; S.i = opts.drill.i; S.drill = true; S.depart = st.kind !== 'tutorial'; S.needStartSig = false;
    // (間違えた所だけ: each such place up to the end of its own step, then on to the next one)
    if (opts.drill.to != null) { S.drillTo = opts.drill.to; S.drillQ = (opts.drill.queue || []).slice(); }
    if (S.steps[0] && S.steps[0].t === 'board') S.steps.splice(0, S.i), S.i = 0;
    G.spawnAt(x, z, yaw);
  }
  const first = S.steps[0];
  if (first && first.at && !S.drill) { const [x, z] = F.W(first.at[0], first.at[1]); G.spawnAt(x, z, G.face(1, 0)); }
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
  if (!S || S.cruise || (S.exam && S.over)) return 0;   // (once a test is stopped, nothing more is judged)
  const area = areaOf(S), pts = S.exam ? (extra.p ?? penPts(key, area)) : 0;
  S.score = Math.max(0, S.score - pts);
  if (S.st.where !== 'lot') clipAt(S.t);
  S.log.push({ key, t: d.t, tip: d.tip || '', p: pts, big: !!d.fatal, area, step: S.i, time: S.t, x: P.x, z: P.z, where: extra.where ?? placeOf(P.x, P.z), ...(extra.actor ? { actor: extra.actor, until: +S.t.toFixed(1) } : {}), ...(extra.cause ? { cause: extra.cause } : {}) });
  if ((S.exam || S.opts?.chapter) && d.fatal && !S.over) { const s0 = S; setTimeout(() => { if (S === s0) G.finishStage('fail', d.t); }, 900); S.over = true; S.stop = d.t; say(`${S.opts?.chapter ? 'チャレンジ中止' : S.st.stopWord || '検定中止'}。${d.t}`, true); }
  // 減点超過: once the points lost rule out a pass (under 70), the test stops there
  else if (S.exam && pts && S.score < 70 && !S.over) G.pen('over70', { where: '' });
  return pts;
};
// ---- the result of a try, worked out in one place: the report, what is kept and what is suggested next all read it.
// interrupted: left before reaching anything (nothing is kept); needsPractice: driven, but a goal was not met or
// something serious happened (only the try is counted, the best ★ so far stays); cleared; examPass; examFail
G.sessionResult = (s, result) => {
  const st = s.st, severe = s.log.filter(l => l.big), lot = st.where === 'lot' || s.inLot ? G.LOT.stats : null;
  let outcome;
  if (s.exam) outcome = result === 'quit' || s.planFail ? 'interrupted' : result === 'done' && s.score >= 70 ? 'examPass' : 'examFail';
  // the drives to a destination: done once arrived there (the green box, stopped and held)
  else if (st.kind === 'free') outcome = !s.arrived ? 'interrupted' : severe.length ? 'needsPractice' : 'cleared';
  // the car park: done once a try ends parked in the bay (a touch, nose first or the wrong bay are tries, not that)
  else if (st.where === 'lot') outcome = !lot.tries ? 'interrupted' : lot.parked ? 'cleared' : 'needsPractice';
  // to the supermarket: arriving is kept as a trip, but only a try parked in its bay finishes it
  else if (st.scene === 'market') outcome = !s.inLot ? 'interrupted' : lot.parked && !severe.length ? 'cleared' : 'needsPractice';
  else outcome = result !== 'done' ? 'interrupted' : severe.length || s.missed.length ? 'needsPractice' : 'cleared';
  return { outcome, severe: severe.length > 0, missed: s.missed.slice(), arrived: st.scene === 'market' ? (s.inLot ? 1 : 0) : s.arrived || 0, parked: lot ? lot.parked : 0, tries: lot ? lot.tries : 0 };
};
G.finishStage = (result, why) => {
  // one result a try: a timer still to come, a second press or the stop after a serious mistake add nothing
  if (!S || S.finalizedAt) return;
  // a test stopped by a serious mistake ends as that stop, whatever else asked to end it in the moment after
  if (S.exam && S.stop) { result = 'fail'; why = S.stop; }
  // (everything done and the last words said: leaving in the moment before the card counts as finishing)
  else if (result === 'quit' && S.complete) result = 'done';
  S.finalizedAt = Date.now(); S.over = true; S.result = result; S.why = why || ''; G.LOT.leave();
  if (S.cruise) { G.drive.end(S); return; }
  if (G.proc && G.proc.on) G.proc.stop();
  if (G.demo && G.demo.on) { G.demo.done(S, result); return; }   // お手本 ends: back to the lesson card (nothing kept)
  const r = S.outcome = G.sessionResult(S, result), id = S.st.id, keep = !G.devRun && !S.drill;
  G.track('result', { id, result, outcome: r.outcome, score: S.score, stars: S.stars, why: S.why, first: (S.log.find(l => l.p || l.big) || {}).key || '' });
  // a drive about town left before it ever moved: back to the menu quietly, no result to read
  if (S.st.kind === 'free' && r.outcome === 'interrupted' && !S.rec.some(q => Math.abs(q[4]) > 0.5)) { G.ui.menu(); return; }
  // (a test with a result, even one stopped in its first seconds, has used its ticket; a result, even a test left
  // halfway, closes it)
  if (S.exam) { if (r.outcome !== 'interrupted' && !G.devRun) G.shop.takeTicket(S); G.shop.endRun(S); }
  const passed = r.outcome === 'cleared' || r.outcome === 'examPass';
  if (S.lesson) {
    S.stars = r.outcome === 'cleared' ? starsFor(S) : 0; S.examPts = examPts(S);
    if (keep) {
      if (r.outcome !== 'interrupted') progress.tries[id] = (progress.tries[id] || 0) + 1;
      if (S.stars > (progress.stars[id] || 0)) progress.stars[id] = S.stars;
      if (result === 'done') { const keys = [...new Set(S.log.filter(l => PEN[l.key] && PEN[l.key].p).map(l => l.key))]; if (keys.length) progress.weak[id] = { t: Date.now(), keys }; else delete progress.weak[id]; }
    }
  }
  // はじめての運転: its controls done are the lesson done (the next one opens); a task in it not passed (the stop at the
  // line) is kept as a weak point, to be offered again, until a try passes it
  if (S.st.kind === 'tutorial' && keep && result === 'done') {
    const keys = [...new Set(S.log.filter(l => PEN[l.key] && PEN[l.key].p).map(l => l.key))];
    if ((S.checks || []).some(c => c.ok === false) && keys.length) progress.weak[id] = { t: Date.now(), keys }; else delete progress.weak[id];
  }
  // (its stop alone again, passed: that stop is no longer a weak point. Only that: a drill keeps nothing else, no other
  // weak point, record or achievement)
  else if (S.st.kind === 'tutorial' && S.drill && !G.devRun && result === 'done' && progress.weak[id] && (S.checks || []).some(c => c.ok && /白い線/.test(c.name))) {
    const w = progress.weak[id]; w.keys = w.keys.filter(k => k !== 'markover');
    if (!w.keys.length) delete progress.weak[id];
    S.weakDone = true; S.unsaved = !saveProgress();
  }
  // the second stage's own measures (I04): on 路上の走り方 how steadily the car kept to its lane and how soon it eased
  // off for the car in front
  if (id === 'd1' && r.outcome !== 'interrupted') {
    const notes = S.notes = S.notes || [], w = S.wob, rx = S.leadRx || [];
    if (w && w.n > 90) { const mean = w.s / w.n, sd = Math.sqrt(Math.max(0, w.ss / w.n - mean * mean)); notes.push({ t: '車線の中の位置', tip: `まっすぐな所では、車線の中心から平均${Math.abs(mean).toFixed(2)}mずれて、ふらつきは±${sd.toFixed(2)}mでした。${sd < 0.3 && Math.abs(mean) < 0.4 ? '安定して真ん中を走れています' : '少し先の車線の真ん中を見て、ハンドルを小さく動かすと安定します'}` }); }
    if (rx.length) { const avg = rx.reduce((a, q) => a + q.rt, 0) / rx.length; notes.push({ t: '前の車が減速したとき', tip: `${rx.length}回、平均${avg.toFixed(1)}秒でアクセルを離しました（いちばん近づいた車間 約${Math.round(Math.min(...rx.map(q => q.gap)))}m）。${avg <= 1.2 ? '早めに反応できています' : '前の車のブレーキランプが点いたら、すぐアクセルを離します'}` }); }
  }
  // the drives about town: each condition's own measure, and the last drive in the same car and condition to compare
  if (S.st.kind === 'free' && r.outcome !== 'interrupted') {
    const notes = S.notes = S.notes || [];
    if (id === 'r2') notes.push({ t: '夕暮れの信号', tip: S.log.some(l => l.key === 'red' || l.key === 'yellow') ? '信号の見落としがありました。逆光の時間は、交差点の手前で信号の色を必ず確かめます' : '信号の見落としはありませんでした' });
    if (id === 'r3') notes.push({ t: '夜の住宅街の速さ', tip: S.nightFast > 2 ? `住宅街で30km/hを超えていた時間が約${Math.round(S.nightFast)}秒ありました。ライトの届く範囲で止まれる速さに落とします` : '住宅街では、ライトの届く範囲で止まれる速さで走れました' });
    if (id === 'r4') notes.push({ t: '雨の日の車間', tip: S.rainGap ? `前の車にいちばん近づいたのは約${Math.round(S.rainGap.d)}m（${Math.round(S.rainGap.kmh)}km/h）。雨の日は晴れの日（速度−15m）より広くとります` : '前の車について走る場面はありませんでした' });
    const key = `${id}|${P.id}`, dv = progress.drives = progress.drives || {}, prev = dv[key], issues = new Set(S.log.map(l => l.key)).size;
    if (prev) notes.push({ t: '前回との比べ（同じ車・同じ条件）', tip: `見直す点 ${prev.issues}件 → 今回 ${issues}件・到着 ${prev.arr}回 → ${r.arrived}回` });
    if (keep) dv[key] = { issues, arr: r.arrived, t: Date.now() };
  }
  if (keep) {
    // (自由運転 keeps only its trips: it is not something to finish; the straight-in parking is its own step)
    const aligned = S.st.where === 'lot' && G.LOT.aligned;
    if (passed && id !== 'free' && !aligned) progress[id] = S.exam ? Math.max(+progress[id] || 0, S.score) : 1;
    // (for the next suggestion: how the last real try went; a stage played clears its passed-over count)
    if (r.outcome !== 'interrupted' && S.st.where !== 'lot') {
      const tk = `${id}|${P.id}`, tr = progress.trails = progress.trails || {}, pts = []; S.prevTrail = tr[tk];
      for (const p of S.trail) { if (!p) { pts.push(null); continue; } const l = pts[pts.length - 1]; if (!l || Math.hypot(l[0] - p[0], l[1] - p[1]) >= 10) pts.push([Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]); }
      tr[tk] = pts.slice(0, 400);
    }
    if (r.outcome !== 'interrupted') { S.grew = grow(S, r); if (S.lesson && progress.weak[id]) (progress.weakSeen = progress.weakSeen || {})[id] = progress.weak[id]; }
    if (r.outcome !== 'interrupted') { progress.lastRun = { id, oc: r.outcome, severe: r.severe, t: Date.now() }; delete progress.recNo[id]; progress.runs = progress.runs || {}; progress.runs[id] = (progress.runs[id] || 0) + 1; }
    // the drives with somewhere to get to: the tries that got there, and how many arrivals
    if ((S.st.kind === 'free' || S.st.scene === 'market') && r.arrived) { const t = progress.trips[id] = progress.trips[id] || { runs: 0, arr: 0 }; t.runs++; t.arr += r.arrived; t.last = Date.now(); }
    // an exam's record (the last twenty, a run given up from the menu not among them): for the score sheet and the
    // card before the next try
    if (S.exam && r.outcome !== 'interrupted') {
      const h = progress.exams[id] = progress.exams[id] || [];
      h.push({ t: Date.now(), score: S.score, pass: passed, stop: result === 'fail', keys: S.log.filter(l => l.p || l.big).map(l => l.key), v: G.VERSION || '', car: P.id, assist: !!SET0().hints, checks: (S.checks || []).map(c => [c.name, c.ok]), km: driveKm(S), plan: S.steps.map(x => x.t[0]).join('') });
      if (h.length > 20) h.splice(0, h.length - 20);
    }
    S.unsaved = !saveProgress();
  }
  if (S.opts && S.opts.chapter) G.career.finish(S);
  G.showReport && G.showReport(S, passed);
};

// ---- around each mistake, a clip: who else was there (people, bicycles, cars within 40 m) from 7 s before to 3 s
// after, twice a second, kept with the try for its replay (clips that overlap are one). The drive's own record stays
// at ten poses a second near the mistakes and thins to two a second elsewhere once it is 20 s old, so a long drive
// keeps a bounded record
const RING = 12, NEAR = 40;
function clipTick(dt) {
  S.ringT = (S.ringT || 0) + dt; if (S.ringT < 0.5) return; S.ringT = 0;
  const who = [], add = (list, kind) => { for (const o of list || []) if (o && Math.abs(o.x - P.x) < NEAR && Math.abs(o.z - P.z) < NEAR) who.push([kind, +o.x.toFixed(1), +o.z.toFixed(1)]); };
  add(G.peds, 'p'); add(G.bikes, 'b'); add(G.npcs, 'c');
  const fr = [+S.t.toFixed(1), who], ring = S.ring = S.ring || [];
  ring.push(fr); while (ring.length && ring[0][0] < S.t - RING) ring.shift();
  const open = S.clips && S.clips[S.clips.length - 1]; if (open && S.t <= open.t1) open.frames.push(fr);
  // (thinning: every 30 s, what is over 20 s old and outside every clip)
  if (S.t - (S.thinT || 0) > 30) {
    const until = S.t - 20, keepT = t => (S.clips || []).some(c => t >= c.t0 - 1 && t <= c.t1 + 1);
    let n = 0; S.rec = S.rec.filter(r => r[0] < (S.thinT || 0) || r[0] >= until || keepT(r[0]) || (n++ % 5 === 0));
    S.thinT = until;
  }
}
G.clipAt = t => S && clipAt(t);
function clipAt(t) {
  const c = S.clips = S.clips || [], last = c[c.length - 1];
  if (last && t - 7 <= last.t1) { last.t1 = t + 3; return; }
  c.push({ t0: +(t - 7).toFixed(1), t1: +(t + 3).toFixed(1), frames: (S.ring || []).filter(f => f[0] >= t - 7).slice() });
}
// (路上の走り方, the launch review's I04: where in its lane the car keeps on the straight stretches, and how soon the
// driver eases off when the car in front slows down while they are on the accelerator)
function d1Measure(la) {
  const ln = la.lane, u = la.loc.u, o = Math.abs(u - ln.u) < Math.abs(u + ln.u) ? u - ln.u : -(u + ln.u);
  if (P.v > 5 && !P.blink && la.s > 10 && la.s < ln.len - 15 && Math.abs(o) < 1.5) { const w = S.wob = S.wob || { n: 0, s: 0, ss: 0 }; w.n++; w.s += o; w.ss += o * o; }
  const rs = G.debug && G.debug.st, lead = rs && rs.lead;
  if (lead && !S.leadEv && S.t > (S.leadCool || 0) && (lead.acc ?? 0) < -2.5 && lead.v > 2 && rs.gapAhead < 40 && P.thr > 0.1) S.leadEv = { t: S.t, gap: rs.gapAhead };
  const e = S.leadEv; if (!e) return;
  e.gap = Math.min(e.gap, rs.gapAhead);
  if (P.thr < 0.05 || P.brk > 0.1) { (S.leadRx = S.leadRx || []).push({ rt: +(S.t - e.t).toFixed(2), gap: e.gap }); S.leadEv = null; S.leadCool = S.t + 6; }
  else if (S.t - e.t > 4) { (S.leadRx = S.leadRx || []).push({ rt: 4, gap: e.gap }); S.leadEv = null; S.leadCool = S.t + 6; }
}
// ---- per-frame examiner logic
const curLane = () => { const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), la = net.laneAt(P.x, P.z, fx, fz); return la && la.lane && P.loc && P.loc.kind === 'road' ? la : null; };
const inBox = (box, tol) => { const [x0, z0, x1, z1] = box; return G.footprint().every(([x, z]) => x > x0 - tol && x < x1 + tol && z > z0 - tol && z < z1 + tol); };
// (自主経路設定: the way is worked out all the same, for the お手本, but not shown)
G.modeRoute = () => S && !S.self ? S.route : null;
// 自主経路設定: named places between the car and the place it is driving to, as landmarks to pick on the map (up to
// four, 150 m apart at least, none making the way more than about half as long again), and the pick itself. A
// landmark's street counts either way along it: the side that makes the shorter way is the one aimed for
G.inSelf = () => !!S && !!S.self && !S.finalizedAt && !S.exam;   // (not in 卒業検定: there the way is learned beforehand)
G.viaPlaces = () => {
  const step = S && S.steps[S.i]; if (!step || step.t !== 'self') return [];
  const g = midPt(step.to), D = hyp(g.x - P.x, g.z - P.z), out = [], la = curLane(), from = la ? la.lane : P.spawnLane;
  const direct = from && routeFrom(from, step.to); if (!direct) return [];
  // (the cheaper side of a street to pass along, there and on to the place)
  const best = e => { let b = null; for (const l of [e.lanesF[e.lanesF.length - 1], e.lanesB[e.lanesB.length - 1]]) { if (!l) continue; const r1 = routeFrom(from, l), r2 = r1 && net.route(l, step.to); if (r2 && (!b || r1.cost + r2.cost < b.cost)) b = { l, cost: r1.cost + r2.cost }; } return b; };
  const cands = net.lanes.filter(l => !l.e.course && l.k === l.n - 1 && l.len >= 50 && l.e.rank >= 2 && l.e.rank <= 5 && l.e !== step.to.e && inMap(midPt(l))).map(l => { const p = midPt(l), a = hyp(p.x - P.x, p.z - P.z), b = hyp(p.x - g.x, p.z - g.z); return { l, p, a, b }; })
    .filter(c => c.a > 120 && c.b > 150 && c.b < D && c.a + c.b < D * 1.5).sort((x, y) => (x.a + x.b) - (y.a + y.b));
  for (const c of cands) {
    if (out.length >= 4) break;
    const name = placeName(c.p); if (!name || name === step.name || out.some(o => o.name === name || hyp(o.x - c.p.x, o.z - c.p.z) < 150)) continue;
    const b = best(c.l.e); if (!b || b.cost > direct.cost * 1.6 + 60) continue;
    out.push({ ln: b.l, name, x: c.p.x, z: c.p.z });
  }
  return out;
};
G.viaGoal = () => { const step = S && S.steps[S.i]; return step && step.t === 'self' ? { x: midPt(step.to).x, z: midPt(step.to).z, name: step.name } : null; };
G.setVia = o => {
  if (!S || !S.task) return;
  S.task.via = o; const p = G.polyAt(o.ln.pts, o.ln.cum, o.ln.len / 2); S.goal = { x: p.x, z: p.z, dx: p.dx, dz: p.dz, name: o.name };
  say(`目印「${o.name}」に旗を立てました。そこまでの道順は自由です`, true);
};
G.modeGoal = () => S && S.goal;
G.inLotStage = () => !!S && (S.st.where === 'lot' || !!S.inLot);
// the room between the car's left side and the street's left edge
const leftRoom = la => { const e = la.lane.e, u = la.loc.u * (la.lane.dir > 0 ? 1 : -1); return e.W / 2 - u - P.W / 2; };
G.modeUpdate = dt => {
  if (!S || S.over) return;
  S.t += dt;
  // (an exam's try counts against today's tickets from the first thing the driver does in it: a step of getting in
  // (exam.js), a pedal, the lever, the wheel, an indicator, a look. A try left before that costs nothing: shop.js)
  if (S.exam && !S.ticket && !(G.demo && G.demo.on)) {
    if (S.gear0 == null) S.gear0 = P.gear;
    if (!S.acted && (P.thr > 0.02 || P.brk > 0.02 || P.gear !== S.gear0 || Math.abs(P.steer) > 0.05 || P.blink || P.hazard || Math.abs(P.v) > 0.2 || G.time - Math.max(G.looks.left, G.looks.right) < 0.5)) S.acted = true;
    if (S.acted) G.shop.takeTicket(S);
  }
  if (S.st.where === 'lot' || S.inLot) { G.LOT.update(dt); return; }
  { const lt = S.trail[S.trail.length - 1]; if (!lt || hyp(P.x - lt[0], P.z - lt[1]) > 3) S.trail.push([P.x, P.z]); }
  // the replay's recording: ten poses a second
  clipTick(dt);
  if (S.lastI !== S.i) { S.lastI = S.i; (S.stepAt = S.stepAt || [])[S.i] = [+P.x.toFixed(2), +P.z.toFixed(2), +P.yaw.toFixed(3)]; }
  S.recT += dt; if (S.recT >= 0.1) { S.recT = 0; S.rec.push([+S.t.toFixed(2), +P.x.toFixed(2), +P.z.toFixed(2), +P.yaw.toFixed(3), +P.v.toFixed(2), P.blink, +P.steer.toFixed(2)]); }
  // departure check: right look and right indicator before pulling away from the kerb
  if (S.depart && Math.abs(P.v) < 0.05) S.waitAtKerb = true;
  if (S.depart && S.waitAtKerb && P.v > 0.9 && P.gear === 'D') {
    S.depart = false; S.waitAtKerb = false;
    const looked = G.time - G.looks.right <= 8, sig = S.needStartSig === false || P.blink === -1 || S.startSigSeen;
    if (!looked) G.pen('startcheck'); else G.good('startok', L('발진 확인 OK', '発進時の確認OK'));
    if (!sig) G.pen('startsig');
    check('発進（右後方の確認・合図）', looked && sig, [looked ? '' : '確認なし', sig ? '' : '合図なし'].filter(Boolean).join('・'));
  }
  if (S.depart && P.blink === -1) S.startSigSeen = true;
  if (S.st.proc && G.proc) G.proc.drive(S);   // (anything left undone before driving off)
  if (S.xlanes) crossPeds(S);
  if (S.st.scene && S.sc) G.SCENES[S.st.scene].update(S, dt);
  // 間違えた所だけ: past the end of this place's step, on to the next place (a fade), or the end
  if (S.drillTo != null && !S.drillMove && S.i >= S.drillTo) {
    const nx = S.drillQ.shift();
    if (!nx) { G.finishStage('done'); return; }
    S.drillMove = true; const s0 = S;
    G.fade(() => {
      if (G.mode.s !== s0 || s0.over) return;
      Object.assign(s0, { i: nx.i, drillTo: nx.i + 1, task: null, depart: s0.st.kind !== 'tutorial', waitAtKerb: true, startSigSeen: false, needStartSig: false, drillMove: false });
      s0.announced && s0.announced.clear(); s0.route = null;
      G.spawnAt(nx.at[0], nx.at[1], nx.at[2]); say(`次の間違えた所です。あと${s0.drillQ.length + 1}か所`, true);
    });
  }
  if (S.drillMove) return;
  const step = S.steps[S.i];
  if (!step) return;
  // getting in and getting out (exam.js): the car stands until the routine is done
  if (step.t === 'board' || step.t === 'alight') { if (G.proc) G.proc.update(S, step, dt); return; }
  const la = curLane();
  if (S.st.id === 'd1' && la) d1Measure(la);
  if (S.coach) coach(la);
  if (step.t === 'start') { S.i++; S.needStartSig = true; const nx = S.steps[S.i]; if (nx && nx.say && nx.t !== 'drive') say(nx.say); else if (nx && nx.say) setTimeout(() => S && S.steps[S.i] === nx && say(nx.say), 4000); return; }
  const next = () => { S.task = null; S.i++; const nx = S.steps[S.i]; if (nx && nx.say && nx.t !== 'pullover' && nx.t !== 'go') say(nx.say); };
  if (step.t === 'hzs') { G.HZT.update(S, step, dt); return; }
  if (step.t === 'lane') {
    // 進路変更 when told, on a road with two lanes or more each way (the rules judge the indicator: main.js)
    if (!S.task) { S.task = { t: 0 }; if (step.say) say(step.say); }
    S.task.t += dt;
    if (la && la.lane.n >= 2 && (step.want === 'R' ? la.lane.k === 0 : la.lane.k === la.lane.n - 1) && S.task.t > 1.5) { G.good('lcdone' + S.i, '進路変更できました'); const lc = S.lcLog && S.lcLog[S.lcLog.length - 1]; check('進路変更', true, lc ? `合図から${lc.sigT.toFixed(1)}秒${lc.looked ? '・後方確認あり' : '・後方確認なし'}` : ''); next(); }
    // (the wide road ran out first: waiting safely is no mistake. The same task once more on another road with two
    // lanes each way; if that one runs out as well, it was not done)
    else if (S.task.t > 50) {
      const M2 = !step.again && la && laneAgain(la.lane);
      if (M2) { S.steps.splice(S.i, 1, drive(M2, '安全に待てました。別の片側2車線の道で、もう一度進路変更をします'), Object.assign({}, step, { again: true })); S.task = null; say(S.steps[S.i].say, true); return; }
      S.missed.push({ t: '進路変更', tip: '片側2車線の道で、合図を出して3秒たってから隣の車線へ移ります。安全に待てたのは良いことです。もう一度はじめると、また出てきます' });
      // (never over to the right: no coming back to the left either, which the car would pass just by being there)
      const nx = S.steps[S.i + 1]; if (step.want === 'R' && nx && nx.t === 'lane' && nx.want === 'L') S.steps.splice(S.i + 1, 1);
      next();
    }
    return;
  }
  if (step.t === 'pullover') {
    // 路端への停車: pull in along the left edge and stop (the left indicator first)
    if (!S.task) { S.task = { sig: false, t: 0 }; say(step.say || (S.exam ? 'この先、左に寄せて止めてください' : 'この先、左の合図を出して、左端に寄せて止めましょう')); }
    if (P.blink === 1) S.task.sig = true;
    if (Math.abs(P.v) < 0.03 && la) {
      S.task.t += dt;
      if (S.task.t > 0.8 && leftRoom(la) < 1.1) {
        if (!S.task.sig) G.pen('stopsig'); G.good('pullok' + S.i, '停車できました');
        // (the stops at the kerb counted as pairs with the moving off again: how many are left)
        const all = S.steps.filter(x => x.t === 'pullover').length, done = S.steps.slice(0, S.i + 1).filter(x => x.t === 'pullover').length;
        check(`路端に停車（${done}回目）`, S.task.sig, S.task.sig ? '' : '合図なし'); if (!S.exam && all > 1) say(done < all ? `${done}回目の停車ができました。あと${all - done}回です` : '停車はこれで全部です', true);
        next();
      }
      else if (S.task.t > 1.5 && !S.task.told) { S.task.told = true; say(S.exam ? 'もう少し左に寄せて止めてください' : 'もう少し左端に寄せて止めましょう'); }
    } else S.task.t = 0;
    return;
  }
  if (step.t === 'go') {
    // and away again: the right indicator and a look over the right shoulder (judged as at the start)
    if (!S.task) { S.task = {}; Object.assign(S, { depart: true, waitAtKerb: true, startSigSeen: false, needStartSig: true }); say(S.exam ? 'はい、では発進してください' : '右の合図を出し、右後方を目で確かめてから発進しましょう'); }
    if (!S.depart) { const last = (S.checks || []).slice().reverse().find(c => c.name.startsWith('発進')); if (last) last.name = '再発進（右後方の確認・合図）'; next(); }
    return;
  }
  if (step.t === 'self') {
    // 自主経路設定: only the place is given (on the map, as a flag); the way is the driver's own, and a wrong turn costs
    // nothing. Arrived when on its street near it
    const goalS = step.to.len / 2;
    if (!S.task) {
      S.task = {}; S.self = true;
      const p = G.polyAt(step.to.pts, step.to.cum, goalS); S.goal = { x: p.x, z: p.z, dx: p.dx, dz: p.dz, name: step.name };
      say(`自主経路設定です。${step.name}まで、道は自分で選んで走ってください`, true);
    }
    // (a landmark on the way, picked on the map while stopped (I06): its flag first, then the place again; the way to
    // it is still the driver's own)
    const via = S.task.via, aim = via ? via.ln : step.to;
    if (la && (!S.route || routeIdx(S.route, la.lane) < 0 || S.routeTo !== aim)) { const r = routeFrom(la.lane, aim); if (r) { S.route = r; S.routeTo = aim; } }
    if (via && la && la.lane.e === via.ln.e && Math.abs(la.s - via.ln.len / 2) < 45) {
      S.task.via = null; const p = G.polyAt(step.to.pts, step.to.cum, goalS); S.goal = { x: p.x, z: p.z, dx: p.dx, dz: p.dz, name: step.name };
      say(`${via.name}を通りました。次は${step.name}へ向かいます`); return;
    }
    if (la && la.lane.e === step.to.e && la.lane.dir === step.to.dir && Math.abs(la.s - goalS) < 45) { S.self = false; S.goal = null; say(`${step.name}に着きました`); next(); return; }
    // (stopped and parked, the parking brake or P: the map, to pick the next landmark if wanted, once a stop)
    if (Math.abs(P.v) < 0.05 && (P.pbrake || P.gear === 'P') && !S.drill && !S.exam) { S.task.still = (S.task.still || 0) + dt; if (S.task.still > 1 && !S.task.offered && G.viaDlg && !G.demo.on) { S.task.offered = true; G.viaDlg(); } }
    else if (Math.abs(P.v) > 2) { S.task.still = 0; S.task.offered = false; }
    return;
  }
  if (step.t === 'course') {
    // the road exams' last part: back into the test centre (not marked, as the drive to the start of a test is not)
    // and the bay the examiner names
    if (!S.task) {
      S.task = { t: 0 }; say(`試験場のコースに戻ります。${step.task === 'garage' ? '方向変換' : '縦列駐車'}をします`, true);
      const s0 = S;
      G.fade(() => {
        if (S !== s0 || S.over) return;
        const [x, z] = F.W(step.task === 'garage' ? -78 : 12, 33.4); G.spawnAt(x, z, G.face(1, 0));
        Object.assign(P, { gear: 'D', pbrake: false }); S.inCourse = true; S.route = null; S.depart = false; S.trail.push(null); G.hazard.enabled = false;
        next();
      });
    }
    return;
  }
  if (step.t === 'mark') {
    // stop with the front of the car just before a white line: within 1.5 m of it and not over it
    if (!S.task) S.task = { max: 0, t: 0, over: false };
    const k = S.task, g = G.stopGap(step.line);
    k.max = Math.max(k.max, P.v * 3.6);
    if (g > 0 && !k.over) { k.over = true; G.pen('markover'); }
    if (P.v === 0 && (g > -1.5 || k.over)) {
      k.t += dt;
      if (k.t > 0.6) {
        S.stopCm = Math.round(-g * 100);
        if (!k.over) G.good('markok' + S.i, `ぴたり！ 線の${Math.max(0, Math.round(-g * 100))}cm手前で止まれました`);
        const over = g < 0.3 ? `線を約${Math.max(1, -S.stopCm)}cm越えた` : `線を約${Math.max(0.3, g).toFixed(1)}m越えた`;
        check('白い線の手前で止まる', !k.over, k.over ? over : `${Math.max(0, S.stopCm)}cm手前`);
        if (step.fast && k.max < 15) say('次はもう少し加速してから止まってみましょう');
        S.task = null; S.i++; const nx = S.steps[S.i]; if (nx && nx.say) say(nx.say); else if (nx && nx.t === 'curbstop') say('左の合図を出し、左に寄せて止まりましょう');
      }
    } else k.t = 0;
    if (Math.abs(P.v) < 0.05 && g <= -1.5 && g > -15 && k.max > 3 && !S.coached.has('short' + S.i)) { S.coached.add('short' + S.i); say('もう少し前へ。白い線の手前まで進んで止まります'); }
    return;
  }
  if (step.t === 'drive') {
    // (the supermarket lies off the map to the east: another street out that way gets there as well)
    if (step.east && la && la.lane !== step.to && la.lane.exit && !la.lane.next.length && !la.lane.e.course && G.polyAt(la.lane.pts, la.lane.cum, la.lane.len).x > G.HX - 40) {
      step.to = la.lane; if (S.sc) S.sc.ln = la.lane; S.route = [la.lane]; S.routeTo = la.lane; say('この道からもスーパーに行けます。このまま進みましょう');
    }
    if (la && (la.lane === step.to || (la.lane.e === step.to.e && la.lane.dir === step.to.dir)) && la.s > 4) { S.i++; S.announced.clear(); if (S.steps[S.i] && S.steps[S.i].say) say(S.steps[S.i].say); return; }
    // (a lane beside the way's own lane is still on it: changing lanes on a wide road is not leaving the way)
    if (la && (!S.route || routeIdx(S.route, la.lane) < 0 || S.routeTo !== step.to)) {
      let r = routeFrom(la.lane, step.to);
      // (a street with no way on to there, a dead end or one out of the map: back the other way, turned round safely)
      if (!r && (!S.route || routeIdx(S.route, la.lane) < 0)) {
        const op = (la.lane.dir > 0 ? la.lane.e.lanesB : la.lane.e.lanesF)[0], r2 = op && net.route(op, step.to);
        if (r2) { S.route = [la.lane].concat(r2); S.routeTo = step.to; say('この先からは戻れません。安全な所で向きを変えて、戻りましょう'); }
      }
      if (r) { if (S.route && S.routeTo === step.to && routeIdx(S.route, la.lane) < 0 && !S.free) { if (!S.exam && S.st.kind !== 'scene') G.pen('offroute'); say(S.exam ? L('지시한 길에서 벗어났어요. 감점은 없어요. 새 길로 안내할게요.', '指示した道から外れました。減点はありません。新しい道を案内します。') : L('지시한 길에서 벗어났어요. 새 길로 안내할게요.', '指示した道から外れました。新しい道を案内します。')); } S.route = r; S.routeTo = step.to; }
    }
    // the way goes on from the lane beside this one (a right turn from a wide road): over to it first
    if (la && S.route) {
      const w = S.route[routeIdx(S.route, la.lane)];
      if (w && w !== la.lane && !S.announced.has('lc' + w.id)) { S.announced.add('lc' + w.id); say(w.k < la.lane.k ? 'この先で右折します。早めに右の車線へ移りましょう' : '左の車線へ移りましょう'); }
    }
    // announce the next turn about 40 m ahead
    if (la && S.route) {
      const i = routeIdx(S.route, la.lane); let d = la.lane.len - la.s;
      for (let k = i; k >= 0 && k < S.route.length - 1 && d < 60; k++) {
        const c = net.connBetween(S.route[k], S.route[k + 1]); if (!c) break;
        if (c.turn !== 'S' && !S.announced.has(c.id) && d < 45) {
          S.announced.add(c.id);
          const nx = S.route[k + 1].e, what = nx.kind === 's' ? L('S자로 들어가요', 'S字に入ります') : nx.kind === 'crank' ? L('크랭크로 들어가요', 'クランクに入ります') : (S.route[k + 1].marks || []).some(m => m.line) ? 'その先に踏切があります' : '';
          const turn = c.turn === 'L' ? L('좌회전', '左折') : L('우회전', '右折');
          // (a way back only by turning round: said as that, never as a right turn)
          if (c.turn === 'U') say('次の交差点で向きを変えて戻ります。前後の安全を確かめて、ゆっくり転回しましょう');
          else say(L(`다음${c.J.sig ? ' 신호' : ''} 교차로를 ${turn}하세요${what ? '. ' + what : ''}`, `次の${c.J.sig ? '信号の' : ''}交差点を${turn}してください${what ? '。' + what : ''}`));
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
    // at the end of the street out to the supermarket: a stop at its entrance, then into its car park (the same car,
    // colour and weather; the pedals let go, so nothing carries over into the car park)
    if (la && la.lane === S.sc.ln && la.s > S.sc.ln.len - 25) {
      if (!S.task) { S.task = { t: 0 }; say('スーパーの入口です。左に寄せて、いったん止まりましょう', true); }
      if (Math.abs(P.v) < 0.1 || la.s > S.sc.ln.len - 6) {
        S.i++; S.task = null; say(L('마트에 도착했어요. 주차장으로 들어가요', 'スーパーに着きました。駐車場に入ります'), true);
        P.v = 0; G.letGo && G.letGo();
        G.fade(() => { S.inLot = true; S.depart = false; S.parkAttempt = `${S.runId}-1`; G.LOT.enter('R',{layout:S.opts?.marketBay}); say(L('초록색 빈 칸에 후진으로 넣고 P에 넣어요', '緑の空き枠にバックで入れて、Pに入れましょう')); });
      }
    }
    return;
  }
  if (step.t === 'accel') {
    // a straight given a speed (指示速度): reach about 40 km/h before a point on it (the east straight unless the step
    // names another: at [u, v], passed heading d)
    if (!S.task) { S.task = { max: 0 }; say(L('이 직선에서 40킬로까지 가속하세요', 'この直線で40キロまで加速してください')); }
    S.task.max = Math.max(S.task.max, P.v * 3.6);
    // (a car ahead holding the straight back is no fault of the driver's: that straight is not counted)
    if (G.debug && G.debug.st && G.debug.st.gapAhead < 25 && P.v > 2) S.task.blocked = true;
    const [x, z] = F.W(...(step.at || [LU, -30])), d = step.d || 'N';
    if (d === 'N' ? P.z < z : d === 'S' ? P.z > z : d === 'E' ? P.x > x : P.x < x) {
      if (S.task.max >= 34) { G.good('accelok', L('가속 OK', '加速OK')); check('指示速度（40km/h）まで加速', true, `最高${Math.round(S.task.max)}km/h`); }
      else if (S.task.blocked) { check('指示速度（40km/h）まで加速', null, '前の車がいたので数えません'); say('前の車がいたので、この加速は数えません'); }
      else { G.pen('accel'); check('指示速度（40km/h）まで加速', false, `最高${Math.round(S.task.max)}km/h`); }
      S.task = null; S.i++;
    }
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
        check(garage ? '車庫に入れる' : '縦列駐車で枠に入れる', true, k.rev > 1 ? `切り返し${k.rev - 1}回` : '切り返しなし');
        say(garage ? L('좋아요. 앞으로 나와서 왼쪽으로 가세요. 오른쪽 확인', 'いいですね。前に出て左へ。右の確認も') : L('좋아요. 오른쪽 깜빡이를 켜고, 뒤를 확인한 뒤 나가세요', 'いいですね。右の合図を出し、後方を確かめてから出ます'));
        S.depart = true; S.startSigSeen = false; S.needStartSig = !garage;
      }
    } else if (k.phase === 2 && !inBox(box, 1.2)) { check(garage ? '車庫から出る' : '枠から出る', true); S.task = null; S.i++; }
    return;
  }
  if (step.t === 'tut') {
    // the first drive: brake, D, the parking brake off, then let the brake up and creep. Each line waits for the
    // control it names, with no timer and no mistake for taking long
    const k = S.task || (S.task = { ph: 0, said: -1 }), touch = G.mobile;
    const PH = [
      { say: touch ? `${G.settings.lefty ? '左下' : '右下'}の BRK を押してみましょう。ブレーキです` : 'S キーを押してみましょう。ブレーキです', ok: () => P.brk > 0.3, good: 'ブレーキが踏めています' },
      { say: touch ? `ブレーキを押したまま、${G.settings.lefty ? '右' : '左'}のレバーを D へ` : 'ブレーキ（S）を押したまま、4 キーで D に入れます', ok: () => P.gear === 'D', good: 'D に入りました' },
      { say: touch ? '丸い P のボタンで、パーキングブレーキを戻します' : 'Space で、パーキングブレーキを戻します', ok: () => !P.pbrake, good: 'パーキングブレーキを戻しました' },
      { say: 'ブレーキをゆっくり離すと、車が少しずつ進みます。アクセルは使いません', ok: () => P.v > 0.6, good: '進みました' }
    ];
    if (k.said !== k.ph) { k.said = k.ph; say(PH[k.ph].say, true); }
    if (PH[k.ph].ok()) { G.good('tut' + k.ph, PH[k.ph].good); k.ph++; if (k.ph >= PH.length) next(); }
    return;
  }
  if (step.t === 'end') {
    // (a practice that ends where it stands: the last words, then its result)
    S.i++; S.complete = true; say(step.say || '練習終了です', true);
    const s0 = S; setTimeout(() => { if (S === s0) G.finishStage('done'); }, 1600);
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
      check(step.t === 'stopbox' ? '発着点に止める' : '左に寄せて止まる', S.task.sig, S.task.sig ? '' : '合図なし');
      S.i++; S.task = null;
      // (an exam ends once out of the car: the alighting step comes next)
      if (!(S.steps[S.i] && S.steps[S.i].t === 'alight')) {
        say(S.exam ? `${S.st.examName || '検定'}を終わります。お疲れさまでした。` : S.log.some(l => l.big) || S.missed.length ? '練習終了です。' : '練習終了です。よくできました。', true);
        S.complete = true; const s0 = S; setTimeout(() => { if (S === s0) G.finishStage('done'); }, 1200);
      }
    }
  }
};

// ---- 横断歩道の通過: someone waits at the kerb of a crosswalk without signals (the course's one before the 中央通り
// corner of the south straight, or those a road lesson names) from well before the car comes, and crosses once the
// car has stopped for them, or once it has gone by. Passing them waiting is 横断歩行者妨害 (the rules: main.js)
const cwLane = () => net.lanes.find(l => l.e.course && l.end && l.end.cross && !l.to.sig);
function crossPeds(S) {
  S.xp = S.xp || [];
  for (const ln of S.xlanes) if (ln && !S.xp.some(k => k.ln === ln)) S.xp.push({ ln, ped: null, done: false, on: false });   // (a scene may name one later)
  const la = curLane();
  for (const k of S.xp) {
    if (k.done) continue;
    const ln = k.ln, front = la && la.lane === ln ? la.s + P.len / 2 : null, cw = ln.e.mlen - 4.6;
    if (front !== null) k.on = true;
    if (!k.ped) {
      const end = G.polyAt(ln.pts, ln.cum, ln.len); if (hyp(end.x - P.x, end.z - P.z) > 110) continue;
      const p = G.peds.find(q => !q.kid && !q.dash && !q.cross && !S.xp.some(o => o.ped === q)); if (!p) continue;
      const e = ln.e, o = ln.end, sd = ln.dir > 0 ? 1 : -1;
      if (e.course) {
        // on the course: standing off the kerb on the car's left, facing across; gone from the course afterwards
        const atB = o.end === 'b', sm = atB ? e.mlen - 2.6 : 2.6, m = G.polyAt(e.mid, e.midCum, sm), [lx, lz] = G.leftOf(m.dx, m.dz), u = e.W / 2 + 0.8;
        const a = [m.x + lx * u * sd, m.z + lz * u * sd], b = [m.x - lx * u * sd, m.z - lz * u * sd];
        Object.assign(p, { e, sd, dir: atB ? 1 : -1, s: sm, x: a[0], z: a[1], v: 0, wps: [a, b], wi: 1, cross: { J: ln.to, o, sig: false, at: 0 }, crossing: false, dash: false, onRoad: false, hitT: 0, yaw: Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])) });
        p.after = () => { p.e = null; p.x = p.z = 1e5; p.hold = false; };
      } else G.pedWaitAt(p, e, sd, ln.to, o);   // (on a street: on the sidewalk, and walking on afterwards)
      p.hold = true; p.waitT = 1;
      k.ped = p; continue;
    }
    const p = k.ped;
    if (p.hold && (front === null ? k.on : front > cw || (Math.abs(P.v) < 0.3 && cw - front < 25 && !(G.proc && G.proc.on)))) p.hold = false;
    if (!p.wps || p.cross === null || p.cross.o !== ln.end) k.done = true;
  }
}

// ---- coaching on a lesson's first tries: the voice says what to do just before it is needed, once each
let cid = 0;
const idOf = o => o.__cid || (o.__cid = ++cid);
const coachOnce = (key, text) => { if (S.coached.has(key)) return; S.coached.add(key); say(text); };
function coach(la) {
  if (!la) return;
  const ln = la.lane;
  if (S.route) {
    // the next turn on the route within 60 m
    const i = routeIdx(S.route, ln); let d = ln.len - la.s;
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
  if (ln.end && ln.end.cross && !ln.to.sig && G.peds.some(p => p.cross && p.cross.o === ln.end && p.wi === 1 && !p.crossing)) {
    const d = ln.e.mlen - 4.6 - (la.s + P.len / 2);
    if (d < 35 && d > 3) coachOnce('xw' + idOf(ln), '横断歩道を渡ろうとしている人がいます。手前で止まって、先に渡ってもらいましょう');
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
  // (an average only from three runs driven to the end; fewer, and the last run is shown as it went)
  const avg = ends.length >= 3 ? Math.round(ends.reduce((a, r) => a + r.score, 0) / ends.length) : null;
  const cnt = {}; for (const r of h.slice(-10)) for (const k of new Set(r.keys)) if (PEN[k] && k !== 'over70') cnt[k] = (cnt[k] || 0) + 1;
  const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${PEN[k].t}（${n}回）`);
  const lastR = h[h.length - 1], lastLine = avg === null && lastR ? `・前回 ${lastR.stop ? '中止' : lastR.score + '点'}${lastR.car ? '（' + carName(lastR.car) + '）' : ''}` : '';
  return { line: `${h.length}回中 合格${passN}回${best ? `・最高${best}点` : ''}${avg !== null ? `・最近の平均${avg}点` : lastLine}`, top };
};
G.examStats = examStats;

// ---- the lesson card: before practice (and after the お手本) the goal, why it matters and what is watched. Exams
// get the same card: what the test covers, how it goes, what stops it at once, and the record so far
// a car's name as the car picker shows it (made-up names unless the real ones are switched on: cars.js)
const carName = id => (G.CARS[id] ? G.carName(id) : id);
G.lessonIntro = (s, after) => {
  const st = s.st, exam = !!st.exam, best = starsOf(st.id), tries = exam ? (progress.exams[st.id] || []).length : progress.tries[st.id] || 0, small = carName('nbox');
  $('lstep').textContent = exam ? (st.lstep || '検定') : st.no ? `第一段階 レッスン ${st.no} / ${LESSONS.length}` : st.no2 ? `第二段階 レッスン ${st.no2} / ${LESSONS2.length}` : '練習';
  $('ltitle').textContent = st.name; $('lgoal').textContent = st.goal || st.desc; $('lwhy').textContent = st.why || '';
  $('ldt1').textContent = exam ? '内容' : '目標'; $('ldt2').textContent = exam ? '流れ' : 'なぜ';
  $('lhead').textContent = exam ? `その場で${st.stopWord ? '中止' : '検定中止'}になること（ほかは減点、70点以上で合格）` : '検定で見られるところ（減点）';
  const pts = $('lpoints'); pts.innerHTML = '';
  // (the points where this stage is driven: a stage on the road and the course shows both where they differ)
  const both = st.where === 'road' && st.proc, ppOf = k => { const r = penPts(k, 'road'), c = penPts(k, 'course'), own = penPts(k, st.where === 'course' ? 'course' : 'road'); return both && r !== c ? `路上−${r}・場内−${c}` : own ? `−${own}` : ''; };
  for (const k of st.looks || []) { const d = PEN[k]; if (!d) continue; const c = document.createElement('span'), pp = ppOf(k); c.textContent = d.t + (exam ? '' : d.fatal ? '（検定中止）' : pp ? `（${pp}）` : ''); pts.appendChild(c); }
  const rec = exam && examStats(st.id);
  $('lstars').textContent = exam ? (rec ? `記録：${rec.line}` : '') : [best ? `これまでの最高 ${starText(best)}` : (st.no && st.no < LESSONS.length) || (st.no2 && st.no2 < LESSONS2.length) ? '★2以上で次のレッスンが開きます' : '', STAR_RULE].filter(Boolean).join('　');
  $('lnote').textContent = after === 'demo' ? 'お手本はここまで。次はあなたの番です' : after === 'demofail' ? 'お手本を途中で終えました'
    : G.demo.tooBig(st) ? (st.no2 ? `この車では路上のお手本はありません（大きい車は狭い道の角で大回りになるため）。「${small}」など小さい車で見られます` : exam ? `この車は大きく、コースのクランクはほとんど通れません。「${small}」など小さい車で受けるのがおすすめです（お手本もなし）` : `この車は大きく、このクランクはほとんど通れません（お手本もなし）。「${small}」など小さい車で練習しましょう`)
    : exam ? (rec && rec.top.length ? `よくあるミス：${rec.top.join('、')}` : G.settings.hints ? '初心者ヘルプがオンなので、乗車と降車では次の操作が光ります（設定でオフにできます）' : '')
    : tries ? '' : 'はじめてなら、まずお手本を見てみましょう';
  if (st.glossary) $('lnote').textContent = `用語：${st.glossary}　このゲームにない課題：${st.notIn}`;
  if (st.mission) {
    // an everyday mission: where to, how far, the one task on the way (no お手本: getting lost is fine, it reroutes)
    const t = progress.trips[st.id];
    $('lstep').textContent = '暮らしのミッション'; $('ltitle').textContent = st.mission;
    $('ldt1').textContent = '目標'; $('lgoal').textContent = s.goalText || st.desc; $('ldt2').textContent = '今日の課題'; $('lwhy').textContent = s.goalTask || '安全に、落ち着いて走ります';
    $('lhead').textContent = 'この練習で見るところ'; pts.innerHTML = '';
    for (const k of st.scene === 'market' ? ['sig', 'turncheck', s.sc && s.sc.bike ? 'makikomi' : 'ped', 'pedhit'] : ['sig', 'ped', 'fast', 'pedhit']) { const d = PEN[k]; if (!d) continue; const c = document.createElement('span'); c.textContent = d.t; pts.appendChild(c); }
    $('lstars').textContent = t ? `これまで ${t.runs}回 到着` : '';
    $('lnote').textContent = '道をまちがえても大丈夫：別の道を案内します（減点なし）。出発前に待つのも問題ありません';
  }
  const box = $('lesson'), start = demo => G.ui.begin(st.id, Object.assign({}, s.opts, { noIntro: true, demo }));
  $('lgo').onclick = () => start(false); $('ldemo').onclick = () => (G.demo.tooBig(st) && G.chooseCar ? (G.chooseCar('nbox'), G.ui.begin(st.id)) : start(true));
  $('lgo').textContent = exam ? `${st.examName || '検定'}をはじめる` : '練習をはじめる';
  // the お手本 comes first until it has been watched or the lesson driven; then practice does (only 第一段階 and
  // its exam have お手本)
  const demoFirst = !after && !tries, can = G.demo.can(st);
  $('ldemo').hidden = !can; $('ldemo').textContent = after === 'demo' ? 'もう一度お手本を見る' : 'お手本を見る';
  $('ldemo').className = can && demoFirst ? 'go' : 'go alt'; $('lgo').className = can && demoFirst ? 'go alt' : 'go';
  // (a car too big for this lesson: the way to a small one comes first)
  if (G.demo.tooBig(st) && G.chooseCar) { $('ldemo').hidden = false; $('ldemo').className = 'go'; $('lgo').className = 'go alt'; $('ldemo').textContent = `「${small}」に乗りかえる`; }
  $('lmenu').onclick = () => { box.hidden = true; G.hub.returnFromStage(); };
  box.hidden = false;
};

// ---- menu summary bar & stage list in the menu
G.renderSummary = () => {
  const allL = LESSONS.concat(LESSONS2), doneL = allL.filter(s => starsOf(s.id) >= 2).length, starSum = allL.reduce((a, s) => a + starsOf(s.id), 0);
  const exams = STAGES.filter(s => s.exam), passE = exams.filter(s => progress[s.id]).length, triedE = exams.some(s => (progress.exams[s.id] || []).length > 0);
  const zk = G.zukan, zTot = zk ? zk.entries.length : 16, zN = zk ? zk.entries.filter(e => zk.found[e.k]).length : 0;
  const elL = $('sumLesson'), elE = $('sumExam'), elZ = $('sumZukan'), tabZ = $('zukanTab');
  if (elL) { elL.textContent = starSum ? `教習 ${doneL}/${allL.length}課 · ★${starSum}` : `教習 ${allL.length}課（お手本・リプレイ）`; elL.classList.toggle('done', doneL > 0); }
  if (elE) { elE.textContent = (passE || triedE) ? `技能検定 合格 ${passE}/${exams.length}` : `技能検定 ${exams.length}種（乗車〜降車）`; elE.classList.toggle('done', passE > 0); }
  if (elZ) { elZ.textContent = `標識図鑑 ${zN}/${zTot}`; elZ.classList.toggle('done', zN > 0); }
  if (tabZ) tabZ.textContent = zN > 0 ? `標識図鑑 ${zN}/${zTot}` : '標識図鑑';
};
G.renderStages = (root, onPick) => {
  G.renderSummary();
  root.innerHTML = '';
  let grp = null;
  for (const st of STAGES) {
    if (st.grp && st.grp !== grp) { grp = st.grp; const h = document.createElement('h3'); h.className = 'grp'; h.textContent = st.grp; root.appendChild(h); }
    const b = document.createElement('button'); b.className = 'stage' + (st.exam ? ' exam' : '') + (st.rec ? ' rec' : ''); b.dataset.id = st.id;
    const open = unlocked(st), best = progress[st.id], stars = st.kind === 'lesson' ? starsOf(st.id) : 0, weak = progress.weak[st.id];
    b.disabled = !open;
    const n = document.createElement('b'); n.textContent = (st.no || st.no2 ? `${st.no || st.no2}. ` : '') + st.name;
    const d = document.createElement('span'); d.textContent = open ? st.desc : st.after ? `「${(G.stageById(st.after) || {}).name}」を終えると開きます` : st.no || st.no2 > 1 ? '前のレッスンを★2以上で終えると開きます' : '修了検定に合格すると開きます';
    const m = document.createElement('em');
    // a lesson with mistakes left from a run at least half a day ago comes back as 復習
    const review = open && weak && Date.now() - weak.t > 12 * 3600e3;
    m.textContent = st.exam ? (best ? `最高 ${best}点` : '検定') : review ? '復習' : stars && st.kind === 'lesson' && !progress.stars[st.id] ? '以前の記録 ✓' : stars ? starText(stars) : best ? '済み ✓' : st.rec ? 'おすすめ' : st.tag ? st.tag : st.kind === 'free' ? '路上' : st.kind === 'scene' ? '場面' : '練習';
    if (best || stars || st.rec || st.tag || review) m.className = review || ((st.rec || st.tag) && !best && !stars) ? 'rec' : 'done';
    // (where the app sells the 合格パック: the lessons it opens)
    if (open && G.shop && G.shop.on && !G.shop.pack && !st.exam && !G.shop.free(st)) { m.textContent = '合格パック'; m.className = 'lock'; }
    b.append(n, d, m);
    b.addEventListener('click', () => onPick(st));
    root.appendChild(b);
  }
  if (root.id === "stagelist") G.hub?.draw();
};

// ---- report card: exams get the score; practice gets the one thing to look at next time
// the lesson where each kind of mistake is practised (for the way on from a failed test)
const PRACTICE = { red: 'c2', yellow: 'c2', stop: 'c2', stoproll: 'c2', stopover: 'c2', stopfar: 'c2', lx: 'c2', lxroll: 'c2', lxgate: 'c2', lxcheck: 'c2', ped: 'c2', pedhit: 'c2',
  startcheck: 'c0', startsig: 'c0', pb: 'c0', markover: 'c0', stopsig: 'c0', fast: 'c1', accel: 'c1', hard: 'c1', curb: 'c1',
  sig: 'c7', siglate: 'c7', turncheck: 'c7', makikomi: 'c7', yield: 'c7', block: 'c7', offc: 'c4', curbc: 'c4', pole: 'c4', polebig: 'c4', wall: 'c4',
  kiri: 'c5', kiriover: 'c5', close: 'd1', wrong: 'd1', lcsig: 'd2', lclate: 'd2', cutin: 'd2', bike: 'd4', bikehit: 'd4' };
const groupLog = log => { const groups = new Map(); for (const l of log) { const g = groups.get(l.key) || { ...l, n: 0, sum: 0 }; g.n++; g.sum += l.p; groups.set(l.key, g); } return [...groups.values()]; };
const HOME_WAY = '夕方の帰り道';   // (m5, as the buttons on to it name it)
G.showReport = (s, passed) => {
  const box = $('report'), list = $('rlist'), exam = s.exam, quit = s.result === 'quit', oc = (s.outcome || {}).outcome || (passed ? 'cleared' : 'interrupted');
  const redo = oc === 'needsPractice';   // (a goal not met or something serious: no praise and no next stage, the retry first)
  // a lesson's next is the next lesson (when it has opened); otherwise the next stage that is open
  const idx = STAGES.indexOf(s.st), next = s.chapterResult ? null : s.st.no && s.st.no < LESSONS.length ? LESSONS[s.st.no] : s.st.no2 && s.st.no2 < LESSONS2.length ? LESSONS2[s.st.no2] : STAGES.slice(idx + 1).find(st => unlocked(st));
  list.innerHTML = '';
  // (act: a button on the line that replays that moment)
  const item = (head, body, extra, cls, act) => { const li = document.createElement('li'); if (cls) li.className = cls; const b = document.createElement('b'); b.textContent = head; li.appendChild(b); if (extra) { const p = document.createElement('span'); p.className = 'pts'; p.textContent = extra; li.appendChild(p); } const sm = document.createElement('small'); sm.textContent = body; li.appendChild(sm); if (act) { const a = document.createElement('button'); a.className = 'see'; a.textContent = '▶ この場面'; a.onclick = act; li.appendChild(a); } list.appendChild(li); };
  const num = n => n < 20 ? String.fromCharCode(0x2460 + n) : `(${n + 1})`;
  const canReplay = !!(G.replay && s.st.where !== 'lot' && s.rec && s.rec.length > 20) && G.shop.replayOK();
  // (where the replay is not there to watch, the words send the player to 「ここから練習」 when the result offers it,
  // or simply to the next try)
  const drillTo = s.lesson && !s.drill && s.stepAt && (s.log || []).some(l => l.step != null && s.stepAt[l.step]);
  const seeIt = canReplay ? 'リプレイでその場面を見てから、もう一度走ってみましょう' : drillTo ? '「ここから練習」で、その場面の手前からもう一度走ってみましょう' : 'その場面に気をつけて、もう一度走ってみましょう';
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
    const stopW = s.st.stopWord || '検定中止';
    $('rtitle').textContent = s.result === 'fail' ? stopW : quit ? `${stopW}（途中で終了）` : passed ? '合格' : '不合格';
    $('rtitle').className = passed ? 'good' : 'bad';
    $('rscore').textContent = s.score; $('runit').textContent = '点（合格ライン70点）';
    $('rsub').textContent = `${s.st.name}・${time}${s.why && !quit ? '・中止の理由：' + s.why : ''}`;
    // the score sheet (採点表): each mistake where it was and what it cost, with the moment to watch again; the reason
    // a test was stopped first, the rest in the order they came (numbered as the pins on the map); then the record
    const marks = s.log.slice().sort((a, b) => a.time - b.time), shown = marks.slice().sort((a, b) => b.big - a.big);
    if (!marks.length) item(quit ? '最後まで走ると合否が出ます' : '減点なし', quit ? 'ここまでは減点なしでした。次は最後まで走りましょう' : 'この調子で次の検定にも挑戦しましょう', '', 'clean');
    shown.forEach(l => { const n = marks.indexOf(l); item(`${num(n)} ${l.where ? l.where + '　' : ''}${l.big ? `${stopW}：` : ''}${l.t}`, l.tip, l.big ? '中止' : l.p ? `−${l.p}` : '', l.big ? 'big' : '', canReplay && l.key !== 'over70' ? replayAt(l, n) : null); });
    for (const m of s.missed || []) item(m.t, m.tip || '', '', 'tip');
    // the lesson that practises what stopped the test (or cost the most): one button to it, before trying again
    if (!passed && !quit) {
      const top = shown.find(l => l.big && l.key !== 'over70') || marks.slice().sort((a, b) => b.p - a.p)[0], les = top && PRACTICE[top.key] && G.stageById(PRACTICE[top.key]);
      if (les && unlocked(les)) { item(`練習する：「${les.name}」`, `${top.t}をこのレッスンで練習できます`, '', 'tip'); const li = list.lastChild, b = document.createElement('button'); b.className = 'see'; b.textContent = '▶ 練習へ'; b.onclick = () => G.ui.begin(les.id, { noIntro: false }); li.appendChild(b); }
    }
    const rec = examStats(s.st.id);
    if (rec) item(`これまでの記録：${rec.line}`, rec.top.length ? `よくあるミス：${rec.top.join('、')}` : 'くり返しているミスはありません', '', 'tip');
  } else if (s.lesson) {
    // a lesson: ★ from the mistakes as the exam would count them, each with its points and how to avoid it
    const stars = s.stars || 0, pts = s.examPts || 0, sev = s.outcome && s.outcome.severe, best = starsOf(s.st.id);
    $('rtitle').textContent = s.drill ? 'ここから練習：おわり（似た場面・記録なし）' : quit ? '練習おわり' : redo ? 'もう一度練習しましょう' : stars === 3 ? '練習完了 — 満点です' : '練習完了'; $('rtitle').className = quit ? 'neutral' : redo ? 'bad' : stars >= 2 ? 'good' : 'neutral';
    $('rscore').textContent = quit || redo ? '—' : starText(stars);
    $('runit').textContent = quit ? '途中で終了' : sev ? '★なし（検定なら中止になるミス）' : redo ? '★なし（できていない課題があります）' : pts ? `検定なら −${pts}点（${Math.max(0, 100 - pts)}点）` : '検定なら減点なし';
    $('rsub').textContent = `${s.st.name} · ${time}${s.kiri ? `・切り返し${s.kiri}回` : ''}`;
    groups.sort((a, b) => (b.big - a.big) || (b.n - a.n));
    // (first one thing that went well, then the one thing to change)
    const well = (s.goods || [])[0] || ((s.checks || []).find(c => c.ok) && { msg: `${s.checks.find(c => c.ok).name}ができました` });
    if (well && !quit) item('できたこと', well.msg, '', 'clean');
    if (s.prevTrail) item('点線は前回の走り', '同じ車・同じ所からの前回の道すじです。今回（青）とくらべてみましょう', '', 'tip');
    const ptsOf = g => { const d = PEN[g.key]; const one = d ? s.log.filter(l => l.key === g.key).reduce((a, l) => a + penPts(l.key, logArea(s, l)), 0) / g.n : 0; return d && d.fatal ? '検定中止' : one ? `−${one * g.n}` : ''; };
    if (groups.length) {
      // (each kind of mistake with its first moment to watch again)
      const g = groups[0], see = o => canReplay ? replayAt(o, -1) : null;
      // (and, beside the replay, the lesson again from just before that mistake)
      const drillBtn = o => { if (!s.stepAt || o.step == null || !s.stepAt[o.step] || s.drill) return; const li = list.lastChild, b = document.createElement('button'); b.className = 'see'; b.textContent = '▶ ここから練習'; b.onclick = () => G.ui.begin(s.st.id, { noIntro: true, drill: { i: o.step, at: s.stepAt[o.step] } }); li.appendChild(b); };
      // (with the one main reason, where the rule knows it: the first time it happened)
      const why = o => o.cause ? o.cause + o.tip : o.tip;
      item(`次に見ること：${g.t}${g.n > 1 ? ` ×${g.n}` : ''}`, why(g), ptsOf(g), 'focus', see(g)); drillBtn(g);
      for (const o of groups.slice(1)) { item(`${o.t}${o.n > 1 ? ` ×${o.n}` : ''}`, why(o), ptsOf(o), '', see(o)); drillBtn(o); }
      // (two kinds of mistake or more, in different places: only those places, one after another, nothing kept)
      const spots = s.drill || !s.stepAt ? [] : [...new Set(groups.map(o => o.step).filter(i => i != null && s.stepAt[i]))].sort((a, b) => a - b);
      if (spots.length >= 2) {
        item(`間違えた所だけ練習（${spots.length}か所）`, `${groups.filter(o => spots.includes(o.step)).map(o => o.t).join('・')}のあった所だけを、順に続けて走ります。記録には残りません`, '', 'tip');
        const b = document.createElement('button'); b.className = 'see'; b.textContent = '▶ 続けて練習';
        b.onclick = () => G.ui.begin(s.st.id, { noIntro: true, drill: { i: spots[0], at: s.stepAt[spots[0]], to: spots[0] + 1, queue: spots.slice(1).map(i => ({ i, at: s.stepAt[i] })) } });
        list.lastChild.appendChild(b);
      }
    } else if (!redo) item(quit ? 'ここまでは問題なし' : 'ばっちりでした！', next && unlocked(next) ? `次は「${next.name}」をやってみましょう` : 'もう一度、同じように走れるか試してみましょう', '', 'clean');
    // tasks the lesson asked for that were not done (waited out, or not possible here this time)
    for (const m of s.missed || []) item(`できなかった課題：${m.t}`, m.tip || '次の練習でもう一度出てきます', '', 'tip');
    // each task as it went (✓ done, ✗ not, − not counted)
    if (s.checks && s.checks.length) item(`課題ごとの結果（${s.checks.filter(c => c.ok).length} / ${s.checks.filter(c => c.ok !== null).length}）`, s.checks.map(c => `${c.ok === false ? '✗' : c.ok === null ? '−' : '✓'} ${c.name}${c.note ? '（' + c.note + '）' : ''}`).join('\n'), '', 'tip checks');
    if (redo) item(sev ? '検定なら中止になるミスがあったので、今回は★がつきません' : '課題がそろわなかったので、今回は★がつきません', best ? `これまでの最高 ${starText(best)} はそのまま残ります` : seeIt, '', 'tip');
    else if (!quit && (s.st.no || s.st.no2) && stars < 2) item('★2以上で次のレッスンが開きます', `${STAR_RULE}。${canReplay ? 'リプレイで、ミスの場所を見てから走ってみましょう' : drillTo ? '「ここから練習」で、ミスの場所の手前からもう一度走ってみましょう' : 'ミスの場所に気をつけて、もう一度走ってみましょう'}`, '', 'tip');
    // 危険予測: how the questions went
    if (s.quiz && s.quiz.length) item(`危険予測クイズ ${s.quiz.filter(q => q.ok).length} / ${s.quiz.length} 問正解`, s.quiz.map(q => `${q.ok ? '○' : '×'} ${q.short}`).join('　'), '', 'tip');
  } else {
    // practice: no score; the most serious (then most frequent) mistake becomes the one thing to work on. A drive to a
    // destination counts its arrivals, and is only practice once it has arrived somewhere
    const toDest = s.st.kind === 'free', arr = s.arrived || 0;
    // (はじめての運転: the controls learnt and the stop at the line are two things; a stop past the line is offered again alone)
    const stopMiss = s.st.kind === 'tutorial' && oc === 'cleared' && (s.checks || []).find(c => c.ok === false && /白い線/.test(c.name));
    // (and that stop alone again, passed: said with how far before the line the car stopped)
    const stopOK = s.st.kind === 'tutorial' && s.drill && oc === 'cleared' && !stopMiss && (s.checks || []).find(c => c.ok && /白い線/.test(c.name));
    $('rtitle').textContent = stopOK ? '止まれました' : s.drill && stopMiss ? '止まる練習：もう一度' : s.drill ? '止まる練習：おわり（記録なし）' : oc === 'interrupted' ? '練習おわり' : redo ? 'もう一度練習しましょう' : stopMiss ? '操作はできました' : toDest ? '運転おわり' : '練習完了';
    $('rtitle').className = stopMiss ? 'neutral' : oc === 'cleared' ? 'good' : redo ? 'bad' : 'neutral';
    if (toDest) { $('rscore').textContent = arr; $('runit').textContent = '回 到着'; }
    else if (stopMiss) { $('rscore').textContent = '✓'; $('runit').textContent = '線の手前で止まるのは、もう一度'; }
    else if (stopOK) { $('rscore').textContent = '✓'; $('runit').textContent = `線の${stopOK.note}`; }
    else { $('rscore').textContent = groups.length ? groups.length : '✓'; $('runit').textContent = groups.length ? L('가지 확인할 점', '件の見直す点') : L('확인할 점 없음', '見直す点なし'); }
    $('rsub').textContent = `${s.st.name} · ${time}${s.kiri ? L(` · 다시 꺾기 ${s.kiri}번`, `・切り返し${s.kiri}回`) : ''}`;
    groups.sort((a, b) => (b.big - a.big) || (b.n - a.n));
    if (stopOK) item(`線の${stopOK.note}で止まれました`, `線が近づいたら早めに、ブレーキを少しずつ。${s.weakDone ? '「はじめての運転」の止まる課題も、これでできました' : 'この止まり方は、ほかの練習でもそのまま使います'}`, '', 'clean');
    if (stopMiss) {
      if (!s.drill) item('できたこと', 'ブレーキ・D・パーキングブレーキ、ゆっくり進む。最初の操作ができました。' + (s.chapterResult ? '' : '次のレッスンに進めます'), '', 'clean');
      item('もう一度：白い線の手前で止まる', `${stopMiss.note || '線を越えた'}。線が近づいたら早めにブレーキを少しずつ踏んで、線の手前で止まります`, '', 'focus');
      const mi = s.steps.findIndex(x => x.t === 'mark'), at = s.stepAt && s.stepAt[mi];
      if (at) { const b = document.createElement('button'); b.className = 'see'; b.textContent = '▶ 止まるところだけもう一度'; b.onclick = () => G.ui.begin(s.st.id, { chapter: s.opts?.chapter, noIntro: true, drill: { i: mi, at } }); list.lastChild.appendChild(b); }
    }
    const rest = stopMiss ? groups.filter(o => o.key !== 'markover') : groups;
    if (rest.length) {
      const g = rest[0];
      item(L(`다음에 볼 것: ${g.t}`, `次に見ること：${g.t}`), g.tip, g.n > 1 ? `×${g.n}` : '', 'focus');
      for (const o of rest.slice(1)) item(`${o.t}${o.n > 1 ? ` ×${o.n}` : ''}`, o.tip);
    }
    // the drive to the supermarket ends in its car park: how the parking went
    // the supermarket mission: the drive and the parking each on their own line; a safe finish only without a serious
    // mistake on the road; then the way home at dusk, where the map has one
    if (s.st.scene === 'market' && s.inLot) item('道路', s.outcome && s.outcome.severe ? '検定なら中止になるミスがありました。安全な完走にはなりません' : groups.length ? `見直す点 ${groups.length}件（上のとおり）` : '見直す点なし。安全に走れました', '', s.outcome && s.outcome.severe ? 'big' : '');
    if (!s.chapterResult && s.st.scene === 'market' && oc === 'cleared' && G.SCENES.home && G.SCENES.home.ok()) { item('次は夕方に家へ帰る', '同じ道を、夕方の光で家まで走ります', '', 'tip'); const li = list.lastChild, b = document.createElement('button'); b.className = 'see'; b.textContent = G.shop.on && !G.shop.pack && !G.shop.free(G.stageById('m5')) ? `▶ ${HOME_WAY}（有料）` : '▶ 帰り道へ'; b.onclick = () => G.ui.begin('m5'); li.appendChild(b); }
    if (s.inLot) { const ls = G.LOT.stats; item('スーパーでの駐車', ls.parked ? `${ls.tries}回中 ${ls.parked}回 枠に入れました` : `スーパーには着きました。枠に入れられたら完了です（${ls.tries}回中 0回）`, '', ls.parked ? '' : 'tip'); }
    else if (s.st.scene === 'market' && oc === 'interrupted') item('スーパーに着くと記録されます', '案内に従って走り、駐車場で枠にバックで入れたら完了です', '', 'tip');
    // (a drive about town ends with what it found: the signs met for the first time on it)
    if (toDest && G.zukan) { const fresh = G.zukan.entries.filter(e => G.zukan.found[e.k] >= s.startedAt); if (fresh.length) item(`新しく見つけた標識 ${fresh.length}件`, fresh.map(e => e.name).join('、'), '', 'tip'); }
    for (const n of s.notes || []) item(n.t, n.tip, '', 'tip');
    // (交差点の通行: each right turn again, the other cars' lines in red: went after them, or made one brake)
    if (canReplay) (s.rTurns || []).forEach((q, k) => { const made = s.log.slice(q.log).some(l => (l.key === 'block' || l.key === 'yield') && l.time <= q.t + 1); item(`右折 ${k + 1}回目${made ? '：対向車にブレーキを踏ませました' : '：対向車を先に行かせられました'}`, 'リプレイでは、オレンジがあなた、赤が対向車など相手の車の動きです', '', made ? '' : 'clean', replayAt({ time: q.t }, -1)); });
    if (toDest && !arr) item('目的地に着くと記録されます', '緑の枠の横に左を寄せて止め、PかパーキングブレーキをかけるとOKです', '', 'tip');
    if (redo && s.outcome.severe) item('重大なミスがあったので、今回は完了になりません', seeIt, '', 'tip');
    if (s.chapterResult) {
      if (s.st.id === 't0' && s.chapterResult.n && !stopOK) item('停止位置', `白線の${Math.max(0,s.stopCm)}cm手前で止まれました`, '', 'clean');
    } else if (groups.length || redo) { /* the mistakes are listed above */ } else if (oc === 'cleared' || (toDest && arr)) item(L('깔끔했어요!', 'ばっちりでした！'), next ? `次は「${next.name}」をやってみましょう` : 'ほかの時間帯や天気でも走ってみましょう', '', 'clean');
    else item('ここまでは問題なし', '最後まで走ると記録されます', '', 'clean');
  }
  if (s.grew && (s.grew.skills.length || s.grew.ach.length)) item('成長', [...s.grew.skills.map(x => 'スキル ' + x), ...s.grew.ach.map(k => k === 'postcard' ? '今週3日練習：旅の絵はがきが届きました' : `達成「${(ACH.find(a => a[0] === k) || [])[1]}」：${(ACH.find(a => a[0] === k) || [])[3]}`)].join('\n'), '', 'focus checks');
  if (s.unsaved) item('この記録は保存できませんでした', '端末の保存領域がいっぱいか、保存が許可されていません。これまでの記録はそのまま残っています', '', 'big');
  // (the looks are judged from the game's own check operation, not from where anyone's eyes really were)
  if (s.log.some(l => l.key === 'turncheck' || l.key === 'startcheck' || l.key === 'doorlook' || l.key === 'lxcheck')) item('安全確認の判定について', '安全確認は、ゲーム内の確認操作（Z・Cキー、確認ボタン、画面のドラッグ）で判定しています。実際の運転では、ミラーと自分の目で確かめます', '', 'tip');
  // the run on the map, with a dot for each mistake
  if (s.st.where !== 'lot') {
    const c = $('rmap'), g = c.getContext('2d'), W = c.width, Hh = c.height;
    // (a gap in the trail where a road exam goes back into the test centre)
    const pts = s.trail.length ? s.trail : [[P.x, P.z]], real = pts.filter(Boolean);
    const x0 = Math.min(...real.map(p => p[0])), x1 = Math.max(...real.map(p => p[0])), z0 = Math.min(...real.map(p => p[1])), z1 = Math.max(...real.map(p => p[1]));
    const pad = 30, sc = Math.min((W - 2 * pad) / Math.max(40, x1 - x0), (Hh - 2 * pad) / Math.max(40, z1 - z0));
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, m = (x, z) => [W / 2 + (x - cx) * sc, Hh / 2 + (z - cz) * sc];
    g.fillStyle = '#20242a'; g.fillRect(0, 0, W, Hh);
    const img = G.mapImage; if (img) { g.save(); g.translate(W / 2, Hh / 2); g.scale(sc / img.scale, sc / img.scale); g.drawImage(img.canvas, -(cx + img.HX) * img.scale, -(cz + img.HZ) * img.scale); g.restore(); }
    // (the last drive of this stage in this car, dashed, if it began at the same place: to see the change)
    const pv = s.prevTrail, pv0 = pv && pv.find(Boolean);
    if (pv0 && real[0] && Math.hypot(pv0[0] - real[0][0], pv0[1] - real[0][1]) < 30) { g.save(); g.setLineDash([6, 6]); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3; g.beginPath(); let u2 = true; for (const p of pv) { if (!p) { u2 = true; continue; } const q = m(p[0], p[1]); if (u2) g.moveTo(...q); else g.lineTo(...q); u2 = false; } g.stroke(); g.restore(); }
    g.strokeStyle = '#3aa0ff'; g.lineWidth = 4; g.lineJoin = g.lineCap = 'round'; g.beginPath(); let up = true; for (const p of pts) { if (!p) { up = true; continue; } const q = m(p[0], p[1]); if (up) g.moveTo(...q); else g.lineTo(...q); up = false; } g.stroke();
    const st0 = m(real[0][0], real[0][1]); g.fillStyle = '#22e08a'; g.beginPath(); g.arc(st0[0], st0[1], 6, 0, 7); g.fill();
    // (where braking began, small blue marks with the speed then: for slowing before the corners in good time)
    if (s.lesson) for (const [x, z, k] of s.brakePts || []) { const q = m(x, z); g.fillStyle = '#7fc4ff'; g.beginPath(); g.moveTo(q[0], q[1] - 6); g.lineTo(q[0] + 5, q[1] + 4); g.lineTo(q[0] - 5, q[1] + 4); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.font = '700 10px "M PLUS 1p",sans-serif'; g.textAlign = 'left'; g.fillText(k, q[0] + 6, q[1] + 3); }
    // (an exam's pins carry the numbers of its score sheet; they lie over the start, where getting in and out happen)
    s.log.slice().sort((a, b) => a.time - b.time).forEach((l, n) => {
      if (l.key === 'over70') return;
      const q = m(l.x, l.z), r = exam ? 9 : 6; g.fillStyle = l.big ? '#ff4433' : '#ffb020'; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
      if (exam) { g.fillStyle = '#1b1d20'; g.font = '800 11px "M PLUS 1p",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n + 1), q[0], q[1] + 0.5); }
    });
  } else { const c = $('rmap'), g = c.getContext('2d'); g.fillStyle = '#20242a'; g.fillRect(0, 0, c.width, c.height); }
  // buttons: practice moves on once cleared (whatever the small mistakes); exams move on when passed. A try that
  // needs practising again has the retry first. (The card stays until the next stage has really started: a
  // stage the 合格パック opens shows its offer over it, and closing that offer comes back here)
  const canNext = next && unlocked(next) && passed && s.st.where !== 'lot';
  // (a next one the 合格パック opens, where the app sells it, says so on its button: pressing it opens the offer)
  const paidNext = canNext && G.shop.on && !G.shop.pack && !next.exam && !G.shop.free(next);
  // (after the first drive, the next step is the car park with the car already lined up)
  const first = s.st.id === 't0', nextOpts = first ? { aligned: true } : undefined;
  $('rnext').hidden = !canNext; $('rnext').textContent = first ? '次へ：まっすぐバックで駐車' : paidNext ? `次へ：${next.id === 'm5' ? HOME_WAY : next.name}（有料）` : L('다음 단계', '次へ');
  $('rnext').onclick = () => G.ui.begin(next.id, nextOpts);
  $('rretry').hidden=false;
  $('rretry').textContent = L('다시 하기', 'もう一度'); $('rmenu').textContent = L('메뉴로', 'メニューへ');
  $('rretry').className = canNext ? 'go alt' : 'go';
  $('rretry').onclick = () => { G.track('retry', { id: s.st.id }); G.ui.begin(s.st.id, Object.assign({}, s.opts, { demo: false, noIntro: true })); };
  // the replay: the drive again from above, stopping at each mistake (and the お手本's line, if it was watched)
  const rp = $('rreplay'); rp.hidden = !canReplay;
  rp.onclick = () => { box.hidden = true; G.replay.play(s, () => { box.hidden = false; }); };
  $('rmenu').onclick = () => { box.hidden = true; G.hub.returnFromStage(); };
  $('rDrive').hidden = !passed || !!s.chapterResult || s.drill || s.st.kind === 'free';
  if (s.chapterResult) G.career.report(s);
  box.hidden = false; G.ui.paused(true); ($('rnext').hidden ? $('rretry') : $('rnext')).focus();
};
}
