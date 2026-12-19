# クマ人生の画面と観察記録

[Issue #24](https://github.com/shige7ga/bearlife_64000/issues/24) で、[野生の一生を生成する処理](life-simulation.md)を開始ボタンにつないだ。Issue #25で[季節ごとの観察記録](presentation.md)を追加した。誕生プロフィールを開いた時点では、その後の出来事や死因を伏せる。

## 画面と操作

| 画面 | 表示するもの | 操作 |
| --- | --- | --- |
| [タイトル](../src/pages/TitleScreen.tsx) | タイトル、対象種、紹介文、プレイ時間の目安と補足 | 「生まれる」で生成し、誕生プロフィールへ |
| [誕生プロフィール](../src/pages/BirthScreen.tsx) | 誕生を伝える見出し、対象種、6項目と2つの状態値 | 「人生を始める」で次へ。「タイトルに戻る」で記録を手放す |
| [観察記録](../src/pages/PlayingScreen.tsx) | 場面番号、年齢・季節と状態、出来事、注釈 | 「前へ」「次の出来事へ」で閲覧。最後は「人生を振り返る」へ |
| 振り返りの入口 | 読了の案内 | 最後の場面またはタイトルへ戻る |

## いつ生成し、何を渡すか

1. [App](../src/App.tsx) の `useState` で [GameSession](../src/gameSession.ts) を持つ。`title` には人生データがなく、`birth`・`playing`・`review` は `record`、誕生時の `birth`、場面と文章を確定した `reading` を共有する。
2. 開始ボタンを押したときだけ `startGame()` が `generateSeed()` → `createLifeRun(seed)` → `simulateLife(run)` の順に一度ずつ呼ぶ。出生もこの中で済む。初期プロフィールだけを別に抽選しない。
3. `getBirthProfile(record)` が最初の季節の開始情報を取り出す。誕生画面には `birth` と操作用の関数を渡す。誕生した冬に一生が終わっていても、終了時の状態を混ぜない。
4. 先へ進むときとプロフィールへ戻るときは `screen` だけを変える。開始条件と各版は `record.run` に残る。[再現](random.md)には同じシード、初期条件、設定、データと乱数方式の版が必要。タイトルに戻るかページを再読み込みすると記録は消える。再度開始すると新しいシードを取得する。性別やきょうだいの数が偶然同じになることはある。

StrictModeで描画が繰り返されても、描画中や `useEffect` 内では生成しない。`useRef` で開始処理の重複を防ぎ、共通ボタンではダブルクリックの2回目以降を無視する。画面が変わった後に同じ位置の別のボタンが押されるのを防ぐため。生成や出生情報の取得に失敗したときはタイトルに案内を出し、開始ボタンから再試行できる。

### 誕生時の9項目

| 表示 | 参照先と意味 |
| --- | --- |
| 種類 | MVPの対象種はニホンツキノワグマのみ。個体ごとの抽選項目には含めない |
| 性別・きょうだい | `record.profile.sex` と `litterSize - 1`。本人を除き、0頭は「ひとりっ子」 |
| 出生地域 | `profile.birthForestId` で出生した森を特定し、地域IDを照合して[地域設定](../src/data/regions.ts)の表示名を使う。「日本の森」は架空の地域 |
| 年齢・季節 | `record.seasons[0].t` を[時間管理](time.md)の `getAge` と `getSeason` に渡す |
| 家族 | `record.seasons[0].start.mother` の「同行中」を「母と一緒」と表示 |
| 栄養状態・健康状態 | 同じ `start` の `nutrition` と `health`、初期設定の `maxPoints`。点数は[ゲーム用の暫定値](bear-condition.md)で、実測値ではない |

## デザイン方針

[80億分の1 日本語版](https://1in8b.life/ja/) のタイトル、出生情報、人生の記録を参照した。大きな見出しから短い導入へ視線を導くこと、項目名と値に強弱を付けること、本文・数値・注釈を分けることを取り入れた。文章、図版、コードはクマ人生用に作成した。

一頭のクマの観察記録を読むように、落ち着いて文章や数値を追える画面にする。生成りの背景に余白を取り、見出しと細い罫線で情報をまとめる。大きな背景画、項目ごとのカード、影、グラデーション、動く装飾は使わない。主操作は各画面に一つ。現在体験できる範囲と、[完成時に目指す1〜5分](requirements.md)を区別する。

### 配色

[共通CSS](../src/index.css) の `@theme` から `bg-paper`、`text-ink` などのTailwindクラスを使う。画面ごとに色を再定義しない。

| 色名 | 色 | 使い方 |
| --- | --- | --- |
| `paper` | `#F4F1E6` | ページの背景、主ボタンの文字 |
| `forest` | `#4F7055` | 主ボタン、強調する文字、ゲージの現在値 |
| `sage` | `#A8B99C` | 区切り線、ゲージの下地。用途に応じて透過する |
| `accent` | `#D8B878` | 区切りに添える若葉など小さな装飾 |
| `ink` | `#364338` | 本文、見出し、値、フォーカス枠 |
| `muted` | `#5F6C60` | 補足と項目名。小さな文字が背景に埋もれないよう追加した色 |

`paper` に対するコントラスト比は本文が約9.2対1、メイン色と補足がそれぞれ約4.9対1。薄いサブカラーやアクセントカラーは小さな文字に使わない。

### 文字とレイアウト

- `.reading-page` は左右に余白を含めて最大37rem。短い画面は中央に収め、記録が長いときはページ全体を縦にスクロールする。スマホを横にして高さが30rem以下になるとタイトルと挿絵を横に並べる。
- `.game-title` と `.page-title` は明朝系で強弱をつける。本文と数値は日本語のゴシック系を優先し、本文の行高は1.9、短い紹介文は通常2.15にする。端末のフォントを使用する。
- `.subtitle` は対象種や記録の時点など、見出しを補う短い文に使う。長いイベント本文や解説は左揃えを基本とし、タイトルの紹介文のような固定の改行を入れない。
- `.record-grid` は項目名を上、値を下に置く。スマホは2列、`sm`（40rem）以上は3列。上下の罫線でまとまりを示す。[状態ゲージ](../src/components/StatusGauge.tsx)は項目名、棒、現在値と上限を横に並べる。桁をそろえ、`meter` でも値を伝える。
- [共通ボタン](../src/components/GameButton.tsx)は主操作を緑の塗り、タイトルへ戻る操作を文字で示す。矢印は進むときに右、戻るときに左を向ける。標準の `button` とフォーカス枠を使う。遷移時は `main` にフォーカスを移し、ページ先頭に戻す。

### 注釈・挿絵と今後の画面

- `.note` は本文より小さい13〜14px相当。状態値の説明はゲージのすぐ下に置く。ページ全体の補足には `.divider` を使い、短い説明と本文を分ける。
- [森のクマ](../src/assets/forest-bear.svg)と[眠る子グマ](../src/assets/sleeping-cub.svg)は、このゲーム用にSVGの図形で描いたドット絵。`.pixel-art` で拡大時の輪郭を保つ。見出しの上の小さな挿絵に限り、装飾用なので `alt=""` とする。挿絵は創作であり、生態の資料には使わない。
- 今後の年表、イベント、振り返りでは、年齢・季節を見出しや副題に置き、本文と状態値を余白で分ける。図鑑や豆知識では小さな植物や食べ物の絵を必要な箇所に添える。意味を持つ画像には代替テキストを付ける。
- 科学的な注釈は「科学的事実」「研究上の推定」「ゲーム上の仮定」「創作」を文字で区別する。研究を説明するときは[出典](data-sources.md)と対象地域などの適用範囲を併記する。色や絵だけで根拠の違いを表さない。

## 入口とプロフィールの動作確認（Issue #24時点）

Dockerの `web` コンテナで実行する。

```bash
docker compose exec web npm run test -- src/gameSession.test.ts src/App.test.ts
docker compose exec web npm run check
docker compose exec web npm run build
```

- **自動テスト** [生成とプロフィール](../src/gameSession.test.ts)では呼び出し回数、再現、再開始、失敗後の再試行、同腹数、地域名、誕生時の状態、不完全な記録を確認する。[画面](../src/App.test.ts)ではNode上でReactからHTMLを生成し、開始前と失敗時の案内、表示値、描画時に再抽選しないことを確認する。両ファイルの計12件を含め `npm run check` と本番ビルドが成功した。
- **ブラウザ操作** [ローカル画面](http://localhost:5173)で開始、誕生、次へ進む、同じプロフィールへの復帰、タイトルへ戻っての再開始を確認した。ダブルクリックでも誕生画面に止まり、Tab・Enter・Spaceで操作できた。タイトルは320×568、390×844、横向きの568×320と844×390、1280×810、プロフィールは320×568、390×844、1200×800で確認した。横スクロールとコンソールエラーは見られなかった。スマホ実機での検証は未実施。

## 次の実装と未確定事項

`playing` では現在位置だけを動かす。折りたたみ式の「森の豆知識と出典」は本文の後、移動ボタンの前に置く。[場面と文章の決め方](presentation.md)を参照。振り返りの集計はIssue #26で扱う。シード共有・再読み込み後の再開方法は未確定。

## 旧案の素材メモ

旧案の背景画と画像ロゴは現行画面から参照しない。制作時の記録を以下に残す。

<details>
<summary>旧案の背景画と冬眠穴のイラストの生成プロンプト（内蔵ツール）</summary>

**forest.webp**

```text
Create a single original 16:9 wide landscape illustration asset for the full-bleed title screen of a cozy Japanese forest life game. NO TEXT, NO LOGO, NO UI, no borders. A gorgeous handcrafted 16-bit PIXEL ART scene like a highly polished indie game, clearly visible square pixels, crisp pixel clusters, limited palette, dithered details. Design specifically as the background behind a future title overlay. Centered symmetrical composition with ONE small charming Japanese black bear standing on four legs in a sunlit forest meadow, body turned slightly to the left and head facing the viewer, friendly round dark eyes with glints, cute round ears, charcoal-chocolate fur, golden rim-light, tan muzzle, unmistakable creamy white crescent on chest. Important: the whole bear is visible in the LOWER MIDDLE, exactly on central axis, top of ears at 43% of image height, feet at 71%, total height 28% of canvas. A little warm yellow butterfly hovers just to the left of his nose. Lush bright grass, a gentle winding sunlit dirt path coming down toward the viewer, delicate white daisies and ocher and pink wildflowers scattered throughout meadow; detailed shady leafy plants, ferns, red mushrooms and stones in lower corners. Magnificent old deciduous tree trunks and leafy green overhead branches frame the two outside edges like curtains. Beautiful layered pine woods in blue-green and sage, distant soft teal mountain ridges in background behind bear. Warm dappled sunlight, a few luminous pollen motes. Top middle 52% of the width and upper 39% of height MUST be spacious airy light sky, pastel light turquoise blue with cream puffy pixel clouds off to the sides. Keep upper center empty for game title to be overlaid later, no tree in center. A few leaves floating in the breeze. A bright sunny day in early summer. Rich color harmony of deep forest teal shadows, leafy greens, luminous yellow-green, sky blue, golden light. Inviting and nostalgic, charming and serene. Landscape artwork only. No letters, no title, no writing, no interface, no watermark, no humans, no clothing, no other animals, no smooth vector shapes or blurred pixels.
```

**forest-portrait.webp**

```text
Recompose the attached original game scene for a tall vertical phone portrait screen in 9:19 aspect ratio. Keep the EXACT same 16-bit Pixel Art style, same adorable Japanese black bear with round ears, bright eyes, tan muzzle, dark charcoal fur and a white chest crescent, same pose facing the yellow butterfly, morning light, sunny colors, forest atmosphere and mountains. A tall storybook composition, edge-to-edge pixel art. The entire bear is central at 60% from the top, from top of ears at 46% down to paws at 73%, and about 58% of the image's width. Keep full body and paws. Keep the landscape's two old trees just framing the left and right edges, grass, red mushrooms, white and yellow flowers either side, bright golden dirt path in the bottom 25%. TOP THIRD across most of the width should be spacious open light cyan sky center for later UI overlay, just tips of branches and leaves in the TOP CORNERS and creamy summery clouds low and to sides, mountains beyond. Preserve the brilliant light, fresh yellow-green and teal palette of the reference. Artwork only, NO TEXT NO LETTERS NO UI, no logo or frames.
```

**den.webp**

```text
A square 1:1 full-bleed original pixel art illustration, no text, no letters and no user interface. Intimate cozy close-up from inside a warm winter den in a Japanese mountain forest. The main subject is one tiny newborn Japanese black bear cub, fast asleep, curled up snuggling against the much larger furry forepaw of its mother bear. The cub has very dark charcoal brown fur with a warm golden rim light, tiny round ears, a light tan snout, small dark nose, a hint of a milky crescent under the chin, eyes fully closed, tiny tucked paws. Just the mother's dark protective paw and a bit of dark fur at one side, her face outside the frame. The little cub is the clear focal point, centered in the middle at 55 percent image height, large and readable, nestled in a bed of dry golden oak leaves. Behind, a framing dark earthen den opens to a winter blue and lavender snow-covered pine forest in the upper third with soft pale glowing daylight, a few snowflakes and golden light motes. Dreamy tranquil contrast of warm ochre, chestnut, buttery sunlight and cool blue snow outside. Highly polished indie game 16-bit pixel art, painstakingly hand-placed square pixel clusters, limited color palette, cozy charming and simple storybook mood, crisp clean shapes, beautiful environment depth. No clothes, no other cubs, no writing or symbols, no frame, no logo, no 3D, no vector, no blurry painting.
```

</details>
