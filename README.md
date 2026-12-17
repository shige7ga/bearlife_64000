# クマ人生シミュレーションゲーム

ニホンツキノワグマとして生まれてから一生を終えるまでを体験する、ログイン不要の人生観察型Webゲームです。科学的知見、ランダム性、創作ストーリーを組み合わせ、楽しみながらクマの生活や生態を学べることを目指します。

React・TypeScript・Viteの公式テンプレートをベースに、Docker Composeで動かす開発環境を用意しました。ゲーム用の型、シード付き乱数と共通の抽選処理を実装しました。試作用の設定を指定すると、出生プロフィール・初期状態・森を生成できます。初期状態から1季節ずつ進め、年齢・季節・成長段階を判定できます。6件の試作データから今季の任意イベントを抽選できます。季節・食料事情・生活環境と、決まったイベント結果に応じて栄養・健康を更新できます。夏の出会いから秋の着床、冬の出産、育児と子別れまでの経過を記録できます。人生全体の進行やゲーム画面は今後実装します。以下のMVP概要は開発予定を示します。

## 目的

- クマの生態や生活を楽しみながら学べるゲームを作る。
- 科学的知見とランダム性、創作ストーリーを組み合わせる。
- React・TypeScriptによる開発を学ぶ。
- Codexを活用した開発手法を学ぶ。

## MVPの概要

- 性別や家族構成などをランダムに決める。
- 内部時間を春夏秋冬の4季節で管理する。
- 年齢、性別、季節、環境、過去の経験に応じてイベントを抽選する。
- 栄養状態と健康状態を管理する。
- 野生生活、捕獲、学習放獣、動物園での生活、人気者になる人生を表現する。
- 死亡後に人生の振り返りを表示する。
- ドット絵を使用し、シード値で同じ人生を再現できる設計にする。
- イベントは30種類程度、1プレイは1〜5分程度を目標とする。
- 各イベントに状況描写2種類、セリフ3種類を用意する。

科学的事実、研究上の推定、ゲーム上の仮定、創作を明確に区別します。未確認の出典や数値を作らず、詳細が決まっていない確率や数値は未確定事項として管理します。

## 技術スタック（未導入の技術を含む）

| 用途 | 技術 |
| --- | --- |
| UI | React、TypeScript |
| 開発・ビルド | Vite、Node.js、npm |
| スタイリング | Tailwind CSS 4.3.5、@tailwindcss/vite 4.3.5 |
| 開発環境の統一 | Docker / Docker Compose |
| 静的解析・整形 | ESLint 10、Prettier 3.10.2、eslint-config-prettier 10.2.0 |
| テスト | Vitest 5.1.2（Node環境の単体テスト） |
| CI | GitHub Actions |
| 配信 | Cloudflare Workers Static Assets、Workers Builds、Wrangler 4.173.1 |

開発環境はWindows、WSL2、Ubuntu、VS Codeを想定しています。MVPではバックエンド、データベース、認証、生成AI APIを使用しません。Node.jsは24.24.0（24 LTS）を使用します。Tailwind CSS v4は導入済みです。ESLint・Prettierは導入済みです。Vitestも導入済みです。GitHub ActionsのCIワークフローも追加しました（GitHub上の実行は未確認）。Cloudflare向けの設定とドライランを整備しました。ユーザーによるCloudflareへの初回デプロイが完了しました。

## ドキュメント

| ファイル | 内容 |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Codexが遵守する開発ルール |
| [docs/requirements.md](docs/requirements.md) | 確定仕様、目標、未確定事項、MVPの対象範囲 |
| [docs/simulation-rules.md](docs/simulation-rules.md) | Issue #14の詳細案。季節ごとの処理、生活経路、イベント30件、検証方針 |
| [docs/simulation-parameters.md](docs/simulation-parameters.md) | ゲーム用の暫定値、理由、調整幅、研究値の読み方と承認事項 |
| [docs/event-data-design.md](docs/event-data-design.md) | Issue #15のデータ設計案。イベント・文章・地域・出典・人生の記録、サンプルと追加手順 |
| [docs/type-definitions.md](docs/type-definitions.md) | Issue #16で追加した型の役割、参照関係、書き方と検証範囲 |
| [docs/random.md](docs/random.md) | Issue #17のシード形式、人生用・演出用の乱数、抽選関数の使い方と再現テスト |
| [docs/initial-profile.md](docs/initial-profile.md) | Issue #18の初期プロフィール生成、試作用設定、固定シードの例とテスト |
| [docs/time.md](docs/time.md) | Issue #19の季節の進め方、年齢・成長段階・環境年度の判定とテスト |
| [docs/event-lottery.md](docs/event-lottery.md) | Issue #20の条件付きイベント抽選、候補と除外理由の確認、試作イベントの追加方法 |
| [docs/bear-condition.md](docs/bear-condition.md) | Issue #21の栄養・健康の更新順、季節・生活環境ごとの計算、イベントの効果と検証例 |
| [docs/reproduction.md](docs/reproduction.md) | Issue #22の出会い・交尾・着床・出産・育児・子別れの処理順、記録と使用例 |
| [docs/ecology-research.md](docs/ecology-research.md) | 誕生から死亡までの知見、イベント候補30件、詳細設計で決める事項 |
| [docs/data-sources.md](docs/data-sources.md) | 出典ID別の論文・公的資料・報道、適用範囲と更新手順 |
| [docs/regional-research.md](docs/regional-research.md) | 6地方の研究・保護管理、四国の個体群、地域の出来事 |
| [docs/development.md](docs/development.md) | 開発方針、Git運用、段階的な開発手順、Issue候補 |
| [docs/deployment.md](docs/deployment.md) | Cloudflareの設定、GitHub接続、初回公開、自動デプロイと復旧手順 |

## 開発開始（WSL2のUbuntu）

Docker Desktopを起動し、WSL 2エンジンとUbuntuのWSL Integrationを有効にしてください。ソースはWSLのLinuxファイルシステムに配置し、以下をUbuntuのターミナルで実行します。ホストへのNode.js・npmの導入は不要です。

```bash
cd ~/runteq/bearlife_64000
docker compose config
docker compose build
docker compose up -d
docker compose logs -f web
```

ログにViteの起動完了が出たら、Windowsのブラウザで [http://localhost:5173](http://localhost:5173) を開きます。表示されるのはTailwind CSSによるクマ人生の表示サンプルです。ログ表示はCtrl+Cで終了できます（コンテナは動き続けます）。

```bash
docker compose exec web npm run typecheck
docker compose exec web npm run lint
docker compose exec web npm run build
docker compose stop
docker compose start
docker compose down
```

初回起動・再起動時はnpm ciの完了を待ってからexecを実行してください。ビルド成果物はホスト側のdist/に生成されます。停止・再起動、依存関係の変更、HMR確認、権限とエラー対処、設定の理由は[開発手順](docs/development.md)を参照してください。

Git管理はすでに開始されています。コミット、push、PR作成、マージはユーザーの明示的な指示がある場合にのみ行います。

## Tailwind CSSの利用

src/index.cssのimportと、vite.config.tsの公式Viteプラグインで連携しています。App.tsxなどのclassNameにbg-stone-50、p-6、md:grid-cols-3のようなクラスを組み合わせて指定します。追加のUIライブラリやv3形式の設定ファイルは使用していません。

[基本的な利用方法と確認手順](docs/development.md)、[公式導入手順](https://tailwindcss.com/docs/installation/using-vite)を参照してください。


## コード品質と整形

ESLintは未使用変数やReact Hooksなどの品質検査、Prettierは空白や改行などの整形を担当します。React / TypeScriptの既存ルールを維持し、競合する書式ルールだけをeslint-config-prettierで無効化しています。

```bash
docker compose exec web npm run lint
docker compose exec web npm run lint:fix
docker compose exec web npm run format
docker compose exec web npm run format:check
docker compose exec web npm run typecheck
docker compose exec web npm run check
docker compose exec web npm run build
```

formatとlint:fixはファイルを変更します。通常はformat後に差分を確認し、checkとbuildを実行します。checkはLint・整形確認・型検査・単体テストの一括実行です。

`typecheck` は[ゲーム用の型検査例](src/examples/game-types.typecheck.ts)も検査します。正しい定義が受理され、重みのない任意経路などの誤りが拒否されることを確認できます。

整形規約はスペース2つ、セミコロンなし、シングルクォート、末尾カンマあり、行幅の目安100文字、LFです。.prettierrc.jsonを基準とし、生成物・ロックファイル・Markdownなどは一括整形から除外します。

VS CodeにはPrettier / ESLint拡張の推奨と保存時整形設定を用意しました。WSLからはDockerの名前付きボリューム内の依存関係を直接参照できないため、エディター内のESLint診断には制約があります。正式な確認はDocker内のcheckで行ってください。詳しくは[品質管理・VS Codeの手順](docs/development.md)を参照してください。


## 単体テスト

VitestでUIと独立したTypeScriptの関数を検証します。テストは対象ファイルの隣に対象ファイル名.test.tsで配置します。環境確認用のadd.ts / add.test.tsをsrc/examples/に用意しています。

```bash
docker compose exec web npm run test
docker compose exec web npm run test:watch
docker compose exec web npm run check
```

testは1回実行、test:watchは変更時に再実行します（qで終了）。checkはlint → format:check → typecheck → testを順に実行し、テスト失敗時も非0で終了します。buildは別途実行してください。

テストコードもESLint・Prettier・TypeScriptの対象です。ゲームロジックや未確定の生態・確率は今回実装していません。[テストの書き方と今後の方針](docs/development.md)、[Vitest公式ガイド](https://vitest.dev/guide/)を参照してください。

## GitHub ActionsによるCI

CI（継続的インテグレーション）は、変更のたびに品質チェックやテストを自動実行し、不具合を早く見つける仕組みです。[CIワークフロー](.github/workflows/ci.yml)は、main宛てPRの作成・更新、mainへのpush、Actions画面からの手動実行で動きます。

GitHubが用意するUbuntu上で、.node-versionのNode.jsとnpm ciを使い、ESLint、Prettier、Vitest、TypeScript、本番ビルドを検証します。Lint・整形確認・テストは個別ステップ、型検査はbuild内でtypecheckを呼んで一度だけ実行します。ローカル用のcheckコマンドは維持しています。

結果は[リポジトリのActions](https://github.com/shige7ga/bearlife_64000/actions)またはPRのChecksから確認できます。GitHub上での初回実行は未確認です。手動実行には、ワークフローがデフォルトブランチmainに存在する必要があります。

詳しい設定の意味、失敗時の対応、初回確認と任意のブランチ保護設定は[開発方針](docs/development.md)を参照してください。ローカルでは引き続きDocker内のcheckとbuildを実行し、CIではNode.js上で直接同じツールを使います。デプロイは行いません。

## Cloudflareへの公開（Issue #12）

Workers Static Assetsでdist/を配信し、Workers Buildsでmainの更新をビルド・公開する構成です。Wranglerを開発用依存関係に追加し、wrangler.jsoncにWorker名、静的ファイルの場所、SPA向けの配信設定を記載しました。アプリ用のWorkerスクリプトは追加していません。

公開しない設定確認は、Viteのreadyを確認してから実行します。

```bash
docker compose exec web npm run check
docker compose exec web npm run build
docker compose exec -e WRANGLER_SEND_METRICS=false web npm run deploy:dry-run
```

deploy:dry-runは既存のdist/を検証するため、先にbuildが必要です。npm run deployは実際に公開するコマンドで、上記の確認には使いません。

DockerではNode.js 24.24.0 / npm 11.21.3を使用します。Cloudflareには.node-versionとpackageManager: npm@11.21.3を読み込ませ、標準環境のnpmとの差を避けます。詳細と管理画面に入力する値は[公開手順](docs/deployment.md)を参照してください。

初回公開はユーザーから完了の報告を受けています。公開URL、mainの更新後の自動デプロイ、ロールバックの実行結果は未確認です。
