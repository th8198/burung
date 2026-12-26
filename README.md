# ペーパードライバー練習 — 府中

東京・府中の実際の道で練習する運転練習ゲームです。オリジナルの海岸・峠・ふ頭で計9種目に挑むサーキット、7章40ラウンド、貸出車で挑む7つのクラブ（全21区間）、街巡りのドライブに挑戦できます。ポイントを貯めて車やパーツを集めましょう。

教習所の第一段階・第二段階の順のレッスン（お手本つき）、修了検定・卒業検定・本免許の技能試験・外免切替の技能確認（乗車から降車まで、試験官つき）、走って集める標識図鑑があります。ブラウザでそのまま遊べて、スマホのホーム画面に追加するとオフラインでも開けます。

**▶ https://th8198.github.io/burung/**

## ご注意

運転の練習のためのゲームです。実際の教習や検定の代わりにはならず、合格を保証するものでもありません。警察、運転免許試験場、自動車教習所とは関係ありません。

検定の採点は、警察庁の[運転免許技能試験実施基準](https://www.npa.go.jp/laws/notification/koutuu/menkyo/menkyo20241022_023.pdf)（2024年10月22日）と[採点基準の運用の標準](https://www.npa.go.jp/laws/notification/menkyo20260204_21.pdf)（2026年2月4日）に沿っています。

## 地図データ / Map data

Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors. This game contains information from OpenStreetMap, made available under the [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

`maps/fuchu.js` is a Derivative Database of OpenStreetMap, made available under the ODbL 1.0. It was made with `tools/osm2game.mjs` (also here) from an OpenStreetMap extract around the Fuchu driving licence test centre; the driving-school course is added to it by `js/course.js`.

## 車 / Cars

車の名前とデザインは、初期設定ではこのゲームの架空のものです（大きさ、座る高さ、最小回転半径は実在の車種に合わせています）。設定で実在の車名とデザインにした場合も、車種がわかりやすいようにしているだけで、各メーカーとは関係ありません。

## ライブラリ / Libraries

- [three.js](https://threejs.org/) r128 — MIT License (`lib/`, see `lib/LICENSE.txt`)
- M PLUS 1p, Noto Sans JP — SIL Open Font License (Google Fonts)
