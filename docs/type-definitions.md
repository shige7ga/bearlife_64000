# ゲームの型定義と検査方法

[Issue #16](https://github.com/shige7ga/bearlife_64000/issues/16) で、[データ設計案](event-data-design.md)を表現する型を `src/types/` に追加した。型はデータを受け渡すための約束を表す。Reactに依存せず、読み込んでも抽選や状態更新は行わない。[ルール案](simulation-rules.md)と[設定表](simulation-parameters.md)の未承認の値は採用していない。

## どの型を使うか

| ファイル | 主な型 | 何を表すか |
| --- | --- | --- |
| [common.ts](../src/types/common.ts) | `Season`、`GrowthStage`、`Activity`、`EvidenceBasis`、各種ID・キー | 季節、成長段階、活動状態、根拠の4区分、データ間の参照 |
| [bear.ts](../src/types/bear.ts) | `Profile`、`BearState`、`Location`、`Reproduction` | 変わらない出生情報と、季節に応じて変わる所在地・家族・身体の状態 |
| [environment.ts](../src/types/environment.ts) | `Region`、`RegionPolicy`、`Forest`、`Facility`、`AnnualEnvironment`、`ForestAttractants` | 地域の固定情報、管理方針の有効期間、春から翌冬までの環境、森ごとの誘引物 |
| [evidence.ts](../src/types/evidence.ts) | `Source`、`Finding`、`Claim`、`Measurement`、`Case` | 書誌情報、知見に含まれる個々の主張と測定値、対象種・発生時期・出典を持つ実例 |
| [parameter.ts](../src/types/parameter.ts) | `Parameter`、`ParameterEntry`、`EventWeightRef` | P番号ごとの項目、単位、候補・採用の区別、任意枠の重みへの参照 |
| [event.ts](../src/types/event.ts) | `EventDefinition`、`EventRoute`、`EventCondition`、`EventResolution`、`EventEffect` | 起こり得る出来事の経路、条件、結果、効果。複雑な処理は `EventHandler` の名前で指定 |
| [run.ts](../src/types/run.ts) | `RunSpec`、`RunVersions` | シード、指定した初期条件、ルールやデータごとの版 |
| [record.ts](../src/types/record.ts) | `LifeRecord`、`SeasonRecord`、`EventOccurrence`、`InternalStep`、`LifeEnding`、`PresentationRecord` | 実際に起きた出来事や内部処理、終了情報、表示場面と振り返り |
| [story.ts](../src/types/story.ts) | `StoryText`、`StoryCondition`、`Speaker` | 描写・セリフからイベント、結果、組み合わせ、個別の主張への参照 |

型だけを使うときは定義元から `import type` で読み込む。ファイル間の依存を追いやすくするため、全型を再公開する `index.ts` は置いていない。

## 例で読む発生経路

[型検査例](../src/examples/game-types.typecheck.ts)の E27 では、入園初季の必須経路と、以降の任意経路を一つのイベントにまとめる。次は `src/examples/` から参照する場合の抜粋。

```ts
import type { EventRoute } from '../types/event'

export const routes = [
  { key: 'arrival', mode: '必須', trigger: '入園初季' },
  {
    key: 'daily',
    mode: '任意',
    trigger: '任意枠',
    weight: 'P23.E27',
    when: [{ life: ['園'], firstZooSeason: false }],
  },
] satisfies readonly EventRoute[]
```

- **型の使い分け**　`interface` は `Profile` のように決まった項目を持つオブジェクトの形を表す。拡張して項目を追加できる。`type` は型に名前を付ける仕組みで、文字列の候補や複数の形の組み合わせにも使える。
- **選択肢と必須項目**　Union は `|` で候補をつなぐ。たとえば `Season` は春・夏・秋・冬のどれか。共通の項目で候補を見分ける仕組みが Discriminated Union（判別可能なユニオン）。`mode` が「任意」なら `weight` が必須になる。入園初季に重みを付けるとエラーになる。所在地・繁殖状態・終了情報では `kind` を使う。
- **検査と型の指定**　`satisfies` は記述した値の具体的な型を保ちながら、指定した型に合うかを検査する。`as` による型アサーションは開発者の指定を優先して不足を見落とす場合があるため、例の検査には使わない。
- **読み取り専用**　`readonly` はその型を通した代入を防ぐ。`satisfies` だけでは元の変数に読み取り専用の制約は付かない。定義を外部に渡す際は `readonly EventRoute[]` などを明示する。実行時にオブジェクトが凍結されるわけではない。過去の記録を残す処理では、変更する箇所を新しい値に置き換える。

## 設計案を型にしたときの判断

- **一頭の経過**　年齢と季節は `BearState.t`、きょうだい数は `Profile.litterSize`、経験は履歴から求める。分散後も出生した森を引けるように `LifeRecord.forests` を持つ。オスの交尾経験も結果に記録でき、妊娠や育児の状態とは別に扱う。性別と繁殖状態の整合は処理側で確かめる。
- **繁殖の記録**　[繁殖処理](reproduction.md)はE14と成立したE15・E16を `EventOccurrence` として残す。不成立と育児中の経過は `InternalStep.reproductionResult` で区別する。子別れの時点は親の `SeasonRecord.t`、頭数は `before.reproduction` の `livingCount` から読める。
- **記録と表示**　`SeasonRecord` の開始・終了の写しには通常の所在地だけを許し、途中の `StepSnapshot` には捕獲中も許す。終了情報の有無を `LifeRecord.status` で区別する。死亡には死因を求め、安全上限は観察の打ち切りとして記録する。演出用の `StorySelection`、場面、`LifeReview` は `PresentationRecord` に分け、季節と処理順の組 `RecordKey` で履歴を参照する。
- **経路と条件**　設計案の Route は用途が伝わるよう `EventRoute` とした。MVP候補には経路が必要。E21・E29などの地域拡張は空の経路で下書きにできる。`when` と `unless` は省略できる。指定する場合は `NonEmptyList` で空配列を、`AtLeastOne` で空の条件や範囲を防ぐ。判定に必要な情報が欠けた場合は `ConditionResult` の「不明」で表せる。[条件の照合規則](event-data-design.md#発生条件と抽選)は処理を実装するときに使う。
- **設定値**　`ParameterRef` は P番号と項目キーを結ぶ。任意枠の `EventWeightRef` は P21〜P23 と E番号に絞り、確率 `P28.captureChance` との取り違えを防ぐ。確率の内部単位は 0〜1。採用値 `value` は確定時だけ、目標・暫定は `candidate` のみとし、未確定に仮の0を入れない。
- **地域と根拠**　地方・都道府県・個体群のIDを別々に管理する。事例の発生期間、出典の公表日、方針の有効期間、ゲーム内の経過季節を分ける。E09の創作例は `eventId` でイベントにつながり、イベントから知見 B06、個別の主張の引用から出典 S05 をたどれる。解説には `ClaimRef` で主張を指定できる。測定値や標本数が未確認なら `{ status: '未確認' }`、該当しないなら `{ status: '対象外' }` を使い、観測値の0と区別する。

## 検査範囲と引き継ぎ

`docker compose exec web npm run typecheck` で[検査用ファイル](../src/examples/game-types.typecheck.ts)を含む `src/` 全体を検査する。`@ts-expect-error` の次の行でエラーが出なくなると、検査自体が失敗する。例はアプリから読み込まず、ゲーム用の設定や実データには使わない。

| 検査する段階 | 確認する内容 |
| --- | --- |
| TypeScript | IDの接頭辞や番号の形、未定義の季節、経路ごとの重み、育児時の頭数の有無、終了時の死因の要否 |
| データ読み込み・実行時とVitest | 正確な採番形式、ID・キーの重複や参照先、数値の単位・上下限、出生頭数と生存頭数、状態とイベントの整合、後続の循環、過去の記録が変わらないこと |
| 資料レビュー | 調査地域・期間・分母の妥当性、各主張の根拠区分、創作と解説の区別 |

[Issue #17](https://github.com/shige7ga/bearlife_64000/issues/17)の[乱数と抽選](random.md)では `RunSpec.seed` に32ビット符号なし整数の10進文字列を、`RunVersions.random` に `RANDOM_VERSION` を記録する。[初期プロフィール生成](initial-profile.md)では `RunSpec` の指定条件を確認し、`Profile`・`BearState`・`Forest` を別々に生成する。固定入力で出生結果と乱数の続きまで検証した。[一生の生成](life-simulation.md)では、`RunSpec` を再利用したときに `LifeRecord` 全体が一致することをテストしている。`ending.recordKey` の `t` と `order` から最後のE19またはE30を参照できる。異なる版での再現性は未保証。
