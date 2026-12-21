# Cloudflareへのデプロイ手順

## 現在の状態と担当範囲

Issue #12でWorkers Static Assets向けの設定、Wrangler、公開しないドライランを整備した。その後、ユーザーがCloudflareへの初回デプロイを完了した（Issue #13開始時の報告）。以下は設定の再確認や再構築にも使える手順。

| 項目 | 状態・担当 |
| --- | --- |
| Wrangler / wrangler.jsonc / npmコマンド | リポジトリに実装済み |
| Node.js・npmの指定、ロックファイル | リポジトリに実装済み |
| GitHub Actionsの品質チェック | 既存ワークフローを維持 |
| Cloudflareの無料プラン、GitHub Appの認可 | ユーザーが管理画面で確認・設定 |
| 初回公開 | ユーザーによる実施完了 |
| Workers Buildsの接続設定とmain更新時の自動デプロイ | 管理画面の設定値と実行ログは未確認 |
| 独自ドメイン、Workerスクリプト、DB | 今回追加しない |

コミット、push、PR作成、マージはそれぞれユーザーの明示的な指示に従う。この手順書の公開操作はユーザー自身が行うための説明。

## Cloudflareと各ツールの役割

Cloudflareはネットワーク上でWebコンテンツなどを配信するサービス。このアプリでは、Viteが作ったHTML・JavaScript・CSSをWorkers Static Assetsで配信する。Reactとゲームロジックはブラウザで動かすため、アプリ用のWorkerスクリプトやバックエンドは不要。Cloudflare Pagesは使用しない。

[Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/)は、ビルド済みファイルをWorkerに付属する静的アセットとして公開できる。今回のようなReactの静的アプリに適している。

[Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)は、GitHubの更新を検知し、Cloudflare側で依存関係を準備してビルド・デプロイするサービス。GitHub接続、ブランチ、ビルドコマンドなどは管理画面に保存される。これらはwrangler.jsoncだけでは設定できない。

[Wrangler](https://developers.cloudflare.com/workers/wrangler/install-and-update/)はCloudflare用CLI。今回は4.173.1をdevDependenciesに固定し、設定の検証とWorkers Buildsからのデプロイに使う。Node.jsの要件は>=22.19.0で、既存の24.24.0は対応範囲。グローバルインストールやCloudflare Viteプラグインは不要。

### CIとCDの分担

| 処理 | 担当 | 内容 |
| --- | --- | --- |
| CI：変更の品質確認 | GitHub Actions | Lint・整形・型検査・単体テスト・ビルド |
| CD：ビルド済みアプリの公開 | Workers Builds | mainからインストール・ビルド・デプロイ |

連携後の流れは「PRで品質確認 → mainへマージ → Cloudflareがmainのコミットを取得 → npm ci → npm run build → npm run deploy → workers.devで公開」となる。

両サービスは独立して動作する。mainへのpush時にWorkers BuildsがGitHub Actionsの成功を自動的に待つ構成にはしていない。mainへ取り込む前にCIの成功を確認する。必須チェックによるマージ制限が必要なら、[既存のブランチ保護の説明](development.md)に従ってユーザーが設定する。今回、保護設定やGitHub Actionsの実行内容は変更しない。

## wrangler.jsoncの設定

| キー | 値 | 意味 |
| --- | --- | --- |
| $schema | node_modules/wrangler/config-schema.json | インストール済みWranglerの設定スキーマを参照 |
| name | bearlife-64000 | Cloudflare上のWorker名。管理画面と一致させる |
| compatibility_date | 2026-12-12 | 設定開始日の互換動作を選ぶ。公開日・Node.jsの版ではない |
| workers_dev | true | workers.devのサブドメインで配信する |
| assets.directory | ./dist | アップロードするViteのビルド成果物 |
| assets.not_found_handling | single-page-application | ファイルに一致しないSPAのアクセスでindex.htmlを返す設定 |

互換性の日付は[公式の互換日付方針](https://developers.cloudflare.com/workers/configuration/compatibility-dates/)に従い、作業日の2026-12-12を指定した。今後更新するときは動作確認を行う。Workerスクリプトを示すmainや、不要なbinding・routes・account_idなどは追加しない。

[SPA設定](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/)は、将来クライアント側のURLを直接開いた際にもアプリの入口を返すためのもの。この設定自体でReactのルーティングや新しい画面は実装しない。公開する場所はdistだけで、リポジトリ全体やnode_modulesではない。

設定の正本はリポジトリのwrangler.jsonc。管理画面で同じ項目だけを変更すると、次のデプロイで食い違う可能性があるため、公開設定の変更は関連するファイルにも反映する。

## Node.js・npmと依存関係の再現

| 環境 | Node.js | npm |
| --- | --- | --- |
| Docker | Dockerfileの24.24.0 | 付属の11.21.3 |
| GitHub Actions | .node-versionの24.24.0 | このNode.js配布版に付属する11.21.3 |
| Workers Builds（設定後） | .node-versionの24.24.0 | packageManagerのnpm@11.21.3 |

2026-12-12確認時の[Workers Buildsの標準イメージ](https://developers.cloudflare.com/workers/ci-cd/builds/build-image/)はNode.js 24.22.1 / npm 10.9.2。標準値に依存せず、.node-versionとpackage.jsonのpackageManagerで指定する。npmの指定はpackageManagerが対応しており、engines.npmだけでは選択されない。

CloudflareではSKIP_DEPENDENCY_INSTALL=1で標準の依存インストールを省き、ビルドコマンド内で明示的にnpm ciを実行する。二重インストールを避け、package-lock.jsonとpackage.jsonが不一致なら失敗させる。ロックファイルをGitに含め、Cloudflare上で更新しない。WranglerなどはdevDependenciesにあるため、インストール時にNODE_ENV=productionやdev依存を省く設定を追加しない。

ビルドログにNode.jsとnpmの実際の版を出し、上表と照合する。初回公開時のログで選択された版は未確認。

## 公開しないローカル確認

WSL2のプロジェクトルートで、Docker起動後のnpm ci完了とViteのreadyを待って実行する。

```bash
docker compose exec web npm run check
docker compose exec web npm run build
docker compose exec -e WRANGLER_SEND_METRICS=false web npm run deploy:dry-run
```

- check：既存の品質確認と単体テスト。
- build：型検査後にdist/index.htmlとJavaScript・CSSなどを生成。
- deploy:dry-run：wrangler deploy --dry-runを実行。先に生成したdistを読み込み、公開せずに準備処理を確認。
- deploy：wrangler deployを実行する公開コマンド。今回の確認では実行しない。

ドライランは認証情報を必要としないが、Cloudflare側のアカウント権限、アップロード、ドメイン到達性、無料枠の使用状況までは確認できない。[ドライランの公式仕様](https://developers.cloudflare.com/workers/wrangler/commands/workers/#deploy)

.wrangler/と.dev.vars*はGit・Docker送信・Prettierの対象外、.wrangler/はESLintの対象外。これらはローカル状態や秘密値のためのファイルで、公開設定としてコミットしない。秘密値やAPIトークンはwrangler.jsoncに書かない。

インストールスクリプトの承認と非推奨警告の調査内容は[開発方針](development.md)を参照する。VS CodeからDocker内のnode_modulesを参照できない場合、エディターのスキーマ補完にも制約がある。検証の基準はDocker内のコマンドとする。

## 管理画面で入力する設定値

以下はユーザーがCloudflareで設定する値。設定ファイルには保存されないビルド項目もある。[公式のビルド設定](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)

| 項目 | 設定値 |
| --- | --- |
| サービス | Workers（Pagesは選ばない） |
| アカウントのプラン | Workers Freeであることを確認。有料化しない |
| Worker / Project name | bearlife-64000 |
| Git provider | GitHub |
| Repository | shige7ga/bearlife_64000 |
| Production branch | main |
| Root directory | /（リポジトリ直下） |
| Build command | node --version && npm --version && npm ci && npm run build |
| Deploy command | npm run deploy |
| Build variable | SKIP_DEPENDENCY_INSTALL = 1 |
| Build variable | PUBLIC_SITE_URL = 管理画面に表示された本番サイトのHTTPSルートURL（公開前に設定） |
| NODE_VERSION | 追加しない。.node-versionを参照させ、既存の上書き指定があれば整合性を確認 |
| Enable Preview Builds | 無効。今回はmainへの本番公開のみ |
| Preview command | 無効時は実行されないため変更不要 |
| Build API token | Workers Buildsが自動生成するものを使用。ソースやGitHub Secretsへ貼り付けない |
| workers.dev | 有効。初回利用時はアカウント用サブドメインを設定 |
| Version URLs | 無効。wrangler.jsonc の `preview_urls: false` で設定 |

Cloudflareの画面ではSettings > BuildまたはBuildsなど、表示名が異なる場合がある。SPAの公開ディレクトリはwrangler.jsoncに記載するため、Pages用のBuild output directory設定を探して入力する必要はない。

## 初回デプロイ：ユーザーの操作

1. この変更がGitHubのmainに取り込まれ、mainにwrangler.jsoncと更新後のロックファイルが存在することを確認する。PRのCIも確認する。
2. Cloudflareにログインし、利用するアカウントがWorkers Freeであることを確認する。
3. Workers & Pages → Create application → GitHubから既存リポジトリを取り込む。Pagesの作成フローは選ばない。
4. 案内に従いCloudflare Workers & Pages GitHub Appを認可する。Repository accessはOnly select repositoriesでbearlife_64000を選ぶ。アプリのインストールと自分のGitHubユーザーによる認可は別の操作になる。[GitHub連携の公式説明](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/)
5. shige7ga/bearlife_64000を選び、上表の名前、main、ルート、コマンドを入力する。Worker名はwrangler.jsoncと同じbearlife-64000にする。
6. ビルド変数SKIP_DEPENDENCY_INSTALL=1を設定する。詳細項目が初期画面にない場合は、まず設定を保存できる画面へ進み、Settings > Buildで編集してから対象コミットを再実行する。自動生成された設定PRや追加プラグインは今回不要なので、main上のwrangler.jsoncが検出されていることを確認する。
7. 設定値を確認してSave and Deployを選ぶ。この操作から実際の公開が始まる。初期作成の画面で指定できなかった項目がある場合は、作成直後に上表へそろえ、Preview Buildsも無効化してから再実行する。
8. ビルドログでNode.js 24.24.0、npm 11.21.3、npm ci、型検査・Viteビルド、Wranglerデプロイの成功を確認する。
9. workers.devサブドメインを初めて利用する場合は、画面の案内に従い利用可能なアカウント用サブドメインを選ぶ。
10. 管理画面に表示された公開URLを開き、タイトル画面、開始操作後の誕生プロフィール、画像・CSS、PC・スマートフォン幅での表示、再読み込みを確認する。開発者ツールでJavaScriptエラーやアセットの404がないことも確認する。

URLは通常bearlife-64000.<アカウント用サブドメイン>.workers.devという形になる。実際のホスト名は管理画面に表示された値を使い、未取得のURLを公開済みとして記録しない。[新規WorkerのGit接続手順](https://developers.cloudflare.com/workers/ci-cd/builds/#connect-a-new-worker)

## mainからの自動デプロイの確認

1. 通常の作業ブランチで変更し、PRのGitHub Actions成功を確認する。
2. ユーザーの判断でmainへマージする。
3. Cloudflareの新しいビルドがmainの同じコミットSHAを使って開始されることを確認する。
4. デプロイ成功後、Active Deploymentと公開画面に変更が反映されたことを確認する。
5. 作業ブランチへのpushだけでは本番が更新されないこと、Preview Buildsが無効であることを確認する。

本番ブランチとPreview BuildsはSettings > Build > Branch controlで確認する。[ブランチ設定の公式説明](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/)

## SNS共有と検索設定

- `index.html` に正式タイトル、説明、Open Graph、Xの大型画像カード指定と、JavaScript無効時の案内を置く。Viteは `PUBLIC_SITE_URL` が設定されたビルドで、canonical、`og:url`、`og:image`、`twitter:image` を初期HTMLへ出力する。本番のHTTPSルートURLが未設定の場合、これらのURLは出力しない。Xはタイトルと説明にOpen Graphの値を使用できる。[Open Graphの仕様](https://ogp.me/)
- `public/` の共有画像 `ogp.png`（1200×630）、`favicon.svg`、`apple-touch-icon.png`（180×180）、`robots.txt` はビルド時に `dist/` の直下にコピーされる。共有画像には既存の森のドット絵を使用している。各画面は同じURLで切り替わるため、公開対象ページはルート1件とし、sitemap.xmlは追加していない。
- 本番の検索クロールは `robots.txt` で許可する。Preview BuildsとVersion URLsは無効にする。将来Workers Buildsで別ブランチをプレビューする場合、`WORKERS_CI_BRANCH` が `main` 以外のビルドの初期HTMLに `noindex` が入る。共有用URLには引き続き本番URLを使う。Cloudflareのブランチプレビューを使う場合は `workers.dev` のレスポンスにも `X-Robots-Tag: noindex` が付く。独自ドメインでのプレビューにはCloudflare Accessを使う。[バージョンURLの設定](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/)・[プレビューの検索設定](https://developers.cloudflare.com/workers/previews/)

### 正式公開前後の確認

1. Workers & Pagesで `bearlife-64000` の **Settings > Domains & Routes** を開き、本番のURLでゲームが表示されることを確かめる。**Settings > Build > Build variables and secrets** の `PUBLIC_SITE_URL` に、そのHTTPSルートURLを設定する。プレビューURLやローカルURLは入力しない。変数の変更は次回のビルドから反映される。[Cloudflareのビルド変数](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/#build-variables-and-secrets)
2. 公開前のローカル確認では、確認済みのURLをシェル変数 `PUBLIC_SITE_URL` にセットして `docker compose exec -e PUBLIC_SITE_URL web npm run build` を実行する。`dist/index.html` の canonical・`og:url` が本番ルートを、画像のメタタグが本番の `/ogp.png` を指すことを確かめる。
3. Issue #35で公開したら、本番URLと `/ogp.png`、`/favicon.svg`、`/apple-touch-icon.png`、`/robots.txt` がそれぞれHTTP 200を返し、画像やテキストが直接取得できることを確認する。本番のページソースやレスポンスヘッダーに `noindex` がなく、プレビューは無効か、使う場合は `noindex` または認証で保護されていることを確認する。必要に応じてGoogle Search ConsoleのURL検査で公開ページを調べる。[Googleのインデックス制御](https://developers.google.com/search/docs/crawling-indexing/block-indexing)
4. 本番URLを [Metaのシェアデバッガー](https://developers.facebook.com/tools/debug/) に入力し、タイトル・説明・画像が出ることを確認する。Xでも共有したときに大きなカードで表示されるかを確認する。旧画像が出る場合はMetaの再取得を使い、各SNSのキャッシュが更新されてから再確認する。
5. Cloudflare管理画面でWeb Analytics、Workersのログ設定や配信時のCookieに関係する機能の有無を確認する。ブラウザの開発者ツールで公開ページの通信先と `Set-Cookie` も確認し、設定に応じてタイトル画面の案内を更新する。現行のゲームコードに解析・Cookie・人生記録の永続保存はない。管理画面の設定、ホスティングログの内容・保存期間、素材の二次利用条件は公開前に開発者が確認する。[Cloudflareのプライバシーポリシー](https://www.cloudflare.com/ja-jp/privacypolicy/)

Issue #34では既存の初回公開をユーザー報告で確認している。本番URLと公開環境の管理設定は未確認のため、新しい素材の本番での取得、検索インデックスとSNSの表示は正式公開後に確認する。

ローカルでは、URLの未設定・設定済みのmain・非mainの3通りのビルドで初期HTMLを比較し、非mainだけに `noindex` が入ることを確認した。HTTPのURLはビルドエラーになることも確認した。Windows版Chromeの320×568、390×844、1440×900で、利用案内の開閉と誕生から人生画面への進行を確認した。JavaScript無効時の案内と、静的ファイル4件のHTTP 200も確認済み。Dockerで品質チェック（566件のテスト）、本番ビルド、Wranglerのドライランに成功した。スマートフォン実機とiOSホーム画面へのアイコン追加は未確認。

## 結果とログの確認

- Cloudflare：Workers & Pages → bearlife-64000 → Deployments。View build historyからビルド履歴とログを開く。
- 公開対象：Active Deploymentのバージョン、対象コミット、workers.devのURLを確認する。
- GitHub：コミットのChecksにあるCloudflareの結果からDetailsを開ける。GitHub ActionsのCIとは別のチェックになる。
- ブラウザ：Reactの実行時エラーは開発者ツールのConsole、CSS・JavaScriptの取得失敗はNetworkを確認する。

Workerスクリプトがない構成なので、アプリのconsole.logはブラウザ側のログ。ビルドログやWorkerの実行ログとは区別する。

## デプロイ失敗時の対応

| 失敗箇所・症状 | 確認と対応 |
| --- | --- |
| GitHubのリポジトリが見えない | GitHub Appの対象リポジトリと自分の認可、アカウント・組織の権限を確認 |
| Worker名の不一致 | 管理画面とwrangler.jsoncをbearlife-64000へそろえる |
| Node.js・npmの版が異なる | Root directory、.node-version、packageManager、既存の上書き変数を確認 |
| npm ciが失敗 | ロックとpackage.jsonの一致、npmの版、通信、allowScriptsの警告を確認。必要な依存変更はDocker内で行う |
| tsc / vite / wranglerが見つからない | devDependenciesを省く設定がないか確認 |
| 型検査やビルドが失敗 | 最初のエラーを確認し、Docker内のcheck・buildで再現して修正 |
| distがない | Build commandが成功したか、ルートとassets.directoryが正しいか確認 |
| デプロイ時の認証エラー | Workers BuildsのBuild API tokenとアカウント権限を管理画面で確認。トークンをコードへ書かない |
| 公開URLが応答しない | Deploymentsの成功、workers.dev有効化、実際のURLを確認 |
| 古い画面やアセットの404 | 対象コミット、Active Deployment、ブラウザのNetworkを確認し、再読み込み後も再現するか調べる |
| タイムアウト・無料枠上限 | ビルドログと使用量を確認。不要なビルドを減らす。有料化は自動的に選ばない |

修正は通常のPRとCI確認を経てmainへ取り込む。同じコミットを再実行する場合も、再実行時点のビルド設定を確認する。チェックを無効化したり、失敗を成功扱いにするコマンドは追加しない。

## ロールバック

公開に問題がある場合は、CloudflareのWorkers & Pages → 対象Worker → Deploymentsで、正常だった過去のバージョンのメニューからRollbackを選び、対象を確認して実行する。選んだバージョンへ100%のトラフィックを向ける新しいデプロイになる。[公式ロールバック手順](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/)

ロールバックはGitHubのmainを元に戻す操作ではない。公開を戻した後、原因の修正または取り消しをPRで行い、CI確認後にmainへ反映する。新しい自動デプロイで問題のあるコードを再公開しないよう、進行中のビルドと対象コミットも確認する。ブラウザで既に開いている画面は新旧アセットが混在する場合があるため、公開URLを再読み込みして確認する。過去バージョンの保持期間にも注意する。

## 無料プランの制限と注意

以下は2026-12-12に公式資料で確認した値。料金・上限は変更されるため、公開・運用時にも確認する。

| 対象 | Workers Freeの目安・上限 |
| --- | --- |
| 静的アセットへのリクエスト | 無料・回数無制限。アセット保存の追加料金なし |
| 1バージョンのアセット数 | 20,000ファイル |
| アセット1ファイル | 25 MiB |
| Workers Buildsの実行時間 | 月3,000分 |
| 同時ビルド / 1ビルドの上限 | 同時1件 / 20分 |
| バージョン保持 / ビルド・ログ保持 | 30日 / 90日 |

静的配信の料金は[Static Assetsの料金](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/)、ファイル数・サイズ・バージョン保持は[Workersの上限](https://developers.cloudflare.com/workers/platform/limits/)、ビルド時間とログ保持は[Buildsの上限](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/)を参照する。

静的配信とビルド時間の無料枠は別。今回はWorkerスクリプトを追加しないため、静的リクエストの回数をWorkerスクリプト用の1日10万リクエスト枠と混同しない。将来スクリプトや他サービスを追加する場合は、その制限・料金を改めて確認する。アカウントのプランや使用量は管理画面で確認し、有料プランへ変更しない。

## 将来の独自ドメイン

今回は取得も設定もしない。将来ドメインと有効なCloudflareゾーンを用意した後、WorkerのSettings → Domains & Routes → Add → Custom Domainから設定できる。Wranglerで管理する場合はroutesのcustom_domain設定も関連PRへ記録し、管理画面と設定ファイルを一致させる。DNS・証明書はCloudflareが管理するが、既存レコードとの競合を確認する。[Custom Domainsの公式手順](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)

## 未確認事項

GitHub Appの認可内容、Cloudflare上のNode.js・npmの選択、Build API token、公開URL、main更新からの自動デプロイ、ロールバック、無料枠の使用量は未確認。必要に応じてユーザーが管理画面とログで確認する。
