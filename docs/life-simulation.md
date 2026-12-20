# クマの一生を生成する

[Issue #23](https://github.com/shige7ga/bearlife_64000/issues/23) では、共通の架空地域で、誕生した冬から死亡または安全上限までの記録を生成する。[進行ルール](simulation-rules.md)と[パラメーター](simulation-parameters.md)を試すための実装で、確率や点数はゲーム上の仮定。[タイトルと誕生プロフィール](ui-design.md)を接続し、誕生時の情報を表示できる。

## 一頭の記録を読む

[生成処理](../src/simulation/lifeSimulation.ts)の `createLifeRun` にシードの10進文字列を渡す。`simulateLife` は開始条件を受け取り、最後の季節まで計算した `LifeRecord` を返す。次は `src/simulation/` から呼ぶ例。

```ts
import { createLifeRun, simulateLife } from './lifeSimulation'
import { getAge, getSeason } from './time'

const run = createLifeRun('3')
const record = simulateLife(run)
const { t, order } = record.ending.recordKey
const last = record.seasons[t].steps[order]

console.log(record.profile.sex, getAge(t), getSeason(t), record.ending)
if (last.kind === 'イベント') console.log(last.eventId, last.result)
```

`t` は終了した季節、`order` はその中の終了イベントの位置。`simulateLife(record.run)` で同じ一生を生成し直せる。性別などを指定する場合は `createLifeRun('3', { sex: 'メス' })` のように渡す。指定済みの抽選は省くので、偶然同じ性別が出た場合とは、その後の乱数の位置が変わる。

## 季節内の処理順

`startSimulation` は[初期プロフィール](initial-profile.md)と人生用乱数を一度用意する。`simulateLife` は終了まで [`advanceLifeSeason`](../src/simulation/season.ts) を繰り返す。テストではこの関数を1回ずつ呼び、指定した季節の直前と直後を調べられる。

1. **開始**　安全上限を先に調べる。到達時は移動も更新も抽選もせず、E19に上限を記録する。誕生した冬（`t=0`）はE01・E02・E03に出生情報、同腹数、授乳を記録し、通常の季節更新を省いて生存判定へ進む。前年度の環境は作らない。
2. **移動と節目**　前季の予約を反映し、[節目](../src/simulation/milestones.ts)を処理する。春は前季も野生で母と同行中なら出穴（E04）、授乳期に同行中なら授乳（E03）。独立時は母と同行中のみE11を記録する。母の喪失歴は消さない。定着を判定してから春の環境を更新する。
3. **冬と家族**　野生の冬はE10で入穴する。`updateSeasonCondition` の返す契機があれば、E10を `parentOrder` で指すE18を直後に記録する。冬の消費前の栄養を参照し、追加で減点しない。育児中の子の喪失や子別れは `updateFamily` で処理する。
4. **栄養・健康と出産**　[季節更新](bear-condition.md)は各季1回。E18の契機と一緒に計算した栄養・健康だけを家族の処理後に反映し、最新の繁殖状態を保持する。野生の冬は更新後の値で [`resolveBirth`](reproduction.md) を呼ぶ。園は野生の節目・家族・環境の更新を省き、P19を適用する。入園初季にはE27を記録し、生存判定へ進む。
5. **任意イベントと着床**　抽選対象の季節は、最新の状態とここまでの履歴で [`drawOptionalEvent`](event-lottery.md) を1回呼ぶ。任意枠は最大1件。[結果と効果](../src/simulation/eventResolution.ts)を記録し、野生の秋は最後の点数で `resolveImplantation` を呼ぶ。成立した着床・出産はE15・E16として任意枠と別に記録する。
6. **生存と終了**　[生存・死亡判定](survival.md)は確定人為死、点数の枯渇、通常抽選の順。途中で栄養か健康が0になったら、残りの効果や繁殖を打ち切り、抽選せず死因を決める。生存した場合だけ記録を確定してから [`advanceSeason`](time.md) で時刻を一つ進める。終了時は予約を破棄し、以降の進行要求には同じ終了済みの値を返す。

### 環境年度と定着

[環境設定](../src/data/environment.ts)と[環境処理](../src/simulation/environment.ts)を分けている。満3歳以降、独立済みで野生にいる最初の春だけP07を判定する。遠くと近くの重みはオス7対3、メス3対7。E12なら同じ架空地域に別の森を作り、P10の里との距離・事業区域を順に抽選する。E13なら現在の森を維持する。どちらも出生地の記録は変えない。

春から翌冬までの環境年度は `springT` で識別する。春に現在の地域・森で次の順に決める。

| 順 | 項目 | 暫定設定 |
| ---: | --- | --- |
| 1 | 春夏の食料 | 多・並・少の重み1対3対1 |
| 2 | 秋の堅果 | 豊・並・凶の重み1対3対1 |
| 3 | 冬眠環境 | 厳しい冬20%、それ以外は通常 |
| 4 | 誘引物 | 里に近い森は50%であり。遠い森は抽選せずになし |

`t=1` の春の値を `t=4` の冬まで使い、満年齢が増えても引き直さない。誘引物は森ごとに効果適用後の値を引き継ぐ。`t=5` の春に次の年度を生成する。

### 任意枠の結果

| 実行するID | 解決方法 |
| --- | --- |
| E05〜E08 | 固定の採食結果。結果の抽選は省き、P17の条件を満たす場合だけ加点する |
| E09・E32 | [設定表](../src/data/eventParameters.ts)と定義のキーと順序を照合する。代替食と遠出、事故と傷病をそれぞれ重み1対1で選び、選択した結果の効果だけを定義順に適用する |
| E14 | `resolveEncounter` が交尾成立を判定し、記録まで行う。同じイベントを再記録しない |

[有効な定義](../src/data/events.ts)と実行できる経路だけが対象。未実装の専用処理、未確定の結果を成功扱いにしない。点数の効果は `applyConditionEffects` を使い、同じ季節の健康更新をやり直さない。

## 記録と再現性

[記録の型](../src/types/record.ts)を使い、[記録関数](../src/simulation/seasonHistory.ts)は変更された値を新しいオブジェクトとして残す。

| 読みたい情報 | 記録の場所 |
| --- | --- |
| 開始条件と出生地 | `run` にシード・指定条件・各版。`profile.birthForestId` から `forests` の出生した森を引く |
| 一つの季節 | `seasons[t]` の `start` と `finish` に現在地、母子、繁殖、点数、該当する年度の環境。春の新年度は環境更新後に入る |
| 季節内の経過 | `steps[order]` の `before` と `after` で段階と変化をたどる。イベントはID・経路・結果、内部処理は動作や家族の変化を記録する |
| 空の季節 | `optionalSlot` は対象外・候補なし・静かな季節・イベント選択を区別。出来事がなくても季節更新と `survival` が残る |
| 一生の終了 | `status` が終了のときだけ `ending` がある。`recordKey` の `t` と `order` はともに0始まり。死亡はE19または人為死のE30。安全上限はE19の特例で死因なし |

[全体設定](../src/data/lifeSimulation.ts)の版照合と、`startLife` の初期生成の照合を両方通す。試作のルール版は `life-v1+birth-v1`、パラメーター版は `life-trial-v1+birth-trial-v1`。前半は一生全体、後半は出生時の設定を指す。イベントは `wild-events-v1`、地域は `common-forest-v1`、[乱数](random.md)は `splitmix32-v1`。まだ使わない文章・場面選択・知見・出典・事例は `unused` とする。

同じ版で同じ内容を使うことが再現の前提。版は自動で計算されないので、処理順や数値、抽選対象が変わるときは対応する版も更新する。別設定を試す場合は `createLifeRun(seed, overrides, config)` と `simulateLife(run, config)` に同じ設定を渡す。現在の版と違う記録は生成前にエラーにする。異なる版での一致や旧版への自動変換は保証しない。

## テストと試験結果

```sh
docker compose exec web npm run test -- src/simulation/lifeSimulation.test.ts src/simulation/season.test.ts
docker compose exec web npm run check
docker compose exec web npm run build
```

[季節のテスト](../src/simulation/season.test.ts)で抽選結果と消費回数を制御し、秋の採食が着床の成否を分ける例、出産・育児・子別れ、冬の枯渇、事故後の停止を検証する。[一生のテスト](../src/simulation/lifeSimulation.test.ts)では同一入力での全履歴の一致、版違いの拒否、終了後の停止、固定100頭の記録の整合を確かめる。野生で並の年度が続き、任意枠を空にした制御テストでは、満40歳の冬に予約も死亡抽選も実行せず上限で終了する。

Issue #23の野生生活のみの試作版で、初期指定なしのシード `'0'` から `'999'` まで各1回、計1,000頭を生成した。全頭で終了し、各処理前後の点数は0〜100の整数、季節と処理順は連続し、終了イベントは各1件でその後の記録はなかった。

| 集計対象 | 結果 |
| --- | --- |
| 終了区分 | 死亡1,000頭、安全上限0頭 |
| 死亡時の経過季節数 `t` | 最短0、最長146、平均47.148。誕生した冬を0とし、上限到達は集計対象外 |
| 死因 | 死因不詳494頭、自然死463頭、傷病24頭、事故19頭、栄養枯渇0頭、人為死0頭 |
| オス512頭 | E14の交尾成立2,029回、出産0回 |
| メス488頭 | E14の交尾成立1,391回、E16の出産911回、出生した子の合計1,456頭 |

交尾と出産は延べ回数で、1頭につき複数回を含む。試験の目的は動作確認。栄養枯渇・人為死・安全上限は入力を制御して別に検証した。これらの値から実際の寿命や死亡率・繁殖率は推定できない。研究との照合やバランス調整は別作業とする。

## 画面と生活経路への引き継ぎ

Issue #32で、現行設定のイベント・生活経路を含めて1万頭を再現できる検証コマンドを追加した。[実行方法と結果](simulation-validation.md)

- Issue #24では開始操作でシードを一度だけ用意し、生成済みの `profile` と記録を保持する。Issue #25では画面の位置だけを進めて同じ記録を読む。Reactの再描画や閲覧速度、演出用乱数で人生用の抽選を進めない。
- 育児中の主人公が死亡した場合、最後のイベントの `result.details.cubs` に「その後は不明」と残す。短命や繁殖しなかった人生にも失敗の評価を付けない。
- Issue #28では、出没後の管理捕獲と錯誤捕獲を受け、同じ季節に処遇を一つ記録する。保護中も復帰先の森の年度を維持する。[捕獲・保護ルート](wildlife-care.md)
- 人為死が確定した場合は通常の生存判定を省き、その季節をE30で閉じる。Issue #29では保護中の生存確認後、復帰または入園をP31で予約する。園での死亡と安全上限はE19で記録する。[動物園での生活](wildlife-care.md#動物園での生活)
- 物語・セリフと季節を読む画面は[表示層](presentation.md)で扱う。[振り返りの集計](life-review.md)は表示層で扱う。永続保存と実在地域の再現は今後の課題。
