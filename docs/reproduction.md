# 繁殖・出産・子育て

[Issue #22](https://github.com/shige7ga/bearlife_64000/issues/22) では、野生の主人公の夏の出会いから、子を失った場合や独立まで育てた場合までを追う。交尾、着床、出産、子別れをそれぞれ別の時点に記録する。画面を開いた回数や現実の時刻は使わない。

## 何が次の季節に残るか

[BearState.reproduction](../src/types/bear.ts) は次の判定に必要な現在の状態を持つ。過去の経験は[履歴](../src/types/record.ts)に残す。時点はすべて主人公の誕生からの経過季節数 `t` で表す。

| 判定 | 成立した場合 | 不成立の場合 |
| --- | --- | --- |
| 夏の出会い E14 → 交尾 | メスは「着床待ち」に移り `matedAt` を保存。オスは「平常」のまま | 出会いだけを記録し「平常」 |
| 同じ年度の秋末 → 着床 | E15「晩秋の着床」を記録し「妊娠」へ。`implantedAt` を保存 | 内部処理に「着床不成立」を残し「平常」へ |
| 直後の冬 → 出産 | E16「母として迎える冬」を記録し「育児」へ。`bornAt`、`bornCount`、`livingCount` を保存 | 内部処理に「出産不成立」を残し「平常」へ |

**遅延着床の表現**として、交尾した夏と妊娠に移る秋を隔てる。交尾の時点で受精を確定しない。オスは交尾の経験までを記録し、相手の妊娠や子の頭数を作らない。秋と冬はそれぞれ直前の季節の状態だけを引き継ぐ。過年度の時点を渡した場合は不成立として解除し、同じ交尾や妊娠を再利用しない。

### 子の時間と家族の経過

例として、4歳夏（`t = 18`）に交尾し、4歳秋（19）に着床、5歳冬（20）に2頭を出産したメスを考える。

| 主人公の時点 | 子の経過季節数 | 処理 |
| --- | --- | --- |
| 5歳冬（20） | 0 | 授乳開始。出生2頭、生存2頭。この冬に子の喪失を抽選しない |
| 5歳春（21） | 1 | 授乳期間。仮に1頭失うと出生2頭、生存1頭になる |
| 5歳夏〜6歳春（22〜25） | 2〜5 | 毎季、一腹につき1回だけ喪失を判定。全頭を失ったらその時点で育児終了 |
| 6歳夏（26） | 6 | 生存している子と別れて平常に戻る。この夏の身体条件も満たせばE14が再び候補になる |

`getCubStatus` は `t - bornAt` から子の経過季節数と満年齢を計算し、[P03の設定](../src/data/growth.ts)から授乳期間と独立時点を判定する。主人公自身が乳を飲むE03や母と別れるE11は発生させず、主人公の `mother` も変更しない。子の具体的な死因は補わない。主人公の一生が先に終われば最後の頭数を残し、その後の子の生死や独立は不明とする。

## 進行側から呼ぶ順番

[一生の進め方](simulation-rules.md#一生の進め方)に沿って、[繁殖処理](../src/simulation/reproduction.ts)の戻り値を次の処理に渡す。`ReproductionInput` は[抽選の入力](../src/simulation/eventConditions.ts)に履歴を必須とした型。最初は `history: []`、`order` は今季の次の記録順、`optionalSlotUsed` は任意枠を使うまで `false` とする。

1. 今季の生活場所と節目を確定し、`updateFamily(life, input, config)` で子の喪失・子別れを処理する。子別れと同じ夏の出会いを妨げないよう先に行う。
2. [季節の栄養・健康](bear-condition.md)を1回だけ更新する。栄養か健康が0なら以後の繁殖処理を打ち切る。人為死などで終了が決まった場合も、次の処理へ進まず `status` を「終了」として扱う。
3. 冬の更新後に `resolveBirth(life, input, config)` で出産を判定する。冬の消費前の値を使わない。
4. [任意イベント](event-lottery.md)は `drawOptionalEvent` で1回だけ選ぶ。E14なら、枠を使用済みにする前に `resolveEncounter(life, input, selection, config)` へ抽選時の入力と結果を渡す。候補を照合し、交尾の結果を記録して枠を使用済みにする。他の結果は各イベントの処理側で効果・履歴・枠を管理する。
5. 秋は今季の採食や傷病の効果をすべて反映してから `resolveImplantation(life, input, config)` を呼ぶ。例えば凶作で栄養52でも、代替食で58になれば健康40以上で着床を判定できる。
6. 生存判定へ渡す。生存を確認して今季の記録を確定したら、[時間管理](time.md)の `advanceSeason` で次季に進む。履歴を保持し、今季の順番と枠の使用状況を新しい季節用に戻す。

繁殖処理は時刻・栄養・健康を変更しない。妊娠や授乳による追加消費は設定していない。着床・出産・育児は任意枠を消費しない。

### 夏の抽選と結果の例

`src/simulation/` から試す例。季節更新まで完了した4歳夏の状態を用意し、ここから人生用乱数を使い始める。実際の進行では人生の開始時に作った `life` をそのまま渡し、毎季の作り直しは避ける。

```ts
import { trialLottery } from '../data/events'
import { trialGrowthConfig } from '../data/growth'
import { drawOptionalEvent } from './eventLottery'
import { createRandomStreams } from './random'
import { resolveEncounter } from './reproduction'
import type { ReproductionInput } from './reproduction'

const { life } = createRandomStreams('22')
const input: ReproductionInput = {
  profile: { sex: 'メス', litterSize: 2, birthForestId: 'F-origin' },
  state: {
    t: 18, nutrition: 60, health: 60,
    location: { kind: '野生', forestId: 'F-origin' },
    mother: '通常の子別れ済み', settlement: '近くに定着', reproduction: { kind: '平常' },
  },
  growth: trialGrowthConfig,
  activity: '活動', status: '進行中', history: [], order: 1, optionalSlotUsed: false,
}
const selection = drawOptionalEvent(life, input, trialLottery)
const next = resolveEncounter(life, input, selection, trialLottery)
console.log(next.state.reproduction) // { kind: '着床待ち', matedAt: 18 }
console.log(next.order, next.optionalSlotUsed) // 2 true
```

## 設定・根拠・乱数

[生態資料のB09・B10](ecology-research.md#繁殖の指標を読む)と[設計案](simulation-rules.md#繁殖と育児)を参照した。繁殖の季節的な順序には[S01](data-sources.md#s01)、栄養との関係には[S07](data-sources.md#s07)、冬の出産と授乳には飼育下の[S19](data-sources.md#s19)がある。[S02](data-sources.md#s02)の標本から推定した育児成功年齢、[S04](data-sources.md#s04)の早期喪失の推定は観察対象と分母が異なる。下表の数値はすべて**ゲーム上の暫定案**で、野生個体の成功率を示さない。

| 設定 | 試作での扱い |
| --- | --- |
| P03・P08 | 授乳は子の経過0〜1、独立は6。成熟はオス満3歳、メス満4歳から。高齢期も候補 |
| P21・P24 | 活動中の野生、夏、成熟、単独、平常、栄養・健康とも40以上。E14の相対重みは10。選ばれた場合だけ75%で交尾 |
| P25 | 秋末の栄養55以上・健康40以上で80%の着床判定 |
| P26・P05 | 冬の栄養・健康とも30以上で85%の出産判定。成立時だけ1・2・3頭を重み45・50・5で選ぶ。主人公の[出生時](initial-profile.md)だけは45・100・15 |
| P27 | 出産の1〜5季節後、一腹につき毎季4%で1頭を失う。頭数が多くても1季節に最大1頭 |

[パラメーター表](simulation-parameters.md)と[イベント設定](../src/data/eventParameters.ts)を対応させる。成熟年齢や独立時点は[成長設定](../src/data/growth.ts)を共有する。必要な設定が欠けたり、暫定値の使用を無効にしたりした場合は例外を返す。

同じ季節ではP27 → 冬ならP26と成立時のP05 → 任意抽選 → E14ならP24 → 秋末ならP25の順に、該当する処理だけが[人生用乱数](random.md)を使う。条件外、確率0・1、頭数の候補が1つ、通常の子別れでは追加抽選しない。各判定は `chance`、頭数は `pickWeighted` を使う。同じシードでも候補、条件、判定順や設定が変われば以降の人生が変わり得る。

## 履歴の読み方とテスト

[履歴](../src/simulation/eventHistory.ts)には `SeasonRecord` の `t` と `steps` を時系列で渡す。今季の末尾にだけ追記し、前後の状態を保持する。初交尾・初産の年齢は該当する最初の季節の `t` を `getAge` に渡せば求められる。

- `EventOccurrence` のE14は `result.key` が `encounter` なら出会いのみ、`mated` なら交尾成立。E15は `implanted`、E16は `born`。出産回数はE16の件数、出生頭数は `result.details.bornCount` を使う。
- `InternalStep.reproductionResult` は着床不成立、出産不成立、喪失なし、一部喪失、全頭喪失、子別れを区別する。「子別れ」の `before.reproduction.livingCount` が独立まで育てた頭数。`bornAt` で元のE16につながる。喪失や子別れを出産回数に加えない。
- 各関数が返した状態・履歴・記録順をまとめて引き継ぐ。同じ段階を再度呼んでも、更新後の繁殖状態、今季の任意枠、家族の経過記録から判定済みと分かる。喪失なしの季節も記録する。元の入力を使い直すと乱数も進むので、描画では履歴を読む。

[テスト](../src/simulation/reproduction.test.ts)では閾値と確率の境界、乱数の消費回数、状態と履歴の不変性を検証する。交尾から子別れまで通し、凶作が続く場合と翌年に並作へ戻る場合で再び候補になるかも比較する。

```sh
docker compose exec web npm run test -- src/simulation/reproduction.test.ts
docker compose exec web npm run check
docker compose exec web npm run build
```

[Issue #23](https://github.com/shige7ga/bearlife_64000/issues/23) で繁殖処理を[人生全体の進行](life-simulation.md)に組み込んだ。[生存・死亡判定](survival.md)で育児中の主人公が死亡した場合、最終イベントには子のその後を「不明」と記録する。相手や子の独立した人生、詳細な生理モデル、地域差の再現は今回の対象外。数値の正式採用とゲームバランスは未確定。
