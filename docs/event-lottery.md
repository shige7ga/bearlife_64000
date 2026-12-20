# 条件付きイベント抽選

[Issue #20](https://github.com/shige7ga/bearlife_64000/issues/20)で実装した `drawOptionalEvent` は今季の任意枠でイベントと経路を最大1件選ぶ。結果の抽選、効果の適用、履歴の追加、時間の更新は[人生の進行](life-simulation.md)で別の関数に引き継ぐ。判断材料は[進行ルール案](simulation-rules.md#イベントの選び方)、[データ設計案](event-data-design.md#発生条件と抽選)、[パラメーター案](simulation-parameters.md#イベントと家族)を参照する。

## 凶作の秋を試す

次は `src/simulation/` からの使用例。出生後の抽選を試すため、秋の状態と環境を例として渡す。春・夏の進行や環境生成は省いている。実際に `startLife` で開始済みなら、返された `random.life`、`profile` とその時点の状態を使う。

```ts
import { trialLottery } from '../data/events'
import { trialGrowthConfig } from '../data/growth'
import { trialInitialConfig } from '../data/initialProfile'
import { createEventContext, evaluateCondition } from './eventConditions'
import type { EventInput } from './eventConditions'
import { drawOptionalEvent } from './eventLottery'
import { createInitialProfile } from './initialProfile'
import { createRandomStreams } from './random'

const random = createRandomStreams('42')
const { profile, state, forest } = createInitialProfile(random.life, trialInitialConfig)
const input: EventInput = {
  profile,
  state: { ...state, t: 3 },
  growth: trialGrowthConfig,
  status: '進行中',
  optionalSlotUsed: false,
  activity: '活動',
  forest,
  annual: { regionId: forest.regionId, springT: 1, food: '並', mast: '凶', winter: '通常' },
  history: [],
  order: 1,
}

const context = createEventContext(input, trialLottery.parameters)
const check = evaluateCondition({ season: ['秋'], life: ['野生'], mast: ['凶'] }, context)
console.log(check.result) // 成立

const result = drawOptionalEvent(random.life, input, trialLottery)
console.log(result.candidates, result.excluded)
if (result.optionalSlot === 'イベント選択') {
  console.log(result.eventId, result.routeKey)
} else {
  console.log(result.optionalSlot)
}
```

ここではE05〜E07が季節、E08が堅果の条件で外れる。E09の代替食か遠出かは、E09を選択した後の別の判断になる。抽選せず候補を調べたいときは [`collectCandidates(input, trialLottery)`](../src/simulation/eventLottery.ts) を使える。

| 候補順 | 基本重み | 補正後 | この例で選ばれる範囲 |
| --- | --- | --- | --- |
| E09 / search | 6 | 6 | 0以上、6/10.5未満 |
| E32 / injury | 0.5 | 0.5 | 6/10.5以上、6.5/10.5未満 |
| 静かな季節 | 4 | 4 | 6.5/10.5以上、1未満 |

重みは候補間で比べる値。E09の選択割合はこの条件で 6 ÷ 10.5 になる。直前の季節にE32が記録されていた場合、試作用の重複制限でE32が外れ、同じE09の重みでも 6 ÷ 10 に変わる。これらはゲーム内の試算で、野生での発生率は示さない。

## 判定から抽選まで

1. [時間管理](time.md)の `getTimeInfo` で現在の年齢、季節、成長段階、年度の春を得る。今季の任意枠は活動期の野生か入園翌季以降の園で利用できる。誕生した冬、野生の冬・冬眠中、保護中、入園初季、状態の枯渇、終了後、使用済みの枠は対象外。園では冬にも抽選できる。
2. [イベント定義](../src/data/events.ts)を確認する。`status` がMVP候補で `enabledIds` に明記したIDに限り、`mode` が任意の経路を照合する。必須・後続・終了の経路と、未実装の専用処理は選ばない。採用状態と試作で有効にする範囲を分けている。
3. 現在地・期間、条件、履歴と排他を照合する。経路キーの重複や、同じIDで複数の任意経路が同時に残る場合は定義エラー。必須経路と任意経路を同じIDに持つことはできる。
4. [抽選用の設定](../src/data/eventParameters.ts)から基礎重みを引く。各 `modifiers` の `when` が成立すれば定義順に各倍率を1回ずつ掛ける。同じ補正内で複数の条件が成立しても重ね掛けしない。補正の判定が不明ならその経路を除外する。補正後の重みが0なら選ばれない。
5. E番号の数値順を保って実イベントを並べる。実イベントが残った場合だけ、末尾に正の重みの「静かな季節」を加える。最後に[共通の `pickWeighted`](random.md) に人生用の乱数を渡す。累積割合の境界に一致したら次の候補に進む。

| `optionalSlot` | 意味 | 人生用乱数 |
| --- | --- | --- |
| 対象外 | 今季は任意枠が使えない。`reason` に理由を返す | 消費なし |
| 候補なし | 枠はあるが、正の重みの実イベントが残らない | 消費なし |
| 静かな季節 | 抽選で出来事のない選択肢を引いた。イベントIDは付けない | 1回 |
| イベント選択 | `eventId` と `routeKey` を返す | 正の候補が1件なら0回、複数なら1回 |

`candidates` で `baseWeight` と `weight`、`excluded` で候補から外れた理由と不明な項目（`missing`）を調べられる。これらは診断用。人生記録には [`SeasonRecord.optionalSlot`](../src/types/record.ts) と、実際に処理した出来事を別々に残す。呼び出し側は今季の枠を処理したら `optionalSlotUsed` を更新する。静かな季節や候補なしでもその季節の生存判定や通常の進行を省かない。

## 条件と情報の不足

[条件判定](../src/simulation/eventConditions.ts)には [`EventConditionFields`](../src/types/event.ts) を使う。

- 同じ条件内の項目と `history` の各要求はすべて満たす（AND）。季節などの列挙値、`when` に並べた条件同士、`unless` に並べた条件同士はどれか一つでよい（OR）。
- ANDは一つでも不成立なら不成立、全部成立なら成立。ORは一つでも成立なら成立、全部不成立なら不成立。それ以外は不明。`when` の省略は許可、`unless` の省略は除外なし。許可が成立し、除外が不成立のときだけ通す。
- 例の `annual` を省くと、秋のE08・E09は `mast` が不明になる。E32は豊凶を要求しないので残る。`unless` や倍率の判定に必要な値が不明でも、その経路を保留する。`false` や数値の0は有効な値。
- `gte` は以上、`lt` は未満。例えば `{ nutrition: { gte: 0, lt: 50 } }` は50点を含まない。これは説明用の境界。`age` などは数値化した後に `matchesTimeFields` から `matchesAgeRange` を利用する。閾値の参照には歳・点・回・季節を区別する。
- `state.location` と一致する森または施設から現在の地域を得る。`profile.birthForestId` を変更しない。地域限定は `scope` 内の地域IDと `window` の両方が必要で、`startT ≤ t < endT` の間だけ有効。地域や期間が未確認なら対象外。共通の架空地域 `R-common` は実在地域の代用にならない。`scope: '共通'` で期間を省略すれば地域・期間の制約はない。
- 年間環境は地域と `springT`、誘引物は森と `springT` の両方が一致する場合に使う。誤った森や前年度の値は使わない。単独は独立相当の年齢、母と同行していないこと、繁殖状態が平常であることから判定する。園での経過は `enteredAt` から計算し、展示条件にはP23を使う。受入資格 `eligibleForCare` は外から渡す。

[設定の参照](../src/simulation/eventValues.ts)では種類と単位を検査する。重みは相対値、倍率は倍、重複を避ける長さは季節数。確率や増減点を流用しない。`useTrial: true` の明示でのみ暫定案を使える。参照先なし、未確定、目標のみ、単位違い、負の重み・倍率、非有限値や計算のあふれはエラー。空の条件や配列、矛盾する範囲、不正なID・期間も修正する。データ不備を「候補なし」で隠さない。

## 履歴の読み方と再発制限

[履歴の参照](../src/simulation/eventHistory.ts)には `LifeRecord.seasons` を渡せる。今季がまだ保存されていない場合は、今季の `{ t, steps }` も含める。過去の季節と、今季の `order` が判定位置より小さい記録だけを読み、`t` と `order` で整列する。未来の結果や季末の状態、内部処理は数えない。

- `history: []` は経験0回。省略は不明で、今季・直近の重複も確認できないため抽選には採用しない。履歴を渡す側は判定時点までの記録を揃える。
- `{ history: [{ eventId: 'E09', result: 'alternative', count: { gte: 1 }, elapsed: { gte: 2 } }] }` は代替食の結果を先に絞り、1回以上かつ最後から2季節以上を要求する例。未経験なら経過条件は不成立。同季の経過は0。`returnVisit` にはE20の後にE24が起き、その放獣より後の季節であることが必要。
- 今季に発生済みのIDは、必須経路で起きた場合も除く。P20で指定した直近の季節数も同じIDを除く。`exclusiveGroup` は定着先のように一生で両立しない別IDにだけ設定する。照合に使う相手の定義も `events` に残す。

| `repeat` | P20と今季の重複制限に加える判定 |
| --- | --- |
| 再発可 | 追加の制限なし |
| 生涯一度 | 過去に一度でも起きたら除外 |
| 年度ごと | `getEnvironmentSpringT` が指す春から翌冬までに一度。冬の加齢では解除しない |
| 契機ごと | 新しい未消費の契機があるときだけ許可 |
| 復帰後 | 初回は許可。2回目以降は前回からの復帰を要する |

契機や復帰の確認結果を `repeatEligibility` にIDごとに渡す。必要な確認結果がなければ不明として除く。実際の移動や契機の消費はここで実行しない。

## 試作イベントと設定の根拠

下表はすべて**未承認のゲーム上の仮定**。B番号は[知見](ecology-research.md)、S番号は[出典台帳](data-sources.md)を指す。資料は題材の背景であり、重みや結果の数値を裏付けるものではない。

| ID・名称 | 候補になる条件 | 暫定重み | 知見・出典 |
| --- | --- | --- | --- |
| E05 新緑を食べる | 活動中の野生、春 | P21で6 | B05・S06 |
| E06 アリを探す | 活動中の野生、夏 | P21で3 | B05・S05 |
| E07 熟した果実を探す | 活動中の野生、夏 | P21で3 | B05・S06 |
| E08 ドングリの秋 | 活動中の野生、秋、並作か豊作 | P21で6 | B06・S05・S06 |
| E09 実りの少ない林 | 活動中の野生、秋、凶作 | P21で6 | B06・S01・S05 |
| E14 初夏の出会い | 夏の活動中の野生、成熟した単独個体、栄養・健康ともP24以上 | P21で10 | B09・S01 |
| E27 園で暮らす | 入園翌季以降、P20の重複制限内でない | P23で5 | B15・S11 |
| E28 顔を覚えられる | 園で丸2季節を過ごし、生涯で未経験 | P23で0.2 | 創作。飼育の背景はB15・S11 |
| E32 事故や傷病 | 活動中の野生、または入園翌季以降 | P22で0.5 | B11・B15・S11・S27 |

季節、豊凶、生活状態の違いを確かめるために選んだ。P20は静かな季節の重み4、直前1季節の同じIDを除外する試作。P22の凶作の秋の2倍補正はE20・E25用。入園初季は必須E27を記録し、任意枠を省く。P23の展示開始は丸2季節後。専用処理を持つ任意経路はE14の `mate`、E23の `capture`、E26の `admit`。E15・E16は後続専用なので `enabledIds` に含めない。

## イベントの追加手順

1. [設計書の台帳](simulation-rules.md#イベント一覧)で番号・名称・採用範囲・発生方式・根拠を確認し、[パラメーター表](simulation-parameters.md)に設定の目的や承認状態を記す。
2. [events.ts](../src/data/events.ts) の `trialEvents` に `EventDefinition` を追加する。地域・期間、再発、排他、結果と効果、B・S番号を記入する。任意経路にはID内で一意な `key`、`mode: '任意'`、`trigger: '任意枠'`、`weight` を置き、必要な `when`、`unless`、`modifiers` を指定する。
3. [eventParameters.ts](../src/data/eventParameters.ts) の `entries` に `P21.E番号`、`P22.E番号`、`P23.E番号` のいずれかの重みと、参照する倍率・閾値を登録する。数値をロジックに埋め込まない。既存の条件を組み合わせられる場合は抽選関数を変更しない。
4. 条件が揃った経路に限り `trialLottery.enabledIds` にIDを追加する。専用処理が未実装のイベントや、地域・期間が未確認の地域拡張は有効にしない。
5. [条件テスト](../src/simulation/eventConditions.test.ts)と[抽選テスト](../src/simulation/eventLottery.test.ts)に成立・除外・不明・重複・重みの境界を追加し、以下を実行する。

```sh
docker compose exec web npm run test -- src/simulation/eventConditions.test.ts src/simulation/eventLottery.test.ts
docker compose exec web npm run format
docker compose exec web npm run check
docker compose exec web npm run build
```

## 再現性と次の処理

イベント定義と設定を渡す**データ駆動設計**で、抽選の手順を共通化する。乱数生成器を外から渡す**依存性の注入**により、通常は出生から続く人生用乱数、テストでは境界を指定する関数を使える。演出用乱数や現在時刻は使わない。同じシードに加え、抽選までの消費順、状態、履歴、環境、有効ID、設定、処理とデータの版を揃える。試作のイベント版は `wild-events-v1`。定義や有効IDを変えたら[人生全体の設定](../src/data/lifeSimulation.ts)の `eventVersion` を更新する。版をまたいだ一致は保証しない。

[栄養・健康の更新](bear-condition.md)で返された `state` を条件判定と重みの補正に使う。抽選後は [`resolveOptionalEvent`](../src/simulation/eventResolution.ts) が固定結果をそのまま使い、E09の代替食・遠出とE32の事故・傷病は結果の重みで一つを選ぶ。選ばれた効果だけを定義順に適用し、結果を記録する。E14は[繁殖処理](reproduction.md)の `resolveEncounter` に交尾の判定と記録を任せる。[生存・死亡判定](survival.md)では今季のE32の結果を死因の分類に使う。
