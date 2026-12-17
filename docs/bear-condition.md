# 栄養・健康の管理

[Issue #21](https://github.com/shige7ga/bearlife_64000/issues/21) では、[BearState](../src/types/bear.ts) の `nutrition`（栄養、N）と `health`（健康、H）を別々に更新する。Nは食べ物や越冬による蓄えの変化を表す。Hは低栄養が続いたときの悪化や、傷病・治療の影響を季節をまたいで持ち越す。

**点数・閾値・増減はゲーム上の暫定案**。根拠と調整範囲は[出生時のP06](simulation-parameters.md#時間と出生)と[環境と状態のP13〜P19](simulation-parameters.md#環境と状態)に従う。実際のクマの栄養量や治療効果を測定した値とは対応付けていない。

## 1季節の呼び出し順

[進行ルール](simulation-rules.md#一生の進め方)に沿って、進行側が次の順で[状態更新の関数](../src/simulation/bearCondition.ts)を使う。どちらの更新も入力を書き換えず、乱数を消費せず、`t` を進めない。

1. 今季の生活場所、独り立ちなどの節目、年間環境を確定する。[育児中の子の経過](reproduction.md)はこの段階で処理する。誕生した冬（`t = 0`）だけは[初期プロフィール](initial-profile.md)のN60・H80を保つ。冬の消費、健康の回復、蓄え不足の判定をすべて省く。
2. `updateSeasonCondition(input, config)` を**1季節に1回**呼ぶ。戻り値の `state` が更新後の状態。野生の冬は減算前のNが50未満なら `trigger` に「越冬前の蓄え不足」を返す。進行側はE10に続くE18の記録に使い、追加減点はしない。
3. `isConditionDepleted(state)` が真なら、NかHが0に達している。残りの抽選・回復を止めて終了判定に渡す。それ以外では、出産など今季の必須処理と[任意イベントの条件・重みの判定](event-lottery.md)に更新後の `state` を渡す。
4. イベントの結果が決まったら `applyConditionEffects(state, effects, config)` で点数を反映する。戻り値が次の判定に使う `BearState`。イベントごとに手順2を繰り返さない。効果の途中でNかHが0になれば残りの点数効果も打ち切る。
5. 秋の着床や[生存・死亡判定](survival.md)では、それぞれの判定時点の最新のN・Hを使う。生存して記録を終えた場合だけ[時間管理](time.md)の `advanceSeason` で次季に進む。

呼び出し済みの季節を関数内には保存しない。同じ入力で再計算すると同じ結果になるが、返された状態を同じ季節の手順2に再投入すると二重更新になる。[人生の進行](life-simulation.md)では[出産判定](reproduction.md)に冬の季節更新後、着床判定に秋のイベント効果適用後の状態を渡す。保護や入園に至る経路全体は未実装。

## 季節と生活場所による変化

[季節の設定](../src/data/bearCondition.ts)の `trialBearConditionConfig` は[初期設定](../src/data/initialProfile.ts)の上下限を共有する。NとHは各0〜100の整数。野生では開始時のNに該当する増減を**すべて足してから**範囲に収める。

| 季節 | 基礎 | 年間環境の補正 |
| --- | --- | --- |
| 春 | +4 | 食料が多なら+4、並なら0、少なら−4 |
| 夏 | −4 | 食料が多なら+4、並なら0、少なら−4 |
| 秋 | +20 | 堅果が豊なら+12、並なら0、凶なら−12 |
| 冬 | −20 | 通常なら0、厳しい冬なら−4 |

- 春の開始時にNが50未満なら+4。開始時に母を死亡で失っていて「母に依存する時期」なら、季節を問わず−8。両方に該当すれば合算する。通常の子別れや独り立ち以降には孤立の減点を行わない。
- **更新後のN**が30未満ならHを−6、30以上50未満なら据え置き、50以上なら+2。Hも範囲に収める。例えば夏にNが33から29に下がると、その夏にHが6下がる。
- 保護と園ではP19だけを使う。野生の食料・冬眠・孤立・栄養による健康補正は加えない。

| 生活場所 | 適用時期 | N | H |
| --- | --- | --- | --- |
| 保護 | 野生の更新を済ませた保護当季（`t === enteredAt`）は据え置き。翌季から丸一季節ごと | +8 | +10 |
| 園 | 入園初季から毎季。冬も同じ | 70に向け最大5点移動。例として68も72も70になる | +3 |

## イベント結果の反映

[イベント定義](../src/data/events.ts)の固定結果は `resolution.effects`、選択結果は選ばれた項目の `effects` を渡す。`addNutrition` と `addHealth` の参照を[イベント設定](../src/data/eventParameters.ts)から読み、記載順に**効果ごとに**上下限を適用する。母子関係や誘引物に関する操作はこの関数では処理しない。

| 対象 | 点数への反映 |
| --- | --- |
| E05 新緑・E06 アリ・E08 ドングリ | 通常の採食は季節更新に含む。`P17.forageGain` は効果直前のNが70未満のときだけ追加で+4。70以上でもイベント自体は除外しない |
| E09 凶作の秋 | 代替食ならN+6、遠出なら±0。採食の70点制限は使わない |
| E32 事故・傷病 | どちらもH−24。Nはそのまま |

同じ季節に採食でNが49から53に戻っても、Hを再計算しない。E07・E20もP17の採食を使う設計だが、今回の試作データには含めていない。E09・E32の結果は[イベントの結果処理](../src/simulation/eventResolution.ts)で選ぶ。妊娠・出産・育児による独自の消費は加えない。

## 凶作の秋から冬までの例

`src/simulation/` から呼ぶ例。秋の開始時点と、E09で代替食を得た結果を固定して計算を追う。凶作でも基礎分と合わせるとNは8増える。代替食を得た後の64で冬の蓄えを判定するため、冬の更新後に44になってもE18は発生しない。

```ts
import { trialBearConditionConfig as config } from '../data/bearCondition'
import { trialEvents } from '../data/events'
import { trialGrowthConfig } from '../data/growth'
import { trialInitialConfig } from '../data/initialProfile'
import { applyConditionEffects, updateSeasonCondition } from './bearCondition'
import { createInitialProfile } from './initialProfile'
import { createRandomStreams } from './random'
import type { SeasonInput } from './seasonContext'
import { advanceSeason } from './time'

const random = createRandomStreams('42')
const { profile, forest, state } = createInitialProfile(random.life, trialInitialConfig)
const input: SeasonInput = {
  profile,
  forest,
  growth: trialGrowthConfig,
  state: { ...state, t: 3, nutrition: 50 },
  annual: { regionId: forest.regionId, springT: 1, food: '並', mast: '凶', winter: '通常' },
}
const autumn = updateSeasonCondition(input, config)
const result = trialEvents.find((event) => event.id === 'E09')?.resolution
if (result?.kind !== '選択') throw new Error('E09の結果が未定義です')
const food = result.options.find((option) => option.key === 'alternative')
if (!food) throw new Error('代替食が未定義です')
const fed = applyConditionEffects(autumn.state, food.effects, config)
const winter = updateSeasonCondition({ ...input, state: advanceSeason(fed) }, config)
console.log(autumn.state.nutrition, fed.nutrition, winter.state.nutrition) // 58 64 44
console.log(autumn.state.health, fed.health, winter.state.health, winter.trigger) // 82 82 82 undefined
```

## 入力と検証

- [季節情報の照合](../src/simulation/seasonContext.ts)はイベント抽選と共通。野生の季節更新には現在の森と、その地域・環境年度が一致する `annual` が必要。冬は直前の春から同じ年度を使う。必要な情報が欠けた場合は並作や通常の冬で補わずエラーにする。誕生時、すでに枯渇した状態、保護・園の更新には年間環境は不要。
- 入力時点で範囲外の点数、小数、非有限値、不正な施設への入所時点、使用する増減や合計が安全な整数でない場合は例外にする。点数の参照先・種別・単位を検査し、暫定値を無効にした場合は暫定の効果値を使わない。
- [単体テスト](../src/simulation/bearCondition.test.ts)では季節と補正の組み合わせ、Nの29・30・49・50、上下限、保護・園の開始時点、効果の適用順、枯渇、入力の不変性を検証する。上の例に加え、更新後の状態で実際にE09を抽選し、結果を次季に渡すテストもある。

```sh
docker compose exec web npm run test -- src/simulation/bearCondition.test.ts
docker compose exec web npm run check
docker compose exec web npm run build
```
