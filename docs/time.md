# 年齢・季節と成長段階

[Issue #19](https://github.com/shige7ga/bearlife_64000/issues/19)で実装した[時間管理](../src/simulation/time.ts)は、誕生した冬を最初の1季節と数える。現在の時刻を表すのは [`BearState.t`](../src/types/bear.ts) だけ。`t` は誕生から**すでに経過した季節の数**なので、最初の冬は `0` になる。

## 年齢は冬、環境年度は春に変わる

| t | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 満年齢 | 0 | 0 | 0 | 0 | 1 | 1 | 1 | 1 | 2 |
| 季節 | 冬 | 春 | 夏 | 秋 | 冬 | 春 | 夏 | 秋 | 冬 |
| 年度の春 `springT` | なし | 1 | 1 | 1 | 1 | 5 | 5 | 5 | 5 |

- `getAge(t)` は `Math.floor(t / 4)` で、過ぎた年の数を返す。
- `getSeason(t)` は `t % 4` を冬・春・夏・秋の順で読み替える。
- `getEnvironmentSpringT(t)` は直近の春の `t` を返す。最初の冬は `undefined`。春以降は `(t - 1) % 4` が春から過ぎた季節数なので、その数を `t` から引く。

例えば `t=4` で満1歳になっても、直前の秋と同じ年度の冬を過ごす。年齢で年度を切り替えると、秋の実りと冬の条件を別々の年度から読むことになる。時間管理では年度の起点だけを求める。[環境処理](../src/simulation/environment.ts)が春の定着判定後に年間環境を作り、翌冬まで地域と [`AnnualEnvironment.springT`](../src/types/environment.ts) を照合する。

年齢や季節を状態に書き戻さない設計を**単一の情報源（Single Source of Truth）**という。`t` だけを進めれば、年齢だけ更新し忘れることがない。`getTimeInfo` はその時点での判定用に値をまとめる。季節が変わったら新しい `t` から計算し直す。

## 初期状態から次の季節へ

[初期プロフィール生成](initial-profile.md)とつなぐ例。`src/simulation/` からの相対パスで示す。すでに `startLife` の戻り値があれば、その `state` と `profile` を使い、初期生成や乱数生成器の作成を繰り返さない。

```ts
import { trialGrowthConfig } from '../data/growth'
import { trialInitialConfig } from '../data/initialProfile'
import { createInitialProfile } from './initialProfile'
import { createRandomStreams } from './random'
import { advanceSeason, getTimeInfo, matchesTimeFields } from './time'

const random = createRandomStreams('42')
const { state, profile } = createInitialProfile(random.life, trialInitialConfig)
const winter = getTimeInfo(state.t, profile.sex, trialGrowthConfig)

// この例では、今季の処理と記録が済み、生存して次の季節へ進めると仮定する。
const next = advanceSeason(state)
const spring = getTimeInfo(next.t, profile.sex, trialGrowthConfig)
const matches = matchesTimeFields(spring, {
  season: ['春'],
  age: { gte: 0, lt: 1 },
  stage: ['母に依存する時期'],
})

console.log(state.t, winter.season, next.t, spring.season, matches) // 0 冬 1 春 true
```

`advanceSeason(state)` は `{ ...state, t: state.t + 1 }` を返す。元の冬の状態を残したまま、春の状態を得られる。これが**イミュータブルな更新**。所在地や繁殖状態などの内側のオブジェクトは共有するので、後続の処理でも直接書き換えない。

時間管理の関数はすべて、同じ入力から同じ結果を返し、外部の状態を変えない**純粋関数**。時刻、タイマー、Reactの描画、人生用・演出用の乱数を使わない。上の例で乱数を使うのは出生情報を決める段階だけ。

## 成長の境界と生活状態

`getGrowthStage(t, sex, config)` は[既存の6区分](../src/types/common.ts)を返す。[試作用の成長設定](../src/data/growth.ts)は[パラメーター案](simulation-parameters.md)のP03・P08を試すために呼び出し元から明示する。**以下の数値は未承認のゲーム上の仮定**であり、個々のクマの発達時期を断定するものではない。設定を省略したときの既定値は設けない。

| 成長段階 | 判定 | 試作用設定での例 |
| --- | --- | --- |
| 新生児期 | 誕生した冬のみ | `t=0` |
| 母に依存する時期 | 最初の春から `independenceT` の直前まで | `t=1〜5` |
| 独り立ち | `t === independenceT` の1季節のみ | `t=6`（1歳の夏） |
| 若齢期 | 独り立ちの翌季節から `maturityAge[sex]` 未満まで | オスは `t=7〜11`、メスは `t=7〜15` |
| 成獣期 | 成熟年齢以上、`seniorAge` 未満 | オスは満3歳、メスは満4歳から、いずれも満15歳未満 |
| 高齢期 | `seniorAge` 以上 | 満15歳の冬 `t=60` 以降 |

`getTimeInfo(t, sex, config)` は `age`、`season`、`springT`、`stage` に加え、誕生時の `isBirth`、授乳期間の `isNursingPeriod`、独立の節目の `isIndependence`、成熟済みの `isMature`、高齢期の `isSenior` を返す。高齢期も成熟済みとして扱う。

- 授乳期間は `t=0` から `nursingEndT` を含むまで（試作は `t=1` まで）。実際の授乳には母との同行などの確認も必要。
- 母を失っていても、保護先や園にいても年齢上の段階は進む。独立の節目だけで `mother` を変更したり、母の死亡や子別れを記録したりしない。
- 冬の判定だけでは冬眠は決まらない。野生での入穴・出穴や施設での生活は別の処理が担当する。

## 後続の処理とのつなぎ方

[一生の進め方](simulation-rules.md#一生の進め方)に沿って、時間を読む処理と出来事を起こす処理の**責務を分ける**。

1. 今季の各イベントは同じ `t` を読む。[Issue #20](https://github.com/shige7ga/bearlife_64000/issues/20)で利用する `matchesTimeFields` は [`EventConditionFields`](../src/types/event.ts) の `age`・`season`・`stage` だけを照合する。項目間はすべて一致、リスト内はいずれか一致。時間の指定がなければ時間の制約はない。イベント全体の成立や抽選結果は決めない。
2. `matchesAgeRange(1, { gte: 1, lt: 2 })` は `true`。下限を含み、上限を含まない。片側だけでも指定できる。P番号の参照は呼び出し側で数値に解決する。[イベントの条件判定](event-lottery.md)では、参照先と単位を確認し、使える値がなければ設定エラーにする。
3. [人生の進行](life-simulation.md)を担う `advanceLifeSeason` は、今季の[栄養・健康の更新](bear-condition.md)や[生存判定](survival.md)を経て記録を確定する。生存した季節だけ、イベントの件数にかかわらず `advanceSeason` を1回呼ぶ。死亡や安全上限で終了した場合は時間を進めない。

成長設定を変えれば同じ `t` でも段階が変わり得る。出生時の版照合では成長設定を検証しないため、成長設定を変更したら[人生全体の設定](../src/data/lifeSimulation.ts)の `parameterVersion` も更新する。

## 不正な入力とテスト

`t`、年齢、各境界には0以上の安全な整数を使う。丸めや補正はしない。`Number.MAX_SAFE_INTEGER` の季節は読めるが、その次には進めない。これは数値表現の限界で、ゲームの寿命や安全上限は別途決める。

独立は最初の春と授乳期間が終わった後とし、独立の翌季節に若齢期があることを確認する。両性とも成熟が高齢期より早く、高齢期の開始を安全な `t` で表せる必要がある。不正な数値や順序は `RangeError`、成長設定の省略や年齢条件への未解決の参照は `TypeError` とする。

[単体テスト](../src/simulation/time.test.ts)では境界の前後、出生処理との接続、元の状態の保持、乱数を消費しないこと、設定変更と不正入力を検証する。

```sh
docker compose exec web npm run test -- src/simulation/time.test.ts
docker compose exec web npm run check
docker compose exec web npm run build
```
