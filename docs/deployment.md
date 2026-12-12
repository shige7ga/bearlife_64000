# Cloudflareへのデプロイ手順

## 現在の状態と担当範囲

Issue #12では、Workers Static Assets向けの設定、Wrangler、公開しないドライランを整備した。Cloudflareへのログイン、GitHub接続、アカウント作成・設定、実際の公開は行っていない。公開URLも未取得。

| 項目 | 状態・担当 |
| --- | --- |
| Wrangler / wrangler.jsonc / npmコマンド | リポジトリに実装済み |
| Node.js・npmの指定、ロックファイル | リポジトリに実装済み |
| GitHub Actionsの品質チェック | 既存ワークフローを維持 |
| Cloudflareの無料プラン、GitHub Appの認可 | ユーザーが管理画面で確認・設定 |
| Workers Buildsの接続、初回公開、自動デプロイ | ユーザーが以下の手順で実施 |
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

ビルドログにNode.jsとnpmの実際の版を出し、初回公開時に上表と照合する。Cloudflare側の自動バージョン選択はまだ実行していないため、設定対応の公式確認と実環境での成功は区別する。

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
| NODE_VERSION | 追加しない。.node-versionを参照させ、既存の上書き指定があれば整合性を確認 |
| Enable Preview Builds | 無効。今回はmainへの本番公開のみ |
| Preview command | 無効時は実行されないため変更不要 |
| Build API token | Workers Buildsが自動生成するものを使用。ソースやGitHub Secretsへ貼り付けない |
| workers.dev | 有効。初回利用時はアカウント用サブドメインを設定 |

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
10. 管理画面に表示された公開URLを開き、現在のサンプル画面、CSS・ボタン、PC・スマートフォン幅での表示、再読み込みを確認する。開発者ツールでJavaScriptエラーやアセットの404がないことも確認する。

URLは通常bearlife-64000.<アカウント用サブドメイン>.workers.devという形になる。実際のホスト名は管理画面に表示された値を使い、未取得のURLを公開済みとして記録しない。[新規WorkerのGit接続手順](https://developers.cloudflare.com/workers/ci-cd/builds/#connect-a-new-worker)

## mainからの自動デプロイの確認

1. 通常の作業ブランチで変更し、PRのGitHub Actions成功を確認する。
2. ユーザーの判断でmainへマージする。
3. Cloudflareの新しいビルドがmainの同じコミットSHAを使って開始されることを確認する。
4. デプロイ成功後、Active Deploymentと公開画面に変更が反映されたことを確認する。
5. 作業ブランチへのpushだけでは本番が更新されないこと、Preview Buildsが無効であることを確認する。

本番ブランチとPreview BuildsはSettings > Build > Branch controlで確認する。[ブランチ設定の公式説明](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/)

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

実際のGitHub App認可、Cloudflare上のNode.js・npmの選択、Build API token、初回アップロード、公開URL、main更新からの自動デプロイ、ロールバック、無料枠の使用量は未確認。上記の管理画面操作と実公開の確認はユーザーが実施する。
