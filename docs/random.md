# シード付き乱数と共通の抽選

[Issue #17](https://github.com/shige7ga/bearlife_64000/issues/17)で[乱数生成と抽選関数](../src/simulation/random.ts)を実装した。[人生全体の生成](life-simulation.md)では、[初期プロフィール生成](initial-profile.md)から[生存判定](survival.md)まで同じ人生用の生成器を引き継ぐ。再現するときは記録したシードから生成器を作り直す。[タイトル画面の開始操作](ui-design.md)で `generateSeed()` を一度呼び、シードと各版を `record.run` に保持する。画面の再描画では乱数を消費しない。記録の永続化は未実装。

## 使用例

`src/simulation/` 内の別ファイルから使う例。数字・文章・重みは動作確認用で、ゲームの設定値には使わない。

```ts
import { chance, createRandomStreams, pick, pickWeighted, randomInt } from './random'

const { life, presentation } = createRandomStreams('42')
const decimal = life()                         // 0.12848330102860928
const integer = randomInt(life, 1, 6)          // 1
const passed = chance(life, 0.3)               // true
const text = pick(presentation, ['朝', '昼'])   // '朝'
const choice = pickWeighted(life, [
  { key: 'A', weight: 60 },
  { key: 'B', weight: 30 },
  { key: 'C', weight: 10 },
])
console.log(decimal, integer, passed, text, choice?.key) // 0.12848330102860928 1 true 朝 B
```

`life` と `presentation` は呼ぶたびに次の数を返す関数。抽選には `life` のように**関数そのもの**を渡す。先に `life()` を呼ぶと、結果が固定されている場合にも乱数を一つ消費してしまう。単独の生成器だけが必要な検証では `createRandom('42')` で人生用と同じ列を取り出せる。

## シードと内部状態

- **新規開始**　`generateSeed()` は [Web Crypto の getRandomValues](https://developer.mozilla.org/ja/docs/Web/API/Crypto/getRandomValues) で `Uint32Array` の1要素を満たし、その値を10進文字列で返す。新規作成時だけ呼ぶ。重複しないことは保証しない。Web Crypto が使えない環境ではエラーをそのまま伝える。
- **有効な入力**　0〜4,294,967,295 の整数、または同じ値を表す10進文字列。保存用の [RunSpec.seed](../src/types/run.ts) には `'0'`、`'42'` のように余分な先頭の0がない半角数字を使う。空白、符号、指数表記、小数表記、範囲外の値などは `RangeError`。無効な入力を丸めたり再抽選したりしない。
- **疑似乱数**　最初の内部状態をシードで決める。呼び出しのたびに一定の数を足して下位32ビットを残し、出力用のコピーをビット演算と `Math.imul` で混ぜる。符号なし整数に戻して 2³² で割ると、0以上1未満の小数になる。前回までの状態と操作が同じなら次の値も決まる。これが決定論的という意味。
- **方式と版**　`RANDOM_VERSION` は `splitmix32-v1`。[Tommy Ettinger が提示した32ビット版の方式](https://gist.github.com/tommyettinger/46a874533244883189143505d203312c?permalink_comment_id=4365431)を採用した。Mulberry32で一部の出力値を生成できない点を避けながら、状態を一つの整数で管理できる。加算は `0x9e3779b9`、混合の乗数は順に `0x21f0aaad`、`0x735a2d97`。実装と固定入力のテストでこの組を管理する。
- **用途の分離**　人生用はシードそのもの、演出用は最上位ビットを反転した値から始める。開始位置は同じ周期内で 2³¹ 回分離れ、各関数が別々の内部状態を持つ。片方を何回呼んでも、もう片方は進まない。独立しているのは状態の更新であり、統計的な独立性までは保証しない。

## 抽選の規則

| 呼び出し | 乱数を1回消費する場合 | 消費しない場合 |
| --- | --- | --- |
| `randomInt(random, min, max)` | 両端を含む整数を一つ選ぶ | 両端が同じならその値 |
| `chance(random, p)` | 乱数が p 未満なら成立。等しい場合は不成立 | 0なら必ず false、1なら必ず true |
| `pick(random, items)` | 配列の位置を等しい幅で区切って一つ選ぶ | 空なら `undefined`、1件ならその要素 |
| `pickWeighted(random, items)` | 正の重みを持つ候補が複数なら、入力順に重みを積み上げる | 空・全件0なら `undefined`、正の重みが1件ならその要素 |

重み付き抽選は `weight` を持つ要素を受け取り、選んだ要素をそのまま返す。[WeightedOption](../src/types/parameter.ts) も渡せる。重みが60・30・10なら、乱数が0以上0.6未満でA、0.6以上0.9未満でB、0.9以上1未満でCになる。境界では次の候補に進む。重み0は飛ばす。計算では「累積した重み ÷ 合計」が乱数を初めて超える候補を選ぶ。乱数に合計を掛けると、例えば `0.29 * 100` が29をわずかに下回るため。

次の場合は抽選前に `RangeError` を投げる。

- 整数の両端が安全な整数でない、最小値が最大値を上回る、候補数が 2³² を超える。
- 確率が有限の0〜1に収まらない。30%を指定するときは `0.3` を渡す。
- 負の重み、有限でない重み、合計が有限にならない重みがある。

テストなどで差し替えた関数が0以上1未満の有限値を返さない場合は、呼び出し時に `RangeError` になる。乱数の刻みは 1 / 2³²。整数の候補数で 2³² を割り切れない場合、区間ごとの取り得る値の個数には最大1個の差がある。極端に小さい重みや大きさの差がある場合も数値精度の制約を受ける。

## 人生を再現するための条件

1. 開始時に `RunSpec.seed` と `RunVersions.random` に使用したシードと版を残す。再現時は対応する版を確認し、生成器を一組だけ作る。Reactの再描画や画面の送り戻しで生成器を作り直したり、抽選したりしない。
2. [Issue #18](https://github.com/shige7ga/bearlife_64000/issues/18) では `startLife` が一組の生成器を作り、`createInitialProfile` に `life` を渡す。以降の処理は返された `random.life` を使う。[初期抽選の順序案](simulation-rules.md#再現性)は性別、同腹数、里との距離、事業区域。指定済みの項目には乱数を使わない。たとえ結果が同じでも、指定した場合と抽選した場合で後の列の位置が変わり得る。
3. [イベントの選び方](simulation-rules.md#イベントの選び方)に従い、条件外の除外、E番号の数値順への並べ替え、「静かな季節」の追加、結果候補の順序管理は呼び出し元が行う。実イベントがなければ乱数を消費しない。必須の設定データが欠けている場合は、呼び出し元で不備を報告する。
4. 今後、記録に合わせて文章の組や象徴場面を選ぶときは `presentation` を使う。共通処理は現在時刻、ブラウザの状態、`Math.random()` を参照しない。

**同じシードだけでは同じ人生を保証できない。** 初期条件と指定の有無、呼び出し順、候補順、ルール・パラメーター・イベント・地域・乱数方式の各版も揃える。乱数方式や用途の分け方、共通抽選の消費規則を変更したら `RANDOM_VERSION` を更新する。ゲームデータの変更では該当データの版を更新する。演出・出典まで揃える場合は[版管理の範囲](event-data-design.md#再現するための版管理)も確認する。旧版のデータや処理がない場合や異なる版での再現は保証しない。

## 検証方法

```sh
docker compose exec web npm run test -- src/simulation/random.test.ts
docker compose exec web npm run check
docker compose exec web npm run build
```

[単体テスト](../src/simulation/random.test.ts)ではシード42の先頭4回を 2³² 倍して、人生用は `551831576, 144025891, 322543647, 3034809370`、演出用は `128505748, 1482607845, 592170080, 1570404495` と照合する。境界は `() => 0.6` などの制御した関数、消費回数は `vi.fn` で検証する。偶然の出現頻度を合否に使わない。
