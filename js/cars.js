// Real Japanese cars, each modelled from its own side profile: a lower body and a glasshouse are extruded,
// then warped for plan-view rounding, tumblehome and crown. Lamps, grilles, mirrors, plates and wheels follow
// each car's real proportions. Specs drive the physics (power, weight, turning circle) and the cockpit.
// One builder and one set of materials for every class (kei, compact, large): paint per colour, rubber, glass,
// matte trim and cabin, chrome and reflectors; the cars differ by proportions, pillars, turning circle and eye point.
// Moving cars are full models; parked ones are merged into static batches (traffic.js, lot.js).
{
const T = THREE, X = G.T, U = T.BufferGeometryUtils, PI = Math.PI;
// f: metres from the front bumper; y: metres above the road. prof runs front-bottom, over the roof, to rear-bottom.
G.CARS = {
  nbox: { generic: G.L('하이트 왜건 K', 'トールワゴン（軽）'), name: 'N-BOX', maker: G.L('혼다', 'ホンダ'), type: G.L('경차 · 키 큰 왜건', '軽自動車・スーパーハイト'), blurb: G.L('일본에서 제일 많이 팔리는 경차. 시트가 높고 차가 작아서 초보에게 제일 편해요.', '背の高い軽自動車。座る位置が高く車が小さいので、いちばん運転しやすい一台です。'), kei: true,
    L: 3.395, W: 1.475, H: 1.79, wb: 2.52, fo: 0.56, tr: 0.285, tw: 0.155, sill: 0.30,
    prof: [[0.04, 0.26], [0, 0.42], [0.01, 0.62], [0.05, 0.78], [0.18, 0.88], [0.5, 0.98], [0.66, 1.03], [1.05, 1.62], [1.22, 1.765], [1.35, 1.79], [3.2, 1.79], [3.34, 1.76], [3.385, 1.62], [3.395, 1.05], [3.39, 0.62], [3.37, 0.4], [3.33, 0.26]],
    belt: [[0.66, 1.03], [3.385, 1.1]], roof: [1.3, 3.22], pillars: [1.72, 2.86], tumble: 0.05, taperF: 0.07, taperR: 0.05, noseC: 0.12, tailC: 0.04,
    head: [{ x: 0.5, y: 0.8, w: 0.3, h: 0.17, r: 0.07 }], grille: [{ y: 0.79, w: 0.46, h: 0.1 }, { y: 0.44, w: 0.8, h: 0.14 }], tail: [{ x: 0.66, y: 1.08, w: 0.12, h: 0.46 }], plateF: 0.6, plateR: 0.62,
    gen: { head: [{ x: 0.47, y: 0.84, w: 0.36, h: 0.1, r: 0.03, slant: 0.12 }], grille: [{ y: 0.81, w: 0.52, h: 0.115 }, { y: 0.425, w: 0.79, h: 0.19 }], tail: [{ x: 0.6, y: 0.92, w: 0.18, h: 0.2, r: 0.04 }] },
    colors: [0xf2f1ec, 0x1c1d20, 0xa9cbbd, 0x7b5d47, 0xd9cfba, 0x8c1f28], kw: 43, kg: 910, turn: 4.5, gears: 0, eye: [0.33, 1.46, 1.8], rank: '★☆☆' },
  yaris: { generic: G.L('콤팩트 해치', 'コンパクトハッチ'), name: G.L('야리스 Yaris', 'ヤリス'), maker: G.L('토요타', 'トヨタ'), type: G.L('소형 해치백', 'コンパクトカー'), blurb: G.L('작고 가벼운 기본형 승용차. 차폭 감각을 익히기 좋아요.', '小さく軽い基本の乗用車。車幅の感覚をつかむのに向いています。'),
    L: 3.94, W: 1.695, H: 1.5, wb: 2.55, fo: 0.75, tr: 0.3, tw: 0.185, sill: 0.3,
    prof: [[0.05, 0.25], [0, 0.4], [0.02, 0.56], [0.1, 0.66], [0.4, 0.76], [0.85, 0.88], [1.02, 0.92], [1.7, 1.4], [1.95, 1.48], [2.25, 1.5], [3.05, 1.45], [3.45, 1.32], [3.72, 1.12], [3.86, 1.05], [3.93, 0.86], [3.94, 0.62], [3.91, 0.42], [3.86, 0.26]],
    belt: [[1.02, 0.92], [3.72, 1.06]], roof: [1.95, 3.1], pillars: [2.28], tumble: 0.11, taperF: 0.1, taperR: 0.09, noseC: 0.2, tailC: 0.12,
    head: [{ x: 0.58, y: 0.64, w: 0.34, h: 0.12, r: 0.04, slant: 0.25 }], grille: [{ y: 0.4, w: 0.85, h: 0.2 }, { y: 0.6, w: 0.42, h: 0.06 }], tail: [{ x: 0.62, y: 0.93, w: 0.3, h: 0.11 }], plateF: 0.44, plateR: 0.6,
    gen: { head: [{ x: 0.56, y: 0.66, w: 0.28, h: 0.15, r: 0.07 }], grille: [{ y: 0.42, w: 0.62, h: 0.14 }, { y: 0.62, w: 0.5, h: 0.05 }], tail: [{ x: 0.6, y: 0.95, w: 0.2, h: 0.16, r: 0.05 }] },
    colors: [0xf2f1ec, 0xb8bcc0, 0xb1121c, 0x29466b, 0x1c1d20, 0xd8b45a], kw: 88, kg: 1000, turn: 4.8, gears: 0, eye: [0.37, 1.3, 2.14], rank: '★★☆' },
  prius: { generic: G.L('하이브리드 패스트백', 'ハイブリッドファストバック'), name: G.L('프리우스 Prius', 'プリウス'), maker: G.L('토요타', 'トヨタ'), type: G.L('하이브리드 세단형', 'ハイブリッドカー'), blurb: G.L('낮고 긴 차체. 앞이 잘 안 보여서 차 앞끝 감각 연습에 좋아요.', '低く長い車体。前が見えにくいので、車の先端の感覚を練習できます。'),
    L: 4.6, W: 1.78, H: 1.43, wb: 2.75, fo: 0.93, tr: 0.335, tw: 0.195, sill: 0.28,
    prof: [[0.08, 0.22], [0, 0.38], [0.03, 0.52], [0.18, 0.62], [0.55, 0.72], [1.05, 0.83], [1.28, 0.87], [2.05, 1.34], [2.35, 1.42], [2.7, 1.43], [3.2, 1.37], [3.7, 1.2], [4.15, 1.0], [4.38, 0.98], [4.55, 0.92], [4.6, 0.7], [4.57, 0.42], [4.5, 0.26]],
    belt: [[1.28, 0.87], [4.15, 1.0]], roof: [2.3, 3.25], pillars: [2.56], tumble: 0.14, taperF: 0.12, taperR: 0.1, noseC: 0.26, tailC: 0.16,
    head: [{ x: 0.55, y: 0.6, w: 0.44, h: 0.055, r: 0.02, slant: 0.18 }], grille: [{ y: 0.34, w: 1.0, h: 0.12 }], tail: [{ x: 0, y: 0.94, w: 1.62, h: 0.05 }, { x: 0.68, y: 0.9, w: 0.22, h: 0.07 }], plateF: 0.42, plateR: 0.6,
    gen: { head: [{ x: 0.57, y: 0.62, w: 0.34, h: 0.1, r: 0.035, slant: 0.12 }], grille: [{ y: 0.36, w: 0.72, h: 0.15 }], tail: [{ x: 0.66, y: 0.93, w: 0.3, h: 0.09, r: 0.03 }] },
    colors: [0xf3f2ee, 0xa9adb2, 0x1c1d20, 0xc7a23a, 0x5a6470, 0x2f4f7a], kw: 144, kg: 1400, turn: 5.4, gears: 0, eye: [0.4, 1.23, 2.56], rank: '★★☆' },
  sienta: { generic: G.L('콤팩트 미니밴', 'スクエアミニバン'), name: G.L('시엔타 Sienta', 'シエンタ'), maker: G.L('토요타', 'トヨタ'), type: G.L('소형 미니밴', 'コンパクトミニバン'), blurb: G.L('키가 크고 네모난 패밀리카. 슬라이드 도어, 시야가 넓어요.', '背が高く四角いファミリーカー。スライドドアで見晴らしも良好です。'),
    L: 4.26, W: 1.695, H: 1.695, wb: 2.75, fo: 0.78, tr: 0.3, tw: 0.185, sill: 0.3,
    prof: [[0.05, 0.25], [0, 0.45], [0.02, 0.66], [0.12, 0.79], [0.55, 0.95], [0.92, 1.03], [1.55, 1.6], [1.8, 1.69], [2.0, 1.695], [3.95, 1.69], [4.15, 1.64], [4.24, 1.45], [4.26, 0.95], [4.25, 0.55], [4.21, 0.27]],
    belt: [[0.92, 1.03], [4.22, 1.08]], roof: [1.85, 4.0], pillars: [2.16, 3.32], tumble: 0.07, taperF: 0.09, taperR: 0.05, noseC: 0.18, tailC: 0.06,
    head: [{ x: 0.55, y: 0.8, w: 0.3, h: 0.16, r: 0.07 }], grille: [{ y: 0.78, w: 0.5, h: 0.09 }, { y: 0.42, w: 0.9, h: 0.18 }], tail: [{ x: 0.68, y: 0.98, w: 0.13, h: 0.38 }], plateF: 0.6, plateR: 0.62,
    gen: { head: [{ x: 0.56, y: 0.83, w: 0.34, h: 0.11, r: 0.03, slant: 0.1 }], grille: [{ y: 0.82, w: 0.56, h: 0.06 }, { y: 0.45, w: 0.76, h: 0.16 }], tail: [{ x: 0.64, y: 1.0, w: 0.22, h: 0.18, r: 0.03 }] },
    colors: [0xb9b09a, 0xf2f1ec, 0x6d7276, 0x1c1d20, 0x9fb7c6], kw: 85, kg: 1300, turn: 5.0, gears: 0, eye: [0.37, 1.45, 2.02], rank: '★★☆' },
  alphard: { generic: G.L('대형 미니밴', '大型ミニバン'), name: G.L('알파드 Alphard', 'アルファード'), maker: G.L('토요타', 'トヨタ'), type: G.L('대형 고급 미니밴', '高級Lサイズミニバン'), blurb: G.L('길이 5m, 폭 1.85m의 큰 차. 좁은 골목과 회전은 고난도예요.', '全長5m・全幅1.85mの大きな車。狭い路地と右左折は上級者向けです。'),
    L: 4.995, W: 1.85, H: 1.935, wb: 3.0, fo: 0.98, tr: 0.36, tw: 0.225, sill: 0.34,
    prof: [[0.08, 0.28], [0, 0.52], [0.01, 0.92], [0.1, 1.08], [0.55, 1.18], [0.98, 1.25], [1.7, 1.86], [1.95, 1.93], [2.2, 1.935], [4.75, 1.93], [4.92, 1.86], [4.985, 1.6], [4.995, 1.0], [4.98, 0.6], [4.92, 0.3]],
    belt: [[0.98, 1.25], [4.96, 1.3]], roof: [2.0, 4.8], pillars: [2.26, 3.56], tumble: 0.08, taperF: 0.08, taperR: 0.05, noseC: 0.16, tailC: 0.06,
    head: [{ x: 0.68, y: 1.02, w: 0.36, h: 0.1, r: 0.03 }], grille: [{ y: 0.7, w: 1.25, h: 0.62, chrome: true }], tail: [{ x: 0.62, y: 1.2, w: 0.42, h: 0.12 }, { x: 0.82, y: 0.95, w: 0.1, h: 0.4 }], plateF: 0.35, plateR: 0.7,
    gen: { head: [{ x: 0.64, y: 1.0, w: 0.42, h: 0.14, r: 0.04, slant: 0.08 }], grille: [{ y: 0.86, w: 0.82, h: 0.22 }, { y: 0.46, w: 1.05, h: 0.18 }], tail: [{ x: 0.7, y: 1.12, w: 0.24, h: 0.3, r: 0.04 }] },
    colors: [0x111214, 0xf2f1ec, 0x4b4f55, 0x5c1f24], kw: 184, kg: 2100, turn: 5.9, gears: 0, eye: [0.42, 1.71, 2.14], rank: '★★★' },
  jimny: { generic: G.L('박스 4WD K', 'ボックス4WD（軽）'), name: G.L('짐니 Jimny', 'ジムニー'), maker: G.L('스즈키', 'スズキ'), type: G.L('경 SUV · 오프로더', '軽SUV・クロカン'), blurb: G.L('네모나고 높은 차체. 차 앞끝이 잘 보여서 감각 잡기 쉬워요.', '四角く背の高い車体。前の端が見やすく、感覚をつかみやすい一台です。'), kei: true,
    L: 3.395, W: 1.475, H: 1.725, wb: 2.25, fo: 0.6, tr: 0.345, tw: 0.175, sill: 0.42, clad: 0.5,
    prof: [[0.12, 0.36], [0, 0.48], [0, 0.92], [0.06, 0.98], [0.95, 1.06], [1.05, 1.08], [1.45, 1.66], [1.55, 1.725], [3.3, 1.725], [3.37, 1.7], [3.395, 1.2], [3.395, 0.6], [3.36, 0.42], [3.25, 0.36]],
    belt: [[1.05, 1.08], [3.37, 1.12]], roof: [1.52, 3.32], pillars: [2.26], tumble: 0.04, taperF: 0.03, taperR: 0.02, noseC: 0.03, tailC: 0.02,
    head: [{ x: 0.52, y: 0.84, round: 0.095 }], grille: [{ y: 0.84, w: 0.55, h: 0.17, slots: 5 }], tail: [{ x: 0.62, y: 0.55, w: 0.1, h: 0.22 }], plateF: 0.66, plateR: 0.48, spare: true,
    gen: { head: [{ x: 0.5, y: 0.86, w: 0.22, h: 0.13, r: 0.025 }], grille: [{ y: 0.86, w: 0.66, h: 0.14 }], tail: [{ x: 0.6, y: 0.62, w: 0.16, h: 0.12, r: 0.02 }] },
    colors: [0xe8c51a, 0x3f5a3a, 0xf2f1ec, 0x1c1d20, 0xe9e2cc], kw: 47, kg: 1040, turn: 4.8, gears: 4, eye: [0.33, 1.4, 1.96], rank: '★☆☆' },
  roadster: { generic: G.L('경량 로드스터', 'ライトウェイトオープン'), name: G.L('로드스터 Roadster', 'ロードスター'), maker: G.L('마쓰다', 'マツダ'), type: G.L('2인승 오픈카', '2人乗りオープンカー'), blurb: G.L('아주 낮은 시트, 긴 보닛. 차체가 낮아서 앞이 안 보이는 감각을 연습해요.', 'とても低いシートと長いボンネット。前が見えにくい感覚を練習できます。'),
    L: 3.915, W: 1.735, H: 1.235, wb: 2.31, fo: 0.78, tr: 0.3, tw: 0.195, sill: 0.24, roofCol: 0x1a1a1c,
    prof: [[0.1, 0.18], [0, 0.32], [0.04, 0.46], [0.22, 0.58], [0.8, 0.7], [1.55, 0.83], [1.75, 0.87], [2.1, 1.17], [2.3, 1.235], [2.65, 1.23], [2.95, 1.1], [3.1, 0.93], [3.8, 0.89], [3.91, 0.76], [3.915, 0.52], [3.88, 0.32], [3.8, 0.2]],
    belt: [[1.75, 0.87], [3.1, 0.93]], roof: [2.2, 2.95], pillars: [], tumble: 0.16, taperF: 0.14, taperR: 0.1, noseC: 0.3, tailC: 0.14,
    head: [{ x: 0.58, y: 0.56, w: 0.36, h: 0.075, r: 0.03, slant: 0.3 }], grille: [{ y: 0.35, w: 0.75, h: 0.2 }], tail: [{ x: 0.6, y: 0.78, w: 0.22, h: 0.1, r: 0.04 }], plateF: 0.3, plateR: 0.6,
    gen: { head: [{ x: 0.6, y: 0.55, w: 0.33, h: 0.098, r: 0.042, slant: 0.23 }], grille: [{ y: 0.35, w: 0.88, h: 0.205 }], tail: [{ x: 0.62, y: 0.8, w: 0.3, h: 0.07, r: 0.02 }] },
    colors: [0xa3101a, 0xf2f1ec, 0x8a8e92, 0x23395d, 0x1c1d20], kw: 97, kg: 1010, turn: 4.7, gears: 6, eye: [0.38, 0.98, 2.48], rank: '★★☆' },
  jpntaxi: { generic: G.L('택시', 'タクシー'), name: 'JPN TAXI', maker: G.L('토요타', 'トヨタ'), type: G.L('택시', 'タクシー'), blurb: G.L('도쿄의 남색 택시.', '東京の濃紺のタクシー。'),
    L: 4.4, W: 1.695, H: 1.75, wb: 2.75, fo: 0.85, tr: 0.31, tw: 0.185, sill: 0.3, taxi: true,
    prof: [[0.06, 0.25], [0, 0.46], [0.02, 0.7], [0.12, 0.84], [0.55, 0.98], [0.98, 1.05], [1.62, 1.66], [1.85, 1.74], [2.05, 1.75], [4.05, 1.73], [4.25, 1.62], [4.36, 1.35], [4.4, 0.95], [4.39, 0.55], [4.33, 0.27]],
    belt: [[0.98, 1.05], [4.3, 1.12]], roof: [1.9, 4.1], pillars: [2.36], tumble: 0.07, taperF: 0.08, taperR: 0.05, noseC: 0.16, tailC: 0.06,
    head: [{ x: 0.56, y: 0.82, w: 0.26, h: 0.16, r: 0.07 }], grille: [{ y: 0.62, w: 0.6, h: 0.25, chrome: true }], tail: [{ x: 0.66, y: 1.0, w: 0.14, h: 0.35 }], plateF: 0.42, plateR: 0.62,
    gen: { head: [{ x: 0.56, y: 0.84, w: 0.3, h: 0.11, r: 0.03 }], grille: [{ y: 0.62, w: 0.66, h: 0.18 }] },
    colors: [0x1d2340], kw: 74, kg: 1400, turn: 5.3, gears: 0, eye: [0.38, 1.3, 2.15], npc: true },
  hiace: { generic: G.L('밴', 'バン'), name: 'HIACE', maker: G.L('토요타', 'トヨタ'), type: G.L('밴', 'バン'), L: 4.695, W: 1.695, H: 1.98, wb: 2.57, fo: 0.68, tr: 0.32, tw: 0.195, sill: 0.34,
    prof: [[0.04, 0.3], [0, 0.52], [0.01, 0.92], [0.08, 1.04], [0.4, 1.12], [0.58, 1.17], [1.12, 1.9], [1.3, 1.98], [4.62, 1.98], [4.69, 1.92], [4.695, 1.0], [4.69, 0.6], [4.64, 0.32]],
    belt: [[0.58, 1.17], [4.66, 1.22]], roof: [1.3, 4.62], pillars: [1.56, 3.4], tumble: 0.05, taperF: 0.05, taperR: 0.02, noseC: 0.08, tailC: 0.02,
    head: [{ x: 0.62, y: 0.98, w: 0.32, h: 0.16, r: 0.05 }], grille: [{ y: 0.92, w: 0.8, h: 0.18 }], tail: [{ x: 0.72, y: 0.85, w: 0.12, h: 0.42 }], plateF: 0.55, plateR: 0.62,
    colors: [0xf2f1ec, 0xf2f1ec, 0xb8bcc0], kw: 102, kg: 1900, turn: 5.0, npc: true },
  carry: { generic: G.L('경트럭', '軽トラック'), name: 'CARRY', maker: G.L('스즈키', 'スズキ'), type: G.L('경트럭', '軽トラック'), kei: true, L: 3.395, W: 1.475, H: 1.765, wb: 1.905, fo: 0.48, tr: 0.27, tw: 0.145, sill: 0.42,
    prof: [[0.03, 0.4], [0, 0.55], [0, 1.02], [0.06, 1.12], [0.3, 1.72], [0.42, 1.765], [1.4, 1.765], [1.42, 1.72], [1.42, 0.45]],
    belt: [[0.06, 1.12], [1.42, 1.12]], roof: [0.4, 1.4], pillars: [], tumble: 0.04, taperF: 0.03, taperR: 0, noseC: 0.04, tailC: 0,
    head: [{ x: 0.5, y: 0.78, w: 0.18, h: 0.12, r: 0.03 }], grille: [{ y: 0.95, w: 0.6, h: 0.08 }], tail: [], plateF: 0.6, plateR: 0.55, bed: { f0: 1.46, f1: 3.395, y: 0.68, h: 0.3 },
    colors: [0xf2f1ec, 0xf2f1ec, 0xdfe3e6], kw: 37, kg: 750, turn: 3.6, npc: true },
  elf: { generic: G.L('소형 트럭', '小型トラック'), name: 'ELF', maker: G.L('이스즈', 'いすゞ'), type: G.L('소형 트럭', '小型トラック'), L: 4.69, W: 1.695, H: 2.28, wb: 2.5, fo: 0.95, tr: 0.33, tw: 0.2, sill: 0.5,
    prof: [[0.03, 0.5], [0, 0.7], [0, 1.45], [0.05, 1.55], [0.2, 2.2], [0.35, 2.28], [1.7, 2.28], [1.75, 2.2], [1.75, 0.6]],
    belt: [[0.05, 1.55], [1.75, 1.55]], roof: [0.32, 1.72], pillars: [], tumble: 0.05, taperF: 0.03, taperR: 0, noseC: 0.05, tailC: 0,
    head: [{ x: 0.62, y: 0.86, w: 0.22, h: 0.16, r: 0.03 }], grille: [{ y: 1.18, w: 0.9, h: 0.25 }], tail: [], plateF: 0.6, plateR: 0.75, box: { f0: 1.85, f1: 4.69, y0: 0.95, y1: 2.9, W: 1.86 },
    colors: [0xf2f1ec], kw: 110, kg: 3000, turn: 5.2, npc: true }
};
G.PLAYABLE = ['nbox', 'jimny', 'yaris', 'sienta', 'prius', 'roadster', 'alphard'];
// names and looks: by default made-up ones (a class name, and a face of the game's own: lamps, grilles and tail
// lamps from gen); the setting 'brands' shows the real model names and faces instead (recognition only: no makers'
// marks, and no tie to any maker). Sizes, seat height and turning circles stay those of the real car either way
const realLook = () => !!(G.settings && G.settings.brands);
G.carName = id => { const s = G.CARS[id]; return realLook() ? s.name : s.generic; };
G.carMaker = id => realLook() ? G.CARS[id].maker : '';
const lookOf = G.carLook = id => { const s = G.CARS[id]; return realLook() || !s.gen ? s : (s.genSpec || (s.genSpec = Object.assign({}, s, s.gen))); };

// ---- 2D helpers in profile space (f, y)
const lerp = (a, b, t) => a + (b - a) * t;
function clipHalf(poly, a, b, keepAbove) {   // keep the side of line a->b above (or below) it
  const side = p => { const v = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); return keepAbove ? v : -v; };
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], sp = side(p), sq = side(q);
    if (sp >= 0) out.push(p);
    if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([lerp(p[0], q[0], t), lerp(p[1], q[1], t)]); }
  }
  return out.filter((p, i, a) => { const q = a[(i + 1) % a.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4; });
}
function silhouette(s) {
  const top = s.prof, fF = s.fo, fR = s.fo + s.wb, ar = s.tr + 0.05, ys = s.sill;
  const arch = (fc) => { const o = []; const t0 = Math.asin(Math.max(-1, Math.min(1, (ys - s.tr) / ar))); for (let k = 0; k <= 10; k++) { const t = lerp(t0, PI - t0, k / 10); o.push([fc + ar * Math.cos(t), s.tr + ar * Math.sin(t)]); } return o; };
  const bottom = [];
  const last = top[top.length - 1];
  if (!s.bed && !s.box) { bottom.push([Math.min(last[0] - 0.01, fR + ar + 0.02), Math.min(last[1], ys)]); bottom.push(...arch(fR)); }
  else bottom.push([last[0], ys]);
  bottom.push([fF + ar + 0.02, ys], ...arch(fF), [Math.max(top[0][0] + 0.01, fF - ar - 0.02), Math.min(top[0][1], ys)]);
  return top.concat(bottom);
}
const topY = (poly, f) => { let y = -1e9; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; if ((p[0] - f) * (q[0] - f) > 0 || p[0] === q[0]) continue; y = Math.max(y, lerp(p[1], q[1], (f - p[0]) / (q[0] - p[0]))); } return y; };
// profile height of a contour side at height y (front: smallest f, rear: largest f)
function contourF(poly, y, front) {
  let best = front ? 1e9 : -1e9;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    if ((p[1] - y) * (q[1] - y) > 0 || p[1] === q[1]) continue;
    const f = lerp(p[0], q[0], (y - p[1]) / (q[1] - p[1]));
    best = front ? Math.min(best, f) : Math.max(best, f);
  }
  return best;
}
function inset(poly, d) {   // inward offset of a convex-ish polygon
  let A = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; A += a[0] * b[1] - b[0] * a[1]; }
  const sg = A > 0 ? 1 : -1;
  return poly.map((p, i) => {
    const a = poly[(i - 1 + poly.length) % poly.length], b = poly[(i + 1) % poly.length];
    let n1 = [-(p[1] - a[1]), p[0] - a[0]], n2 = [-(b[1] - p[1]), b[0] - p[0]];
    const l1 = Math.hypot(...n1) || 1, l2 = Math.hypot(...n2) || 1; n1 = n1.map(v => v / l1 * sg); n2 = n2.map(v => v / l2 * sg);
    let m = [n1[0] + n2[0], n1[1] + n2[1]]; const ml = Math.hypot(...m) || 1; m = m.map(v => v / ml);
    const c = Math.max(0.4, m[0] * n1[0] + m[1] * n1[1]);
    return [p[0] + m[0] * d / c, p[1] + m[1] * d / c];
  });
}

// ---- body geometry per model (cached), with crease-angle vertex normal smoothing
const cache = {};
function smoothNormals(g, creaseDeg = 44) {
  const pos = g.attributes.position; if (!pos || !pos.count) return g;
  const p = pos.array, nTri = pos.count / 3, fnx = new Float32Array(nTri), fny = new Float32Array(nTri), fnz = new Float32Array(nTri), areaW = new Float32Array(nTri);
  const buckets = new Map();
  for (let t = 0; t < nTri; t++) {
    const i = t * 9, ax = p[i], ay = p[i + 1], az = p[i + 2], bx = p[i + 3], by = p[i + 4], bz = p[i + 5], cx = p[i + 6], cy = p[i + 7], cz = p[i + 8];
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1e-9;
    fnx[t] = nx / l; fny[t] = ny / l; fnz[t] = nz / l; areaW[t] = l;
    for (let k = 0; k < 3; k++) {
      const vi = t * 3 + k, q = i + k * 3;
      const key = `${Math.round(p[q] * 2500)}_${Math.round(p[q + 1] * 2500)}_${Math.round(p[q + 2] * 2500)}`;
      let b = buckets.get(key); if (!b) { b = []; buckets.set(key, b); } b.push(vi);
    }
  }
  const cosT = Math.cos(creaseDeg * PI / 180), nrm = new Float32Array(pos.count * 3);
  for (const list of buckets.values()) {
    for (let a = 0; a < list.length; a++) {
      const vi = list[a], ti = (vi / 3) | 0, x0 = fnx[ti], y0 = fny[ti], z0 = fnz[ti];
      let sx = 0, sy = 0, sz = 0;
      for (let b = 0; b < list.length; b++) {
        const tj = (list[b] / 3) | 0;
        if (x0 * fnx[tj] + y0 * fny[tj] + z0 * fnz[tj] >= cosT) { const w = areaW[tj]; sx += fnx[tj] * w; sy += fny[tj] * w; sz += fnz[tj] * w; }
      }
      const l = Math.hypot(sx, sy, sz) || 1;
      nrm[vi * 3] = sx / l; nrm[vi * 3 + 1] = sy / l; nrm[vi * 3 + 2] = sz / l;
    }
  }
  g.setAttribute('normal', new T.BufferAttribute(nrm, 3));
  return g;
}
function extrude(poly, width, bevel, steps) {
  const sh = new T.Shape(poly.map(p => new T.Vector2(p[0], p[1])));
  const g = new T.ExtrudeGeometry(sh, { depth: width - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.85, bevelSegments: 4, steps, curveSegments: 6 });
  return g.toNonIndexed();
}
function geoms(id) {
  const ck = id + (realLook() ? '' : '~');
  if (cache[ck]) return cache[ck];
  const s = lookOf(id), L = s.L, W = s.W, HL = L / 2;
  const sil = silhouette(s), [b0, b1] = s.belt;
  const lower = clipHalf(sil, b0, b1, false), upper = clipHalf(sil, b0, b1, true);
  const beltY = f => lerp(b0[1], b1[1], (f - b0[0]) / (b1[0] - b0[0]));
  const zone = 0.25 * L;
  // the rounded edges (bevels) push the outline out by their size; pull the nose and the tail back in by as much over
  // their last 25 cm, so the car is as long as its spec (and its collision box) and the wheel arches stay round
  const ends = (f, bev) => bev * (Math.max(0, Math.min(1, 1 - f / 0.25)) - Math.max(0, Math.min(1, 1 - (L - f) / 0.25)));
  // warp: profile (f,y) + lateral x -> car space (x, y, z) with z = f - L/2 (front at -z)
  const warpLow = (x, y, f) => {
    const t = Math.min(1, Math.abs(x) / (W / 2));
    let ws = 1, dz = ends(f, 0.075 * 0.85);
    if (f < zone) { const k = 1 - f / zone; ws -= s.taperF * k * k; dz += s.noseC * t * t * k * k; }
    if (f > L - zone) { const k = 1 - (L - f) / zone; ws -= s.taperR * k * k; dz -= s.tailC * t * t * k * k; }
    const yt = s.sill + 0.14; if (y < yt) ws *= 1 - 0.06 * (1 - y / yt);
    let yy = y; if (y > beltY(f) - 0.28) yy += 0.035 * (1 - t * t);
    if((s.bed||s.box)&&f<.26)yy=Math.min(yy,b0[1]-.012);
    return [x * ws, yy, f + dz - HL];
  };
  const Wg = W - 0.1 - 2 * s.tumble * 0.25;
  // (the roof's crown and bevel would stand 5 cm over the spec's height: the top comes down by as much)
  const warpUp = (x, y, f) => {
    const t = Math.min(1, Math.abs(x) / (Wg / 2)), b = beltY(f), k = Math.max(0, (y - b) / Math.max(0.2, s.H - b));
    return [x * (1 - s.tumble * k), y + (y > s.H - 0.25 ? 0.03 * (1 - t * t) : 0) - 0.054 * Math.min(1, k) ** 2, f + ends(f, 0.028 * 0.85) - HL];
  };
  const apply = (g, fn, width) => {
    const p = g.attributes.position;
    // (f, y, depth) -> (x, y, z): mirror the lateral axis so the swap stays a proper rotation and faces keep pointing out
    for (let i = 0; i < p.count; i++) { const [x, y, z] = fn(width / 2 - p.getZ(i), p.getY(i), p.getX(i)); p.setXYZ(i, x, y, z); }
    g.computeVertexNormals(); return g;
  };
  // split a geometry's triangles into buckets by a classifier on the unwarped triangle
  const split = (g, classify, names) => {
    const p = g.attributes.position.array, out = {}; for (const n of names) out[n] = [];
    for (let i = 0; i < p.length; i += 9) {
      const ax = p[i], ay = p[i + 1], az = p[i + 2], bx = p[i + 3], by = p[i + 4], bz = p[i + 5], cx = p[i + 6], cy = p[i + 7], cz = p[i + 8];
      const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      const k = classify((ax + bx + cx) / 3, (ay + by + cy) / 3, (az + bz + cz) / 3, nx, ny, nz, Math.min(ay, by, cy));
      out[k].push(ax, ay, az, bx, by, bz, cx, cy, cz);
    }
    const res = {};
    for (const n of names) { const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(out[n], 3)); res[n] = gg; }
    return res;
  };
  const o = {};
  // lower body: paint, black trim (inner wheel-arch liners facing the axle, sills, lower bumpers)
  const arch = (f, y, nx, ny) => [s.fo, s.fo + s.wb].some(fc => {
    const dx = f - fc, dy = y - s.tr;
    return Math.hypot(dx, dy) < s.tr + 0.14 && (dx * nx + dy * ny < -0.15);
  });
  const classify = (sx, sy, sz, nx, ny, nz, minY) => {
    if (Math.abs(nz) > 0.75) return 'paint';
    // the arch's rolled lip keeps the body colour, so the fender reads as a panel with a thickness; only the liner
    // deeper in, facing the tyre, is black
    if (arch(sx, sy, nx, ny) && sy < 2 * s.tr + 0.15) return Math.abs(nz) > 0.3 ? 'paint' : 'trim';
    if (ny < -0.5) return 'trim';
    if (Math.abs(nx) > 0.5 && minY < 0.3) return 'trim';   // lower bumper, decided per strip so the edge is clean
    return 'paint';
  };
  o.paint = []; o.trim = [];
  {
    const sp = split(extrude(lower, W, 0.075, 8), classify, ['paint', 'trim']);
    o.paint.push(smoothNormals(apply(sp.paint, warpLow, W - 0.15), 46));
    o.trim.push(smoothNormals(apply(sp.trim, warpLow, W - 0.15), 42));
  }
  // rugged off-road cladding & 3D fender flares for SUVs (e.g. Jimny) without slicing across wheel arches
  if (s.clad) {
    const arIn = s.tr + 0.04, arOut = s.tr + 0.125;
    for (const fc of [s.fo, s.fo + s.wb]) {
      const sh = new T.Shape(), t0 = Math.asin(Math.max(-0.9, Math.min(0.9, (s.sill - 0.02 - s.tr) / arIn)));
      for (let k = 0; k <= 12; k++) { const a = lerp(t0, PI - t0, k / 12); const x = Math.cos(a) * arOut, y = Math.sin(a) * arOut; k ? sh.lineTo(x, y) : sh.moveTo(x, y); }
      for (let k = 12; k >= 0; k--) { const a = lerp(t0, PI - t0, k / 12); sh.lineTo(Math.cos(a) * arIn, Math.sin(a) * arIn); }
      sh.closePath();
      for (const sd of [-1, 1]) {
        const fg = new T.ExtrudeGeometry(sh, { depth: 0.055, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 }).toNonIndexed();
        fg.rotateY(sd > 0 ? PI / 2 : -PI / 2);
        fg.translate(sd * (W / 2 - 0.02), s.tr, fc - HL);
        o.trim.push(smoothNormals(fg, 45));
      }
    }
    const sillLen = Math.max(0.2, s.wb - 2 * arOut + 0.12), sillZ = (s.fo + s.fo + s.wb) / 2 - HL;
    for (const sd of [-1, 1]) o.trim.push(new T.BoxGeometry(0.05, 0.11, sillLen).toNonIndexed().translate(sd * (W / 2 - 0.01), s.sill + 0.04, sillZ));
    o.trim.push(new T.BoxGeometry(W + 0.03, 0.19, 0.16).toNonIndexed().translate(0, s.sill + 0.05, -HL + 0.05));
    o.trim.push(new T.BoxGeometry(W + 0.03, 0.21, 0.15).toNonIndexed().translate(0, s.sill + 0.06, HL - 0.04));
  }
  // the body is a solid extrusion: open its top inside the glasshouse (the driver's own car gets its cockpit there,
  // the others the dark cabin below, seen through the glass)
  o.cabin = [];
  {
    const src = o.paint[0], p = src.attributes.position.array, nrm = src.attributes.normal.array, keep = [], keepN = [], cut = [], cutN = [], fEnd = Math.min(b1[0], L - 0.22) - 0.04;
    for (let i = 0; i < p.length; i += 9) {
      const cx = (p[i] + p[i + 3] + p[i + 6]) / 3, cy = (p[i + 1] + p[i + 4] + p[i + 7]) / 3, cz = (p[i + 2] + p[i + 5] + p[i + 8]) / 3, f = cz + HL;
      const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2];
      const ny = uz * vx - ux * vz, nl = Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx) || 1;
      const inCabin = f > b0[0] - 0.03 && f < fEnd && Math.abs(cx) < W / 2 - 0.085 && cy > beltY(f) - 0.1 && ny / nl > 0.45;
      for (let k = 0; k < 9; k++) (inCabin ? cut : keep).push(p[i + k]), (inCabin ? cutN : keepN).push(nrm[i + k]);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(keep, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(keepN, 3));
    o.paint[0] = o.paintOpenLow = g;
    const c = new T.BufferGeometry();
    c.setAttribute('position', new T.Float32BufferAttribute(cut, 3));
    c.setAttribute('normal', new T.Float32BufferAttribute(cutN, 3));
    o.cabin.push(c);
  }
  // glasshouse: glass, with the roof panel in body colour
  const upG = extrude(upper, Wg, 0.028, 6);
  // the roof panel runs between the profile vertices nearest the spec's roof span, so no face straddles the edge
  const snap = f => s.prof.reduce((b, p) => Math.abs(p[0] - f) < Math.abs(b - f) ? p[0] : b, s.prof[0][0]);
  const r0 = snap(s.roof[0]), r1 = snap(s.roof[1]), roofTop = f => topY(upper, f);
  const upS = split(upG, (sx, sy, sz, nx, ny, nz) => (Math.abs(nz) < 0.85 && sx > r0 && sx < r1 && sy > roofTop(sx) - 0.12) ? 'roof' : 'glass', ['roof', 'glass']);
  o.glass = [smoothNormals(apply(upS.glass, warpUp, Wg - 0.056), 38)];
  o.roof = [smoothNormals(apply(upS.roof, warpUp, Wg - 0.056), 46)];
  // window frame and pillars painted onto the glasshouse sides (planar after the linear tumblehome warp)
  const ring = (outer, inner) => { const pos = []; for (let i = 0; i < outer.length; i++) { const j = (i + 1) % outer.length, q = [outer[i], outer[j], inner[i], inner[j]]; for (const k of [0, 2, 1, 1, 2, 3]) pos.push(q[k][0], q[k][1]); } return pos; };
  const flatToSide = (pts2, side) => {   // 2D (f,y) triangles -> both side surfaces of the glasshouse
    const pos = [];
    for (let i = 0; i < pts2.length; i += 6) {
      const tri = [[pts2[i], pts2[i + 1]], [pts2[i + 2], pts2[i + 3]], [pts2[i + 4], pts2[i + 5]]];
      const ord = side > 0 ? [0, 2, 1] : [0, 1, 2];
      for (const k of ord) { const [f, y] = tri[k]; pos.push(...warpUp(side * (Wg / 2 + 0.004), y, f)); }
    }
    return pos;
  };
  const frameOuter = upper, frameInner = inset(upper, 0.075).map(p => [p[0], Math.max(p[1], beltY(p[0]) + 0.05)]);
  let fpos = [];
  const ringPos = ring(frameOuter, frameInner);
  // make each 2D triangle wind the same way before projecting
  const tri2 = []; for (let i = 0; i < ringPos.length; i += 6) { const a = [ringPos[i], ringPos[i + 1]], b = [ringPos[i + 2], ringPos[i + 3]], c = [ringPos[i + 4], ringPos[i + 5]]; const cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); tri2.push(...(cr >= 0 ? [...a, ...b, ...c] : [...a, ...c, ...b])); }
  const pil = []; for (const pf of s.pillars) { const yb = beltY(pf) + 0.04, yt = topY(upper, pf) - 0.05; const q = [[pf - 0.05, yb], [pf + 0.05, yb], [pf - 0.05, yt], [pf + 0.05, yt]]; for (const k of [0, 1, 2, 2, 1, 3]) pil.push(q[k][0], q[k][1]); }
  for (const side of [1, -1]) { fpos = fpos.concat(flatToSide(tri2, side)); }
  const pilPos = []; for (const side of [1, -1]) pilPos.push(...flatToSide(pil, side));
  const fr = new T.BufferGeometry(); fr.setAttribute('position', new T.Float32BufferAttribute(fpos, 3)); fr.computeVertexNormals();
  // the window frame shares the body paint; pillars behind doors are black
  o.paint.push(fr);
  const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(pilPos, 3)); pg.computeVertexNormals(); o.trim.push(pg);
  // the cabin of the other cars, seen through the glass: dashboard, steering wheel (right-hand drive), and the seats
  // with their headrests, front row at the driver's eye and the rows behind while the glasshouse lasts
  {
    const roofAt = f => topY(upper, f) - 0.07, ef = s.eye ? s.eye[2] : b0[0] + 1.13, ex = s.eye ? s.eye[0] : W * 0.22;
    const ey = s.eye ? s.eye[1] : Math.min(beltY(ef) + 0.4, roofAt(ef) - 0.1);
    const bx = (w, h, d, x, y, f, rx = 0) => { const g = new T.BoxGeometry(w, h, d).toNonIndexed(); if (rx) g.rotateX(rx); g.translate(x, y, f - HL); o.cabin.push(g); };
    bx(Wg - 0.14, 0.14, 0.42, 0, beltY(b0[0]) - 0.05, b0[0] + 0.12 + 0.21);
    const rows = [[ef, ey]];
    if (s.pillars.length && !s.bed && !s.box) for (let k = 1; k <= 2; k++) { const rf = ef + 0.9 * k; if (rf + 0.47 < b1[0] - 0.1) rows.push([rf, ey]); }
    for (const [rf, ry] of rows) {
      const hy = Math.min(ry + 0.06, roofAt(rf + 0.42) - 0.1);
      for (const sx of [-ex, ex]) { bx(0.46, 0.55, 0.11, sx, hy - 0.42, rf + 0.36, 0.16); bx(0.25, 0.17, 0.1, sx, hy, rf + 0.42); }
    }
    const sw = new T.TorusGeometry(0.17, 0.02, 5, 14).toNonIndexed(); sw.rotateX(-0.35); sw.translate(ex, ey - 0.345, ef - 0.44 - HL); o.cabin.push(sw);
  }
  // surface helpers for placing lamps, grilles and plates flush on the outer beveled nose and tail
  const bev = 0.075 * 0.85;
  const frontF = y => contourF(lower, y, true) - bev, rearF = y => contourF(lower, y, false) + bev;
  const onFace = (x, y, front) => { const f = front ? frontF(y) : rearF(y); const p = warpLow(x, y, f), p1 = warpLow(x - 0.05, y, f), p2 = warpLow(x + 0.05, y, f); return { p, ang: Math.atan2(p2[2] - p1[2], p2[0] - p1[0]) }; };
  o.onFace = onFace;
  // Fit each stack of optics to the actual beveled mesh once per model.
  // Sampling the profile independently for each lens used to bury the LEDs.
  const panels = [];
  for (const geo of [o.paint[0], o.trim[0]]) {
    const attr = geo.attributes.position;
    for (let i = 0; i < attr.count; i += 3) {
      const tri = [0, 1, 2].map(k => new T.Vector3().fromBufferAttribute(attr, i + k));
      if (tri.some(v => Math.abs(v.z) > HL - 0.4)) panels.push(tri);
    }
  }
  let mount;
  const fit = (x, y, front, w, h) => {
    const { p, ang } = onFace(x, y, front), sign = front ? -1 : 1;
    const ray = new T.Ray(new T.Vector3(), new T.Vector3(0, 0, -sign)), hit = new T.Vector3();
    let outer = -Infinity;
    for (const dx of [-0.48, 0, 0.48]) for (const dy of [-0.5, 0, 0.5]) {
      ray.origin.set(p[0] + dx * w, p[1] + dy * h, sign * (HL + 1));
      for (const [a, b, c] of panels) if (ray.intersectTriangle(a, b, c, false, hit))
        outer = Math.max(outer, sign * (hit.z - dx * w * Math.tan(ang)));
    }
    if (outer > HL - 0.4) p[2] = sign * outer;
    return { x, y, p, ang };
  };
  const lampShape = (l) => {
    if (l.round) { const sh = new T.Shape(); sh.absarc(0, 0, l.round, 0, PI * 2); return sh; }
    const w = l.w, h = l.h, r = Math.min(l.r ?? 0.02, h / 2, w / 2), sl = (l.slant || 0) * h;
    const sh = new T.Shape();
    sh.moveTo(-w / 2 + r, -h / 2); sh.lineTo(w / 2 - r, -h / 2); sh.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    sh.lineTo(w / 2 + sl, h / 2 - r); sh.quadraticCurveTo(w / 2 + sl, h / 2, w / 2 + sl - r, h / 2); sh.lineTo(-w / 2 + r, h / 2); sh.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); sh.lineTo(-w / 2, -h / 2 + r); sh.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    return sh;
  };
  const decal = (l, x, front, depth = 0.028, mirror = false, outOff = 0.012) => {
    const sh = lampShape(l), g = new T.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 5 }).toNonIndexed();   // (5 a corner: lamps a few cm round)
    if (mirror) g.scale(-1, 1, 1);
    const { p, ang, x: cx, y: cy } = mount || fit(x, l.y, front, l.w || 2*l.round, l.h || 2*l.round);
    // embed rear face slightly inside the curved panel so edges never gap, with front face standing proud by outOff
    if (front) g.rotateY(PI);
    g.translate(x - cx, l.y - cy, 0);
    g.rotateY(-ang);
    g.translate(p[0], p[1], p[2] + (front ? depth - outOff : -(depth - outOff)));
    if (mirror) { const n = g.attributes.position; for (let i = 0; i < n.count; i += 3) { const ax = n.getX(i + 1), ay = n.getY(i + 1), az = n.getZ(i + 1); n.setXYZ(i + 1, n.getX(i + 2), n.getY(i + 2), n.getZ(i + 2)); n.setXYZ(i + 2, ax, ay, az); } }
    g.computeVertexNormals(); return g;
  };
  o.head = []; o.tail = []; o.blL = []; o.blR = []; o.grille = []; o.chrome = [];
  for (const l of s.head) for (const sd of [-1, 1]) {
    // multi-layer headlamp: dark smoked bezel + satin chrome reflector bowl + dual projector lenses & upper DRL bar
    const bz = l.round ? { y: l.y, round: l.round + 0.018 } : { y: l.y, w: l.w + 0.03, h: l.h + 0.026, r: (l.r ?? 0.02) + 0.008, slant: l.slant };
    mount = fit(sd*l.x, l.y, true, bz.w || 2*bz.round, bz.h || 2*bz.round);
    o.grille.push(decal(bz, sd * l.x, true, 0.026, sd < 0, 0.010));
    if (l.round) {
      o.chrome.push(decal({ y: l.y, round: l.round + 0.006 }, sd * l.x, true, 0.029, false, 0.013));
      o.grille.push(decal({ y: l.y, round: l.round * 0.88 }, sd * l.x, true, 0.031, false, 0.015));
      o.head.push(decal({ y: l.y, round: l.round * 0.68 }, sd * l.x, true, 0.034, false, 0.018));
    } else {
      o.chrome.push(decal({ y: l.y, w: l.w * 0.96, h: l.h * 0.9, r: l.r ?? 0.018, slant: l.slant }, sd * l.x, true, 0.029, sd < 0, 0.013));
      o.grille.push(decal({ y: l.y - l.h * 0.06, w: l.w * 0.88, h: l.h * 0.72, r: (l.r ?? 0.018) * 0.8, slant: l.slant }, sd * l.x, true, 0.031, sd < 0, 0.015));
      // upper LED DRL signature bar + twin inner projector optics
      o.head.push(decal({ y: l.y + l.h * 0.33, w: l.w * 0.9, h: Math.max(0.018, l.h * 0.2), r: 0.008, slant: l.slant }, sd * l.x, true, 0.034, sd < 0, 0.018));
      const pr = Math.min(l.h * 0.26, l.w * 0.18);
      if (pr > 0.016) for (const ox of [-l.w * 0.2, l.w * 0.18]) o.head.push(decal({ y: l.y - l.h * 0.07, round: pr }, sd * (l.x + ox), true, 0.035, false, 0.019));
      else o.head.push(decal({ y: l.y - l.h * 0.08, w: l.w * 0.76, h: l.h * 0.46, r: 0.01, slant: l.slant }, sd * l.x, true, 0.034, sd < 0, 0.018));
    }
    const bl = { y: l.y - (l.round ? l.round + 0.045 : l.h / 2 + 0.027), w: 0.095, h: 0.027, r: 0.012 };
    const bx = sd * (l.x + (l.w || 0.1) * 0.28);
    mount = fit(bx, bl.y, true, bl.w, bl.h);
    o.trim.push(decal({ ...bl, w: 0.114, h: 0.044 }, bx, true));
    (sd < 0 ? o.blL : o.blR).push(decal(bl, bx, true, 0.028, false, 0.016));
    mount = null;
  }
  for (const l of s.tail) {
    if (l.x === 0) { o.tail.push(decal(l, 0, false, 0.026, false, 0.014)); continue; }
    for (const sd of [-1, 1]) {
      const tbz = { y: l.y, w: l.w + 0.018, h: l.h + 0.018, r: (l.r ?? 0.02) + 0.005 };
      mount = fit(sd*l.x, l.y, false, tbz.w, tbz.h);
      o.trim.push(decal(tbz, sd * l.x, false, 0.025, sd < 0, 0.010));
      o.tail.push(decal(l, sd * l.x, false, 0.03, sd < 0, 0.015));
      // crisp clear reverse-lamp insert inside the combination tail lamp
      const revY = l.h > 0.22 ? l.y - l.h * 0.14 : l.y + l.h * 0.18;
      o.head.push(decal({ y: revY, w: l.w * 0.74, h: Math.min(0.045, l.h * 0.24), r: 0.006 }, sd * l.x, false, 0.033, sd < 0, 0.017));
      mount = null;
      const bl = { y: l.y - l.h / 2 - 0.038, w: Math.min(0.14, l.w), h: 0.044, r: 0.01 };
      (sd < 0 ? o.blL : o.blR).push(decal(bl, sd * l.x, false, 0.028, false, 0.014));
    }
  }
  for (let gi = 0; gi < s.grille.length; gi++) {
    const gr = s.grille[gi];
    mount = fit(0, gr.y, true, gr.w, gr.h);
    const g = decal({ y: gr.y, w: gr.w, h: gr.h, r: 0.035 }, 0, true, 0.095, false, 0.012);
    (gr.chrome ? o.chrome : o.grille).push(g);
    if (!gr.chrome && !gr.slots) {
      if (gr.y > 0.55) o.chrome.push(decal({ y: gr.y + gr.h * 0.3, w: gr.w * 0.96, h: 0.022, r: 0.008 }, 0, true, 0.03, false, 0.016));
      const nSlats = Math.max(1, Math.min(3, Math.round(gr.h / 0.065)));
      for (let k = 1; k <= nSlats; k++) o.trim.push(decal({ y: gr.y - gr.h / 2 + k * gr.h / (nSlats + 1), w: gr.w * 0.92, h: 0.012, r: 0.004 }, 0, true, 0.03, false, 0.015));
    }
    if (gr.slots) for (let k = 0; k < gr.slots; k++) o.chrome.push(decal({ y: gr.y, w: 0.032, h: gr.h * 0.82, r: 0.01 }, (k - (gr.slots - 1) / 2) * gr.w / gr.slots, true, 0.03, false, 0.016));
    if (gr.chrome) for (let k = 0; k < 4; k++) o.grille.push(decal({ y: gr.y - gr.h * 0.35 + k * gr.h * 0.23, w: gr.w * 0.92, h: 0.035, r: 0.01 }, 0, true, 0.03, false, 0.016));
    // front nose chrome emblem badge on the upper grille
    if (gi === 0) o.chrome.push(decal({ y: gr.y + (gr.h > 0.25 ? gr.h * 0.24 : 0), w: 0.086, h: 0.058, r: 0.026 }, 0, true, 0.034, false, 0.019));
  }
  mount = null;
  // Recessed outboard intakes and a satin blade below the lamp clusters.
  if (['nbox','sienta','yaris','roadster','prius'].includes(id)) {
    const sport = id === 'roadster' || id === 'prius';
    for (const sd of [-1,1]) {
      const x = sd*W*.35, y = sport ? .35 : .435;
      const w = sport ? .16 : .135, h = sport ? .096 : .146;
      mount = fit(x,y,true,w,h);
      o.grille.push(decal({y,w,h,r:.027,slant:.12}, x,true,.055,sd<0,.012));
      o.chrome.push(decal({y:y-.018,w:w*.79,h:.014,r:.006},x,true,.03,false,.017));
    }
    mount = null;
  }
  // rear architectural details (tailgate garnish, chrome badge, recessed plate pocket, bumper reflectors, CHMSL, rear wiper, shutlines & shark-fin)
  if (!s.bed && !s.box) {
    const py = s.plateR;
    o.trim.push(decal({ y: py + 0.01, w: 0.52, h: 0.23, r: 0.022 }, 0, false, 0.02, false, 0.007));
    o.chrome.push(decal({ y: py + 0.145, w: 0.44, h: 0.026, r: 0.008 }, 0, false, 0.028, false, 0.014));
    o.chrome.push(decal({ y: Math.min(beltY(b1[0]) - 0.06, py + 0.235), w: 0.082, h: 0.054, r: 0.024 }, 0, false, 0.03, false, 0.016));
    // lower rear bumper reflectors & subtle diffuser trim bar
    const ry = Math.max(s.sill + 0.06, 0.35), rx = Math.min(W * 0.37, W / 2 - 0.14);
    for (const sd of [-1, 1]) o.tail.push(decal({ y: ry, w: 0.13, h: 0.024, r: 0.006 }, sd * rx, false, 0.026, false, 0.013));
    o.trim.push(decal({ y: s.sill + 0.025, w: W * 0.62, h: 0.045, r: 0.012 }, 0, false, 0.024, false, 0.010));
    // high-mount third brake light & rear glass wiper on hatchbacks / wagons / minivans
    const rearWagon = L - s.roof[1] < 0.68 && s.H > 1.44;
    if (rearWagon) {
      const wy = beltY(b1[0]) + 0.055, { p: wp, ang: wa } = onFace(0.02, Math.min(beltY(b1[0]) - 0.02, wy), false);
      const wg = new T.BoxGeometry(0.31, 0.018, 0.022).toNonIndexed();
      wg.rotateZ(-0.08); wg.rotateY(-wa); wg.translate(wp[0] + 0.13, wy, wp[2] + 0.016);
      o.trim.push(wg);
      const pivot = new T.CylinderGeometry(0.018, 0.022, 0.026, 10).rotateX(PI / 2).toNonIndexed();
      pivot.translate(wp[0], wy - 0.01, wp[2] + 0.015); o.trim.push(pivot);
      const chmsl = new T.BoxGeometry(0.24, 0.022, 0.022).toNonIndexed();
      chmsl.translate(0, s.H - 0.075, s.roof[1] - HL + 0.055); o.tail.push(chmsl);
    }
    // vertical door & tailgate shutlines so white/light body sides read as real stamped panels
    const doorFs = [b0[0] + 0.14, ...s.pillars, Math.min(b1[0] - 0.16, s.fo + s.wb - s.tr - 0.08)];
    for (const df of doorFs) {
      if (df <= s.fo + s.tr + 0.04 || df >= L - 0.25) continue;
      const yTop = beltY(df) - 0.02, yBot = s.sill + 0.05, h = yTop - yBot;
      if (h < 0.22) continue;
      for (const sd of [-1, 1]) {
        const pMid = warpLow(sd * (W / 2), (yTop + yBot) / 2, df);
        const sl = new T.BoxGeometry(0.008, h, 0.007).toNonIndexed();
        sl.translate(pMid[0] + sd * 0.001, pMid[1], pMid[2]); o.trim.push(sl);
      }
    }
    // horizontal tailgate shutline across the rear
    {
      const ty = Math.max(s.sill + 0.18, py - 0.15);
      o.trim.push(decal({ y: ty, w: W * 0.78, h: 0.007, r: 0.002 }, 0, false, 0.022, false, 0.008));
    }
    // sleek body-coloured roof shark-fin antenna on modern hatchbacks/sedans/minivans
    if (!s.taxi && id !== 'jimny' && id !== 'roadster' && id !== 'hiace') {
      const finS = new T.Shape(); finS.moveTo(-0.07, 0); finS.quadraticCurveTo(0.01, 0.055, 0.065, 0.058); finS.lineTo(0.08, 0); finS.closePath();
      const fin = new T.ExtrudeGeometry(finS, { depth: 0.026, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 2 }).toNonIndexed();
      fin.translate(0, 0, -0.013); fin.rotateY(-PI / 2);
      const rf = Math.max(s.roof[0] + 0.2, s.roof[1] - 0.24);
      fin.translate(0, topY(upper, rf) - 0.04, rf - HL);
      o.paint.push(smoothNormals(fin, 45));
    }
  }
  // plates with black mounting bracket
  const plate = (front) => {
    const y = front ? s.plateF : s.plateR;
    mount = fit(0, y, front, 0.346, 0.178);
    const { p } = mount;
    // The 4WD rear plate sits on the bumper below its spare wheel.
    if (s.spare && !front) p[2] = HL + .025;
    if (front) for (const gr of s.grille) {
      if (Math.abs(gr.y - y) < gr.h / 2 + 0.09) p[2] = Math.min(p[2], fit(0, gr.y, true, gr.w, gr.h).p[2]);
    }
    o.trim.push(decal({ y, w: 0.346, h: 0.178, r: 0.012 }, 0, front, 0.044, false, 0.025));
    mount = null;
    const g = new T.PlaneGeometry(0.33, 0.165); if (front) g.rotateY(PI);
    g.translate(p[0], p[1], p[2] + (front ? -0.029 : 0.029)); return g;
  };
  o.plate = [plate(true), plate(false)];
  // door mirrors on the A-pillar base (kept out of paintOpen so the player's car builds unobstructed side mirrors in car.js)
  const mf = s.belt[0][0] + 0.18, my = s.belt[0][1] + 0.1;
  const mSh = new T.Shape(); mSh.moveTo(-0.08, -0.055); mSh.quadraticCurveTo(0.08, -0.06, 0.09, 0.01); mSh.quadraticCurveTo(0.08, 0.065, -0.06, 0.06); mSh.quadraticCurveTo(-0.095, 0.02, -0.08, -0.055);
  for (const sd of [-1, 1]) {
    const cap = new T.ExtrudeGeometry(mSh, { depth: 0.13, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.016, bevelSegments: 3 }).toNonIndexed();
    cap.rotateY(sd > 0 ? PI / 2 : -PI / 2);
    cap.translate(sd * (W / 2 + (sd > 0 ? 0.01 : 0.14)), my, mf - HL);
    o.paint.push(smoothNormals(cap, 50));
    const arm = new T.BoxGeometry(0.09, 0.028, 0.045).toNonIndexed(); arm.translate(sd * (W / 2 - 0.01), my - 0.045, mf - HL + 0.01); o.trim.push(arm);
    // exterior door handles
    if (!s.bed && !s.box) {
      const dhF = lerp(s.belt[0][0], s.belt[1][0], 0.36), dhY = beltY(dhF) - 0.09;
      o.chrome.push(new T.BoxGeometry(0.026, 0.032, 0.15).toNonIndexed().translate(sd * (W / 2 - 0.005), dhY, dhF - HL));
      if (s.pillars.length) {
        const dhF2 = lerp(s.belt[0][0], s.belt[1][0], 0.62), dhY2 = beltY(dhF2) - 0.09;
        o.chrome.push(new T.BoxGeometry(0.026, 0.032, 0.15).toNonIndexed().translate(sd * (W / 2 - 0.005), dhY2, dhF2 - HL));
      }
    }
  }
  // cargo: kei-truck bed with gates, or a box body
  if (s.bed) {
    const b = s.bed, len = b.f1 - b.f0, zc = (b.f0 + b.f1) / 2 - HL;
    o.bed = [G.box(W - 0.02, 0.06, len, 0, b.y, zc, 1, 1), G.box(0.03, b.h, len, -(W / 2 - 0.02), b.y + b.h / 2, zc, 1, 1), G.box(0.03, b.h, len, W / 2 - 0.02, b.y + b.h / 2, zc, 1, 1), G.box(W - 0.02, b.h, 0.03, 0, b.y + b.h / 2, b.f1 - HL - 0.02, 1, 1), G.box(W - 0.02, 0.5, 0.04, 0, b.y + 0.25 + 0.3, b.f0 - HL + 0.03, 1, 1)];
    o.trim.push(G.box(0.8, 0.2, len, 0, b.y - 0.15, zc, 1, 1));
    for (const sd of [-1, 1]) o.tail.push(new T.BoxGeometry(0.16, 0.08, 0.03).toNonIndexed().translate(sd * 0.55, b.y - 0.1, b.f1 - HL - 0.015));
  }
  if (s.box) {
    const b = s.box, len = b.f1 - b.f0, zc = (b.f0 + b.f1) / 2 - HL;
    o.cargo = [G.box(b.W, b.y1 - b.y0, len, 0, (b.y0 + b.y1) / 2, zc, 1, 1)];
    o.trim.push(G.box(0.9, 0.25, len, 0, b.y0 - 0.2, zc, 1, 1));
    for (const sd of [-1, 1]) o.tail.push(new T.BoxGeometry(0.2, 0.1, 0.03).toNonIndexed().translate(sd * 0.75, b.y0 - 0.15, b.f1 - HL - 0.015));
  }
  // Commercial vehicles: cargo seams, bed latches, safety rails and reflectors.
  // Merge into the existing materials once per model.
  if(s.box||s.bed){
    const b=s.box||s.bed, half=(b.W||W)/2, len=b.f1-b.f0, mid=(b.f0+b.f1)/2-HL;
    const low=s.box?b.y0:b.y, high=s.box?b.y1:b.y+b.h;
    const rail=(key,x,y,z,w,h,d)=>o[key].push(new T.BoxGeometry(w,h,d).translate(x,y,z));
    const ey=b0[1],cab=b0[0]+(b1[0]-b0[0])*.84;
    rail('trim',0,ey-.012,-HL+.052,W-.113,.083,.084);
    // Leave the number plate clear on the shorter cab-over bumper.
    const wing=(W*.9-.391)*.5;
    for(const sd of [-1,1]){
      const x=sd*(.196+wing*.5);
      rail('trim',x,s.sill+.057,-HL-.004,wing,.104,.044);
      rail('chrome',x,s.sill+.098,-HL-.031,wing*.95,.013,.024);
    }
    for(const side of [-1,1]){
      const wx=side*(W*.5-.014);
      rail('trim',wx,ey-.116,cab-HL,.043,.069,.199);
      rail('chrome',wx+side*.013,ey-.104,cab-HL,.046,.018,.162);
      rail('trim',wx,ey-.25,b1[0]-.18-HL,.017,.43,.009);
      rail('trim',wx,ey-.033,(b1[0]+b0[0])*.5-HL,.015,.032,b1[0]-b0[0]-.206);
      rail('trim',side*.293,ey+.038,-HL+.019,.49,.017,.026);
      rail('trim',side*(W*.5-.136),s.tr*1.66,s.fo+s.wb-HL,.237,.29,.28);
      rail('trim',side*(W*.5-.135),s.tr*2+.039,s.fo+s.wb-HL,.26,.081,s.tr*2.55);
      const x=side*half;
      for(const y of [low,high])rail('chrome',x,y,mid,.032,.044,len);
      for(const f of [b.f0+.043,b.f1-.054])rail('trim',x, (low+high)*.5,f-HL,.018,high-low,.054);
      for(let j=0;j<3;j++){
        const z=mid+(j-1)*len*.39;
        rail('chrome',x,low+.047,z,.055,.077,.117);
        rail('tail',side*half*.73,low+.084+j*(high-low-.15)*.5,HL+.009,.13,.032,.015);
      }
      if(s.box){
        for(let j=0;j<13;j++)rail('chrome',x,low+.17+j*.13,mid,.012,.019,len-.16);
        for(const y of [low-.21,low-.39])rail('trim',side*(half-.109),y,mid-.63,.048,.05,1.18);
        rail('chrome',side*.39,(low+high)/2,HL+.026,.031,high-low,.039);
        rail('chrome',side*.48,low+.5,HL+.048,.205,.038,.026);
      }
      rail('trim',side*(W*.5-.11),.24,s.fo+s.wb-HL+s.tr+.035,.214,.33,.046);
    }
    rail('trim',0,(low+high)/2,HL+.004,.018,high-low,.01);
    rail('chrome',0,low-.04,HL,.95*W,.075,.058);
  }
  if (s.spare) {
    const g = smoothNormals(new T.CylinderGeometry(0.33, 0.33, 0.19, 28).rotateX(PI / 2).toNonIndexed(), 50); g.translate(0, 0.98, HL + 0.115); o.trim.push(g);
    const cap = smoothNormals(new T.CylinderGeometry(0.245, 0.26, 0.035, 28).rotateX(PI / 2).toNonIndexed(), 50); cap.translate(0, 0.98, HL + 0.205); o.paint.push(cap);
    const badge = new T.CylinderGeometry(0.048, 0.048, 0.012, 18).rotateX(PI / 2).toNonIndexed(); badge.translate(0, 0.98, HL + 0.222); o.chrome.push(badge);
  }
  // wheels: smooth-shaded rounded tyre + brake rotor hub + sculpted 5-spoke alloy face
  const tyre = smoothNormals(new T.LatheGeometry([[0.58, -0.5], [0.85, -0.5], [0.96, -0.41], [1, -0.22], [1, 0.22], [0.96, 0.41], [0.85, 0.5], [0.58, 0.5]].map(([r, y]) => new T.Vector2(r * s.tr, y * s.tw)), 28).rotateZ(PI / 2).toNonIndexed(), 52);
  const rimS = new T.Shape(); rimS.absarc(0, 0, s.tr * 0.63, 0, PI * 2);
  const hole = a => {
    const h = new T.Path(), inner = s.tr*.235, outer = s.tr*.548;
    h.absarc(0, 0, outer, a, a+.96);
    h.lineTo(Math.cos(a+.80)*inner, Math.sin(a+.80)*inner);
    h.absarc(0, 0, inner, a+.80, a+.16, true);
    return h;
  };
  for (let k = 0; k < 5; k++) rimS.holes.push(hole(k * PI * 2 / 5 + 0.2));
  // (about 1500 triangles, not 2800: four on every car in town, parked ones included; a 16-sided rim still reads round)
  const rimFace = smoothNormals(new T.ExtrudeGeometry(rimS, { depth: 0.032, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 1, curveSegments: 8 }).toNonIndexed(), 42);
  const hub = smoothNormals(new T.CylinderGeometry(s.tr * 0.52, s.tr * 0.52, s.tw * 0.78, 18).rotateZ(PI / 2).toNonIndexed(), 50);
  o.tyre = tyre; o.rimFace = rimFace; o.hub = hub;
  // Polished lip, center cap and five lug nuts share the rim draw call.
  const alloy = [rimFace, new T.TorusGeometry(s.tr*.605, .009, 5, 36).translate(0,0,.036),
    new T.CylinderGeometry(.044,.044,.014,18).rotateX(PI/2).translate(0,0,.043)];
  for (let k=0; k<5; k++) {
    const a = 2*PI*k/5, d = s.tr*.18;
    alloy.push(new T.CylinderGeometry(.009,.012,.012,6).rotateX(PI/2).translate(d*Math.cos(a),d*Math.sin(a),.044));
  }
  o.alloy = U.mergeBufferGeometries(alloy.map(g => g.index ? g.toNonIndexed() : g));
  o.wheelPos = [];
  // Keep one track width for traffic, the player's car and the showroom.
  const trackInset = ['nbox','sienta','alphard'].includes(id) ? .033 : G.PLAYABLE.includes(id) ? .021 : 0;
  for (const f of [s.fo, s.fo + s.wb]) for (const sd of [-1, 1]) o.wheelPos.push([sd * (W / 2 - s.tw * 0.55 - trackInset), s.tr, f - HL, sd, f === s.fo]);
  o.shadow = new T.PlaneGeometry(W + 0.68, L + 0.78).rotateX(-PI / 2).translate(0, 0.02, 0);
  // cockpit reference points: top of the windscreen and the glasshouse half-width at belt / roof
  const ws = s.prof.find(p => p[0] > b0[0] && p[1] >= s.H - 0.07) || [s.roof[0], s.H];
  o.cockpit = { wsTop: ws, gBelt: Wg / 2, gRoof: Wg / 2 * (1 - s.tumble) };
  // paintOpen omits the flat side-frame overlay & blocky exterior mirror so the cockpit has clean single A-pillars & clear mirrors
  o.paintOpen = [o.paintOpenLow]; delete o.paintOpenLow;
  for (const k of ['paint', 'paintOpen', 'trim', 'cabin', 'glass', 'roof', 'head', 'tail', 'blL', 'blR', 'grille', 'chrome', 'plate', 'bed', 'cargo']) if (o[k]) o[k] = o[k].length ? U.mergeBufferGeometries(o[k].map(g => { const n = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(n.attributes)) if (a !== 'position' && a !== 'normal' && !(k === 'plate' && a === 'uv')) n.deleteAttribute(a); if (!n.attributes.normal) n.computeVertexNormals(); return n; })) : null;
  // the black parts with the cabin, for every car but the driver's own (one draw, the same material)
  o.trimCab = U.mergeBufferGeometries([o.trim, o.cabin]); delete o.cabin;
  return (cache[ck] = o);
}
G.carGeoms = geoms;
G.smoothNormals = smoothNormals;

// the glass: dark, but never a flat black hole: the sky shows in the glass that faces up (the windscreen, the rear
// window) and fades toward the bottom of the side windows, as a real car's glass reflects the sky above it
// A soft skirt plus four dense contact points, baked once per playable model.
// Keep the existing single transparent plane, even on the lowest detail setting.
const footprints=new Map();
function footprint(id,s,wheels) {
  if(footprints.has(id)) return footprints.get(id);
  const w=s.W+.68,l=s.L+.78;
  const map=G.tex(128,256,(ctx,n,m)=>{
    const im=ctx.createImageData(n,m);
    for(let v=0;v<m;v++) for(let u=0;u<n;u++){
      const x=((u+.5)/n-.5)*w,z=((v+.5)/m-.5)*l;
      const dx=Math.max(0,Math.abs(x)-s.W*.32), dz=Math.max(0,Math.abs(z)-s.L*.37);
      let opacity=.72*Math.exp(-10*dx*dx-6*dz*dz);
      for(const [wx,,wz] of wheels){
        opacity+=.78*Math.exp(-60*(x-wx)**2-24*(z-wz)**2);
      }
      im.data[(v*n+u)*4+3]=Math.min(.96,opacity)*255;
    }
    ctx.putImageData(im,0,0);
  },false);
  const mat=M.shadow.clone();mat.map=map; footprints.set(id,mat);return mat;
}
const glassMat = new T.MeshPhysicalMaterial({ color: G.C(0x07111e), roughness: 0.09, metalness: 0.08, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 2.3 });
glassMat.onBeforeCompile = sh => {
  sh.uniforms.uGlassLight=G.glassLight ||= {value:1};
  sh.fragmentShader = 'uniform float uGlassLight;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  { vec3 skyRay=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix); float up=smoothstep(-.05,.55,skyRay.y); float band=1.-smoothstep(.01,.11,abs(skyRay.y-.26)); totalEmissiveRadiance += (vec3(.025,.063,.105)*up + vec3(.036,.044,.056)*band)*uGlassLight; }')
    // tinted, not opaque: the seats and headrests show through, as through real glass; what it reflects (and the
    // glass seen at a grazing angle) stays solid, the way three's transmission stub keeps reflections
    .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'float gRef = linearToRelativeLuminance( reflectedLight.directSpecular + reflectedLight.indirectSpecular ), gFr = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 3.0 );\n  gl_FragColor = vec4( outgoingLight, saturate( 0.6 + 0.4 * gFr + 1.6 * gRef ) );');
};
glassMat.transparent = true;
const M = {
  glass: glassMat,
  // the same dark glass, opaque, for a shop's door (nothing is built behind it)
  glassSolid: new T.MeshPhysicalMaterial({ color: G.C(0x0c151e), roughness: 0.06, metalness: 0.08, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 2.3 }),
  trim: G.std(0x181a1d, { roughness: 0.68, envMapIntensity: 0.6 }),
  tyre: G.std(0x191a1c, { roughness: 0.88, envMapIntensity: 0.45 }), rim: G.std(0x8994a1, { metalness: 0.81, roughness: 0.28, envMapIntensity: 1.28 }), hub: G.std(0x1d222a, { metalness: 0.6, roughness: 0.42 }),
  head: new T.MeshPhysicalMaterial({ color: G.C(0xf8f6ef), emissive: G.C(0x899aae), roughness: 0.06, metalness: 0.25, clearcoat: 1, envMapIntensity: 1.8 }),
  tailOff: new T.MeshPhysicalMaterial({ color: G.C(0x881316), roughness: 0.14, metalness: 0.15, clearcoat: 1, envMapIntensity: 1.4 }), tailOn: new T.MeshBasicMaterial({ color: G.C(0xff2c1a), toneMapped: false }),
  ambOff: G.std(0x8f5e16, { roughness: 0.25 }), ambOn: new T.MeshBasicMaterial({ color: G.C(0xffa61a), toneMapped: false }),
  grille: G.std(0x111316, { roughness: 0.48, metalness: 0.35 }), chrome: G.std(0xe2e5e8, { metalness: 0.96, roughness: 0.1, envMapIntensity: 1.8 }),
  bed: G.std(0xe9ebec, { roughness: 0.42, metalness: 0.22 }), cargo: G.std(0xdfe2e5, { metalness: 0.38, roughness: 0.42 }),
  shadow: new T.MeshBasicMaterial({ map: X.shadow, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })
};
M.plates = { white: G.std(0xffffff, { map: X.plate('#f4f4f0', '#1c6b3a'), roughness: 0.38 }), yellow: G.std(0xffffff, { map: X.plate('#f3d33c', '#1a1a1a', true), roughness: 0.38 }), green: G.std(0xffffff, { map: X.plate('#1c6b3a', '#f4f4f0'), roughness: 0.38 }) };
G.carMat = M;
const paints = {};
// pearl-calibrated automotive clearcoat: ultra-bright whites step down slightly in diffuse albedo so sky reflections & specular highlights pop instead of clipping flat white
const pearlCol = hex => {
  const c = G.C(hex);
  if (c.r > 0.78 && c.g > 0.78 && c.b > 0.74) c.multiplyScalar(0.65);
  return c;
};
G.pearlCol = pearlCol;
const paintOf = G.carPaint = c => paints[c] || (paints[c] = new T.MeshPhysicalMaterial({ color: pearlCol(c), metalness: 0.39, roughness: 0.245, clearcoat: 1, clearcoatRoughness: 0.068, envMapIntensity: 1.59 }));
const taxiSign = G.tex(128, 64, (g) => { g.fillStyle = '#f7f3e3'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#1d2340'; g.font = '900 30px "M PLUS 1p",Arial'; g.textAlign = 'center'; g.fillText('TAXI', 64, 44); }, false);

// Clear lacquer and tinted glass use a local panoramic reflection layer in
// addition to PMREM. Traffic shares the original cheap material; the circuit
// supplies its own per-track sky. Keep cache keys independent of paint colour.
const finishes={city:new WeakMap(),studio:new WeakMap()};
function finish(src,studio,glazing){
  const scene=studio?'studio':'city', cache=finishes[scene];
  if(cache.has(src))return cache.get(src);
  const mat=src.clone();
  const probe=studio?(X.bayStudio ||= G.photo('bay-studio.webp','#161c28',null,{wrap:false})):
    (X.streetProbe ||= G.photo('street-probe.webp','#303846',null,{wrap:false}));
  mat.envMapIntensity=glazing?.83:studio?1.12:1.19;
  mat.roughness=glazing?.082:.217;
  if(!glazing){
    mat.metalness=.51;
    mat.clearcoatRoughness=.062;
    if(mat.color.r>mat.color.g*2.1)mat.color.multiply(new T.Color(1.07,.54,.63));
  }
  mat.customProgramCacheKey=()=>scene+(glazing?' glass':' pearl');
  mat.onBeforeCompile=sh=>{
    if(glazing)src.onBeforeCompile(sh);
    sh.uniforms.uProbe={value:probe};
    sh.uniforms.uProbeLight=G.glassLight ||= {value:1};
    sh.fragmentShader='uniform sampler2D uProbe; uniform float uProbeLight;\n'+sh.fragmentShader.replace('#include <tonemapping_fragment>',`
      vec3 specDir=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float az=atan(specDir.x,-specDir.z)*.159155+.5;
      float elev=asin(clamp(specDir.y,-1.,1.))*.31831;
      float fresnel=pow(1.-max(0.,dot(normalize(vViewPosition),normal)),3.);
      ${studio?`
      vec2 coord=vec2(1.-abs(2.*az-1.),clamp(.42+elev*1.26,.012,.988));
      vec3 localSky=pow(texture2D(uProbe,coord).rgb,vec3(2.2));
      float strip=1.-smoothstep(.007,.016,abs(elev-.109-.029*cos(az*18.85)));
      localSky+=vec3(1.22,1.39,1.6)*strip*smoothstep(.13,.27,abs(specDir.x));
      `:`
      vec2 coord=vec2(az,.464+elev*.95);
      vec3 localSky=pow(texture2D(uProbe,coord).rgb,vec3(2.2));
      localSky*=mix(vec3(.08,.116,.187),vec3(1.),uProbeLight);
      `}
      ${glazing?`
      gl_FragColor.rgb=gl_FragColor.rgb*.38+localSky*(.23+.36*fresnel);
      gl_FragColor.a=clamp(gl_FragColor.a+.09,.71,1.);
      `:`
      float lower=smoothstep(-.54,.42,specDir.y);
      gl_FragColor.rgb*=.56+.31*lower;
      gl_FragColor.rgb+=localSky*(.074+.38*fresnel+.23*diffuseColor.rgb);
      `}
      #include <tonemapping_fragment>`);
  };
  cache.set(src,mat);return mat;
}
// Near traffic keeps a rolled alloy lip and distinct radial silhouettes in
// one rim draw. The garage still uses the owner's selected wheel hardware.
function streetWheel(base,s,id){
  if(base.streetWheel)return base.streetWheel;
  const R=s.tr,n=s.box||s.bed?6:s.taxi||id==='alphard'?10:id==='prius'||id==='roadster'?8:5;
  const ring=new T.TorusGeometry(R*.607,.013,4,29).translate(0,0,.026);
  const cap=new T.CylinderGeometry(R*.184,R*.248,.04,12).rotateX(Math.PI/2).translate(0,0,.019);
  const parts=[ring,cap];
  for(let i=0;i<n;i++){
    const a=i*2*Math.PI/n;
    const spoke=new T.BoxGeometry(n<7?.041:.022,R*.48,.021);
    spoke.rotateZ(.13).translate(0,.387*R,.019).rotateZ(a);
    parts.push(spoke);
  }
  return base.streetWheel=U.mergeBufferGeometries(parts.map(g=>g.toNonIndexed()));
}
// Static tyres, wheels, trim and lights can share one vertex-coloured draw.
// Preserve separate glass, paint, plate and ground contact passes.
const parkedTrim=G.std(0xffffff,{vertexColors:true,metalness:.27,roughness:.43});
function parkedParts(o,base,s,id){
  if(o.parkedParts)return o.parkedParts;
  const parts=[];
  function add(src,color,move){
    if(!src)return;
    const g=src.index?src.toNonIndexed():src.clone();
    g.deleteAttribute('uv');if(move)move(g);
    parts.push(G.paint(g,color));
  }
  for(const [k,c] of Object.entries({trim:0x17191c,grille:0x16181e,chrome:0xc6d2dd,slat:0x313641,
    seam:0x323234,mirror:0x262b34,cabin:0x191c21,head:0xc0d5e5,tail:0x971521,blL:0xc4732a,blR:0xc4732a}))add(o[k],c);
  for(const [x,y,z,d] of o.wheelPos){
    add(base.tyre,0x181a1d,g=>g.translate(x,y,z));
    add(base.hub,0x2e3439,g=>g.translate(x,y,z));
    add(streetWheel(base,s,id),0xadb9c6,g=>g.rotateY(d*PI/2).translate(x+d*s.tw*.42,y,z));
  }
  return o.parkedParts=U.mergeBufferGeometries(parts);
}
// Build the player's car and the lower-detail traffic fleet.
G.buildCar = (id, color, opt = {}) => {
  const s = lookOf(id), base = geoms(id), g = new T.Group();
  const o = opt.interior || opt.showroom || opt.street ? G.touringBody(id,s,base,opt.street) : base;
  const mesh = (geo, mat, cast) => { if (!geo) return null; const m = new T.Mesh(geo, mat); m.castShadow = !!cast; m.receiveShadow = !!cast; g.add(m); return m; };
  const detailed=!!o.body&&!opt.street,coat=(detailed||opt.street)&&!opt.circuit;
  const basePaint=paintOf(color ?? s.colors[0]);
  const paint=coat?finish(basePaint,opt.showroom,false):basePaint;
  if(opt.parked&&o.body){
    if(!o.parkedPaint)o.parkedPaint=U.mergeBufferGeometries([o.paint,o.mirrorCap]);
    mesh(o.parkedPaint,paint,true);mesh(o.parkedParts||parkedParts(o,base,s,id),parkedTrim,true);
    mesh(o.glass,finish(M.glass,false,true));
    mesh(o.plate,M.plates[s.kei?'yellow':'white']);
    mesh(o.shadow,footprint(id,s,o.wheelPos));
    return {g,id,s};
  }
  mesh(opt.interior ? o.paintOpen : o.paint, paint, true); if (o.roof) mesh(o.roof, s.roofCol ? G.std(s.roofCol, { roughness: 0.8 }) : paint, true);
  mesh(opt.interior ? o.trim : o.trimCab, M.trim, true); mesh(o.glass, coat?finish(M.glass,opt.showroom,true):M.glass, true); mesh(o.grille, M.grille); mesh(o.chrome, M.chrome);
  mesh(o.head, M.head); mesh(o.plate, M.plates[s.kei ? 'yellow' : s.taxi || id === 'elf' ? 'green' : 'white']);
  if (o.body) {
    mesh(o.slat, M.hub); mesh(o.seam, M.trim);
    if (opt.showroom || opt.street) {
      mesh(o.mirrorCap, paint, true); mesh(o.mirror, M.trim); mesh(o.cabin, M.trim);
    }
  }
  mesh(o.bed, M.bed, true); mesh(o.cargo, M.cargo, true);
  if (s.taxi) { const sign = new T.Mesh(new T.BoxGeometry(0.5, 0.2, 0.22).translate(0, s.H + 0.1, 0.1 - s.L / 2 + s.roof[0] + 0.4), [M.trim, M.trim, M.trim, M.trim, G.std(0xffffff, { map: taxiSign, emissive: G.C(0x403a20) }), G.std(0xffffff, { map: taxiSign, emissive: G.C(0x403a20) })]); sign.castShadow = true; g.add(sign); }
  if(detailed && !o.detailDisc){
    // Cache the machined hardware on the detailed vehicle, never on traffic.
    const ring=(radius,tube)=>new T.TorusGeometry(radius,tube,6,44).rotateY(PI/2);
    const parts=[ring(s.tr*.51,.005),ring(s.tr*.64,.004)];
    // Rounded shoulders, two raised sidewall rings and four circumferential grooves.
    const section=[[.60,-.47],[.65,-.49],[.74,-.51],[.745,-.526],[.765,-.526],[.77,-.51],[.865,-.496],[.88,-.5],[.92,-.472],[.979,-.409],[1,-.316],[1,-.245],[.98,-.227],[1,-.21],[1,-.096],[.98,-.076],[1,-.057]];
    o.tyre=new T.LatheGeometry([...section,...section.slice().reverse().map(([r,t])=>[r,-t])].map(([r,t])=>new T.Vector2(r*s.tr,t*s.tw)),44).rotateZ(PI/2);
    for(let i=0;i<20;i++){
      const a=i*PI/10;
      parts.push(new T.CylinderGeometry(.004,.004,.003,5).rotateZ(PI/2).translate(0,s.tr*.446*Math.sin(a),s.tr*.446*Math.cos(a)));
    }
    o.detailDisc=T.BufferGeometryUtils.mergeBufferGeometries(parts);
    o.caliper=new T.BoxGeometry(.013,.122,.047);
  }
  const wheels = [];
  for (const [x, y, z, sd, front] of o.wheelPos) {
    const w = new T.Group(); w.position.set(x, y, z); g.add(w);
    const spin = new T.Group(); w.add(spin);
    const t = new T.Mesh(opt.street?base.tyre:o.tyre, M.tyre); t.castShadow = true; spin.add(t);
    const h = new T.Mesh(o.hub, M.hub); spin.add(h);
    const r = new T.Mesh(opt.interior || opt.showroom ? G.touringWheel(o,s,opt.rim?.userData.wheelDesign) : opt.street?streetWheel(base,s,id):o.rimFace, opt.rim || M.rim); r.rotation.y = sd > 0 ? PI / 2 : -PI / 2; r.position.x = sd * s.tw * 0.42; spin.add(r);
    if(detailed){
      const disc=new T.Mesh(o.detailDisc,M.chrome);disc.position.x=sd*s.tw*.50;spin.add(disc);
      const caliper=new T.Mesh(o.caliper,M.tailOff);caliper.position.set(sd*s.tw*.423,.02,s.tr*.39);w.add(caliper);
    }
    wheels.push({ w, spin, front });
  }
  if (!opt.noShadowDecal) mesh(o.shadow, opt.interior || opt.showroom || opt.street ? footprint(id,s,o.wheelPos) : M.shadow);
  const stop = mesh(o.tail, M.tailOff), bl = { 1: mesh(o.blL, M.ambOff), '-1': mesh(o.blR, M.ambOff) };
  if (!opt.noAdd) G.scene.add(g);
  let roll = 0;
  return { g, s, id, onFace:o.onFace, lamps:o.lamps, windshield:o.windshield, roofHalf:o.roofHalf, stop, bl, wheels, len: s.L, W: s.W,
    setLights(brake, blink, hazard) {
      if (stop) stop.material = brake ? M.tailOn : M.tailOff;
      const on = (G.time % 0.8) < 0.4;
      if (bl[1]) bl[1].material = on && (blink === 1 || hazard) ? M.ambOn : M.ambOff;
      if (bl['-1']) bl['-1'].material = on && (blink === -1 || hazard) ? M.ambOn : M.ambOff;
    },
    roll(dist, steer = 0) { roll -= dist / s.tr; for (const w of wheels) { w.spin.rotation.x = roll; if (w.front) w.w.rotation.y = steer; } }
  };
};
}
