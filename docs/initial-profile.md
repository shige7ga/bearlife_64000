# 誕生時のプロフィールと初期状態

[Issue #18](https://github.com/shige7ga/bearlife_64000/issues/18)で、一頭が生まれた冬の情報を生成できるようにした。試作に使う設定は呼び出し元が選ぶ。設定を省略した場合に自動で採用する値はない。

## シード42で試す

`src/simulation/` 内で出生処理だけを試す例。ここで使わない版は「未使用」と明示する。[一生を生成する](life-simulation.md)ときは `createLifeRun('42')` で人生全体の版を含む開始条件を作り、`simulateLife` に渡す。

```ts
import { trialInitialConfig } from '../data/initialProfile'
import type { RunSpec } from '../types/run'
import { INITIAL_RULES_VERSION, startLife } from './initialProfile'
import { RANDOM_VERSION } from './random'

const run: RunSpec = {
  seed: '42',
  versions: {
    rules: INITIAL_RULES_VERSION,
    parameters: trialInitialConfig.parameterVersion,
    regions: trialInitialConfig.birthplace.version,
    random: RANDOM_VERSION,
    events: '未使用',
    stories: '未使用',
    sceneSelection: '未使用',
    findings: '未使用',
    sources: '未使用',
    cases: '未使用',
  },
}

const birth = startLife(run, trialInitialConfig)
console.log(birth.profile, birth.state, birth.forest)
```

新しいシードが必要なときは開始前に一度だけ [generateSeed()](random.md) を呼び、結果を `run.seed` に入れる。再現時は記録した文字列を使う。

| 戻り値 | シード42・指定なしで得られる内容 |
| --- | --- |
| `profile`（[Profile](../src/types/bear.ts)） | オス、出生した森 `F-origin`、自分を含めて同腹1頭。きょうだいは `litterSize - 1` で0頭 |
| `state`（[BearState](../src/types/bear.ts)） | `t = 0`、栄養60、健康80、野生で `F-origin` にいる。母と同行中、定着は未判定、繁殖は平常。移動予約なし |
| `forest`（[Forest](../src/types/environment.ts)） | `F-origin`、地域は `R-common`（架空の「日本の森」）。里に近く、他獣の捕獲事業区域外 |
| `run`（[RunSpec](../src/types/run.ts)） | 開始時のシード・版・指定条件。出生結果とは別に保持する |
| `random` | `life` は5番目、`presentation` は1番目の値を次に返す。後続の処理にはこの生成器を渡す |

`Profile` は誕生時から変わらない情報、`BearState` は現在の状態を表す。移動しても出生した森を参照できるよう、後で [LifeRecord](../src/types/record.ts) を作るときは `forest` を森の一覧に残す。出生時は `profile.birthForestId` と野生の `state.location.forestId` が同じ森を指す。地域はその森の `regionId` で参照する。

[誕生と成長の案](simulation-rules.md#誕生と成長)では、`t = 0` が0歳の冬・新生児期に当たる。授乳はP03の期間と母の同行から判断する。年齢、季節、成長段階、授乳フラグ、きょうだい数は保存しない。通常の冬眠穴を前提とし、前年度の環境も冬の減算もない。食料・堅果の豊凶・冬の厳しさ・誘引物は最初の春以降の担当になる。

## 設定と抽選の順序

[試作用設定](../src/data/initialProfile.ts)の版は `birth-trial-v1`。次の項目はすべて**暫定のゲーム上の仮定**。実際の出生性比や生息地の割合を表す数値ではない。各P番号の理由、調整幅、知見・出典ID、承認状態は[パラメーター表](simulation-parameters.md)で管理する。生成処理に渡す `InitialProfileConfig` には実行に必要な項目だけをまとめた。

| 設定 | 試作で使用する項目 | 抽選 |
| --- | --- | --- |
| P03 | `birthT` は誕生を起点とする0 | なし |
| P04 | `birthplace` は共通地域、`sexWeights` はオス・メスの順で1対1 | ① 性別 |
| P05 | `litterWeights` は1・2・3頭の順で45・100・15 | ② 同腹数 |
| P06 | `minPoints` 〜 `maxPoints` は0〜100の整数。初期の `nutrition` は60、`health` は80 | なし |
| P10 | `nearVillageChance` は0.4、`trappingAreaChance` は0.2 | ③ 里との距離、④ 事業区域を別々に判定 |

P05では一腹の重み45・50・5に、それぞれの頭数1・2・3を掛けた主人公用の重みを使う。2頭の一腹には主人公になり得る子が2頭いるため。順序付きの候補には [WeightedOption](../src/types/parameter.ts) を使い、同腹数のキーは正の整数の10進文字列で記載する。抽選後の `litterSize` は数値になる。

[開始処理](../src/simulation/initialProfile.ts)の `startLife` が版を照合し、`createRandomStreams` で生成器を一組作る。`createInitialProfile(life, config, overrides)` は受け取った関数で `pickWeighted` を2回、`chance` を2回の順に使う。これが**依存性の注入**の例で、テストでは同じ引数に決まった数を返す関数を渡し、抽選順や呼び出し回数を検査できる。Reactや現在時刻には依存しない。

## 一部を指定して再現する

上の例と同じ設定で性別、初期栄養、里との距離を指定する例。

```ts
const specified = startLife(
  { ...run, overrides: { sex: 'メス', nutrition: 0, nearVillage: false } },
  trialInitialConfig,
)
console.log(specified.profile, specified.state, specified.forest)
```

この場合、同腹数と事業区域だけを順に抽選する。シード42の最初の2値を使い、同腹1頭、事業区域内になる。栄養0の扱いは後続の判定に委ね、ここで死亡記録は作らない。

- `overrides` には `sex`、`litterSize`、`birthForestId`、`nutrition`、`health`、`nearVillage`、`trappingArea` を指定できる。`0` と `false` も指定値として保持する。
- 指定済みの項目、正の重みの候補が1件、確率0・1のときは抽選を省く。人生用の消費は0〜4回。IDや初期点数、演出用の消費は0回。
- 全候補の重みが0、負の重み、不正な確率、点数範囲外、未登録の森、重複ID、地域不一致などは抽選前に拒否する。指定で上書きする項目も設定を検査する。重み0の候補を指定した場合や、確率で固定された結果と矛盾する場合もエラーにする。
- 再現にはシード、指定の有無と内容、候補順を含む設定、処理とデータの各版を揃える。開始時にルール `birth-v1`、パラメーター、地域 `common-forest-v1`、乱数 `splitmix32-v1` の4つを照合する。版は内容から自動生成されないため、変更時は対応する版を更新する。別の版での一致は保証しない。

## 拡張と検証

出生先を追加するときは[地域と森の対応](../src/data/regions.ts)に森のIDと地域IDを登録する。既定の森は配列順に依存しない。現状は設定ごとに一つの架空地域を使う。実在地域を導入する場合は地域の照合と選択方法を別途設計し、抽選順・版・テストも見直す。年間環境の更新は出生処理から分ける。

[時間管理](time.md)に `state.t` と `profile.sex`、成長設定を渡す。時間を進めても乱数は消費しない。誕生した冬は初期プロフィールを使ってE01〜E03を記録し、[生存判定](survival.md)へ進む。[栄養・健康の季節更新](bear-condition.md)は最初の春から適用する。[繁殖](reproduction.md)で母として出産する際の頭数は、本人の同腹数と別の重みで抽選する。[誕生プロフィール画面](ui-design.md)は一生の記録から `profile` と `seasons[0].start` を読み取る。画面専用に出生処理を再実行しない。記録の永続化は未実装。

[単体テスト](../src/simulation/initialProfile.test.ts)は固定シードと制御した乱数で検証する。実行はプロジェクト直下で行う。

```sh
docker compose exec web npm run test -- src/simulation/initialProfile.test.ts
docker compose exec web npm run check
docker compose exec web npm run build
```
