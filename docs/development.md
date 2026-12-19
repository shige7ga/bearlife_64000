# 開発方針と今後の手順

## 現在地

初回は4文書を整備した。その後Git管理が開始され、今回の環境構築は既存の chore/setup-development-environment ブランチで行った。作業開始時の変更はなかった。

公式create-vite 8.2.0のreact-tsテンプレート（ESLintを含む版）をベースにReact・TypeScript・ViteとDocker Composeを導入した。その後、ESLintのサポート終了警告を解消するため、ESLint 10と対応プラグインへ更新した。既存文書は維持し、現在地と操作手順を更新した。Issue #2でTailwind CSS v4と表示サンプルを導入した。ESLint・Prettierによる品質管理と保存時整形設定を整備した。VitestでNode環境の単体テストも導入した。Issue #11でGitHub ActionsのCIワークフローを追加した。Issue #11作業時点のGitHub上の初回実行は未確認。Issue #12ではWranglerとCloudflare向け公開設定を整備した。その後、ユーザーがCloudflareへの初回デプロイを完了した。Issue #13でニホンツキノワグマの生態・研究資料とイベント候補を整理した。Issue #14で人生シミュレーションの詳細案、Issue #15でイベント・物語・地域差・出典のデータ設計案を作成した。Issue #16でゲーム用の型定義と型検査例を追加した。Issue #17でシード付き乱数と共通の抽選処理を実装した。Issue #18で試作用の設定を引数に取る[初期プロフィール生成](initial-profile.md)を実装した。Issue #19で[年齢・季節の経過処理](time.md)を実装した。Issue #20で[条件付きイベント抽選](event-lottery.md)を試作した。Issue #21で[季節とイベントによる栄養・健康の更新](bear-condition.md)を実装した。Issue #22で[繁殖・出産・子育てと経過の記録](reproduction.md)を実装した。Issue #23で[一生の生成と記録](life-simulation.md)と[生存・死亡判定](survival.md)を統合した。Issue #24で[タイトル・誕生プロフィール](ui-design.md)を一生の記録に接続した。

## 設計の基本方針

責務を次のように分ける。具体的なディレクトリ名、型、API、データ形式は関連Issueで決める。

| 責務 | 役割 |
| --- | --- |
| UI | 状態と物語を表示し、操作を受け付ける |
| シミュレーションロジック | 時間進行、状態更新、抽選、生活経路、終了判定を扱う |
| イベントデータ | 適用条件、状態への影響、物語や根拠への参照を扱う |
| 物語 | 状況描写とセリフなどの表現を扱う |
| 科学的根拠 | 出典、確認状況、事実・推定・仮定・創作の区分を扱う |

分離は、役割が読み取れ、ロジックをUIから独立してテストできることを目的とする。小規模なMVPに不要な共通基盤や複雑な継承構造は作らない。バックエンド、データベース、認証、生成AI APIは導入しない。

## 仕様の決定と科学的根拠

- 確定仕様、規模・体験の目標、未確定事項を[要件定義](requirements.md)に分けて管理する。
- Issueで、決めたい事項、判断に必要な調査、採用案と理由を整理する。決定した内容を関連文書へ反映する。
- 科学的な数値は出典と条件を確認する。未確認のデータや引用を作らない。
- ゲーム上の仮定を採用する場合は、その区分と理由を記録する。未確定値を実装の都合で黙って確定させない。
- 科学的事実、研究上の推定、ゲーム上の仮定、創作の4区分を、データとプレイヤー向け表示の両方で識別できるように設計する。
- 研究・ニュースを追加するときは、[出典台帳](data-sources.md#台帳の更新手順)に出典IDと確認範囲を記録し、[生態とイベント候補](ecology-research.md)、[地域資料](regional-research.md)の該当箇所を更新する。セリフなどの創作は根拠のある記述と区別する。

## シードとテストの方針

同じシード値で同じ人生を再現することを要件とする。初期条件、イベント抽選、描写・セリフなど、結果の再現に関係するランダム処理を洗い出し、一貫して制御できるようにする。

乱数を使う処理は [Random 型の関数](random.md)を引数で受け取る。開始時にシードと乱数方式の版を記録し、人生用と演出用の生成器を一組作る。固定された初期条件は抽選を省く。呼び出し順は[再現性の案](simulation-rules.md#再現性)に従う。乱数の消費回数や順序を変えるときは再現テストと該当する版を見直す。シード入力画面と保存方法は未確定。

ゲームロジックはVitestで検証する。`docker compose exec web npm run test -- src/simulation/lifeSimulation.test.ts src/simulation/season.test.ts` で[季節と一生の統合テスト](life-simulation.md#テストと試験結果)を実行できる。イベントや設定を変更したら次の観点も確認する。

- 同じシードと同じ前提で、同じ初期条件・イベント・最終結果が得られること。
- 年齢・性別・季節・環境・経験による抽選条件が守られること。
- 決定したルールどおりに季節、状態、生活経路、終了判定が更新されること。
- 条件に合うイベントがない場合や、決定した状態範囲の境界で破綻しないこと。

未確定の確率や寿命を、テストを書くために固定しない。別のシードなら必ず別の人生になる、とは要求しない。UIを含む通しプレイでは、振り返りまでの流れ、根拠区分の表示、目標プレイ時間を確認する。

## Git運用

GitHub Flowを採用する。mainは常に正常に動作する状態を維持し、原則として1Issue・1ブランチ・1PRで進める。

| 接頭辞 | 用途 |
| --- | --- |
| `feature/` | 新機能 |
| `fix/` | 不具合修正 |
| `chore/` | 環境・依存関係・保守 |
| `docs/` | ドキュメント |
| `refactor/` | 振る舞いを保つ内部整理 |
| `test/` | テストの追加・改善 |

ブランチ名の例は `docs/mvp-requirements`、コミットメッセージの例は `docs: MVPの要件を整理する`。コミットメッセージはConventional Commitsをベースとし、変更の目的が分かるようにする。

Gitが初期化され、GitHubの連携先が決まった後は、次の流れを基本とする。

1. Issueに目的、作業範囲、受け入れ条件、未確定事項を書く。
2. mainと作業中の変更を確認し、Issueに対応する作業ブランチを作る。
3. 小さな範囲で実装・文書更新を行い、必要な検証と差分確認を行う。
4. ユーザーから明示的な指示がある場合に限り、コミット、push、PR作成を行う。
5. PRで変更理由と検証結果を説明する。必要な確認を通過し、マージの明示的な指示がある場合に限りmainへ反映する。

コミット、push、PR作成、マージの許可はそれぞれ指示された範囲で扱う。前の段階の許可から、次の操作の許可を推測しない。既存の変更を勝手に取り消したり、履歴を強制的に書き換えたりしない。

## 今後のIssue候補と推奨順序

以下は当初の段階的なIssue候補。今回、Git管理の開始は確認済みで、2の最小構成とTailwind CSS、3のESLint・Prettier・Vitest、4のDocker環境を導入した。5のCIワークフローはIssue #11で追加した（GitHub上の実行は未確認）。GitHub上のIssueはこの作業では作成していない。原則として表の1行を1Issueとし、大きくなる場合は受け入れ条件が独立する単位に分割する。表の順序はGitHubのIssue番号とは異なる。

| 順序 | Issue候補 | 完了の目安・依存関係 |
| --- | --- | --- |
| 1 | Git管理とGitHub連携の開始方法を決める | 連携先、初期化方法、mainの扱いを確認し、明示的な指示の範囲で実施する |
| 2 | React・TypeScript・Viteの最小構成を導入する | Node.js等のバージョンを決め、npmとTailwind CSSを含む起動・ビルド手順をREADMEへ記載する |
| 3 | ESLint・Prettier・Vitestを導入する | 静的解析、整形確認、テストの実行手順を用意し、実行を確認する |
| 4 | Docker / Docker Composeで開発環境を用意する | Windows / WSL2 / Ubuntuでの起動・停止と依存関係の扱いを文書化する。2に依存 |
| 5 | GitHub Actionsで品質確認を行う | 導入済みの静的解析、整形確認、テスト、ビルドをCIで確認する。2・3とGitHub連携に依存 |
| 6 | 科学的根拠の調査・管理方針を整理する | Issue #13で出典・適用条件・4区分と未確認事項を整理。画面上の表示方法は今後の設計で決める |
| 7 | 時間進行・状態・生活経路の最小設計を決める | Issue #14で詳細ルールと数値の暫定案を整理。6の調査資料と区別し、採用前に確認する |
| 8 | シード付き抽選と状態更新を実装する | UIと独立したロジックを作り、再現性と決定済みルールをテストする。3・7に依存 |
| 9 | イベント形式を決め、試作イベントを作る | 条件・影響・物語・根拠を分離し、各イベントに描写2種類・セリフ3種類を用意する。6〜8と整合させる |
| 10 | 最小UIで誕生から振り返りまでつなぐ | 進行操作、状態、イベント、死亡後の振り返り、根拠区分の表示を通して確認する。8・9に依存 |
| 11 | ドット絵を用意して画面に組み込む | 表現方針、素材の権利・出典を確認し、必要な素材を決めて組み込む。10と調整する |
| 12 | イベントを30種類程度へ拡充し、体験を調整する | 指定の生活経路を表現し、根拠確認、再現性、1〜5分程度の目標を検証する。6〜11に依存 |
| 13 | Cloudflare Workers Static Assetsで公開できるようにする | Issue #12で設定と公開しない検証を整備。初回公開はユーザーが完了。自動デプロイの実行結果は未確認 |

[Issue #14](https://github.com/shige7ga/bearlife_64000/issues/14)の[ルール案](simulation-rules.md)と[パラメーター案](simulation-parameters.md)は未承認。[Issue #15](https://github.com/shige7ga/bearlife_64000/issues/15)の[データ設計案](event-data-design.md)に、[追加と変更の手順](event-data-design.md#追加と変更の手順)と[検証と引き継ぎ](event-data-design.md#検証と引き継ぎ)をまとめた。[Issue #16](https://github.com/shige7ga/bearlife_64000/issues/16)の[型定義](type-definitions.md)と[Issue #17](https://github.com/shige7ga/bearlife_64000/issues/17)の[乱数・抽選処理](random.md)を使い、[Issue #18](https://github.com/shige7ga/bearlife_64000/issues/18)で出生時の情報を生成できるようにした。[Issue #19](https://github.com/shige7ga/bearlife_64000/issues/19)ではその `BearState.t` と性別、試作用の成長設定から時間情報を取得する。[Issue #20](https://github.com/shige7ga/bearlife_64000/issues/20)で時間情報を使い、条件に合うイベントと経路を選べるようにした。[Issue #21](https://github.com/shige7ga/bearlife_64000/issues/21)で季節更新後の `BearState` を抽選に渡し、決まった結果の点数を反映できるようにした。[Issue #22](https://github.com/shige7ga/bearlife_64000/issues/22)では節目・冬の更新後・夏の出会い後・秋末に呼ぶ繁殖処理を追加した。

[Issue #23](https://github.com/shige7ga/bearlife_64000/issues/23)で一生を生成する処理を統合した。[Issue #24](https://github.com/shige7ga/bearlife_64000/issues/24)の開始操作で `simulateLife` を一度呼び、プロフィールと一生の記録を保持する。[Issue #25](https://github.com/shige7ga/bearlife_64000/issues/25)で[表示用の場面と文章](presentation.md)を生成し、同じ記録を前後に読めるようにした。

## 変更ごとの完了確認

- Issueの範囲と受け入れ条件を満たしたかを確認する。
- 変更に対応する文書を更新し、未確定事項が暗黙に決定されていないか確認する。
- 導入済みのコマンドで必要なテスト、静的解析、整形確認、ビルドを実行する。未実行のものは理由を記録する。
- 差分とGitの状態を確認し、既存変更や無関係なファイルを巻き込んでいないか確認する。Git未初期化ならその旨を記録する。
- 日本語で変更内容、理由、検証結果、未確定事項、次のIssue候補を報告する。

導入済みのコマンドと手順は以下を参照する。未導入のツールを実行済みとしない。

## Docker開発環境の構築と操作

### 前提

Windows 11、WSL2のUbuntu、VS Code（WSL拡張）、Docker DesktopのLinuxコンテナを想定する。Docker Desktopを起動し、Settings → GeneralのWSL 2エンジンと、Resources → WSL IntegrationのUbuntuを有効にする。

以下はすべてWSLのUbuntuで、プロジェクトのルートから実行する。ホストへのNode.js・npmのインストールは不要。VS CodeもWSL側のフォルダーを開く。現在の配置は /home/shigeyuki/runteq/bearlife_64000 で、/mnt/c配下よりLinux側の配置を推奨する。

```bash
cd ~/runteq/bearlife_64000
docker version
docker compose version
docker compose config
docker compose build
docker compose up -d
docker compose logs -f web
```

Viteの「ready」が表示されたら、Windowsのブラウザで [http://localhost:5173](http://localhost:5173) を開く。Ctrl+Cはログの追跡だけを終了する。初回のイメージ取得・npm ciにはネットワーク接続が必要。

### 起動から画面表示まで

1. buildがDockerfileを読み、公式Node.js 24.24.0のDebian bookworm-slimイメージを用意する。
2. package.jsonとpackage-lock.jsonを先にコピーしてnpm ciを実行する。ソースだけの変更では、この依存関係のビルドキャッシュを再利用できる。
3. upがwebコンテナを作り、ソースを/appへバインドマウントする。/app/node_modulesには別の名前付きボリュームを重ねるため、ホストの依存関係とは混ざらない。
4. nodeユーザーで起動時のnpm ciを実行し、ロックファイルどおりにボリューム内の依存関係をそろえる。成功後にViteを起動する。
5. Viteはコンテナ内の0.0.0.0:5173で待ち受け、Composeがホストの127.0.0.1:5173に接続する。ローカル開発用であり、本番配信は行わない。

起動のたびにnpm ciを実行するため、古い名前付きボリュームが残っていてもロックファイルの変更が反映される。単純さと整合性を優先した構成で、起動時間とパッケージ取得の通信が発生する。up -dの終了はViteの起動完了を意味しない。execはログのreadyを確認してから実行する。

### 停止・再起動・ログ

```bash
docker compose ps
docker compose logs --tail=100 web
docker compose logs -f web
docker compose stop
docker compose start
docker compose restart web
docker compose down
```

stopは停止、startは停止したコンテナの起動、restartは再起動、downはこのComposeのコンテナとネットワークの削除。いずれも通常は名前付きボリュームを保持する。再起動でもnpm ciが完了するまで待つ。依存関係更新のためにdown -vでボリュームを削除する必要はない。

### コンテナ内でコマンドを実行する

```bash
docker compose exec web sh
docker compose exec web node --version
docker compose exec web npm --version
docker compose exec web id
docker compose exec web npm run typecheck
docker compose exec web npm run lint
docker compose exec web npm run build
```

execは起動済みコンテナを使う。スクリプトなど対話端末がない場合はexec -Tを使う。コンテナが停止中なら次の形式で一時コンテナを使える。

```bash
docker compose run --rm --no-deps web npm ci
docker compose run --rm --no-deps web npm run build
```

同じnode_modulesボリュームを共有するため、複数のnpm install / npm ciを同時実行しない。

### npmパッケージの追加・更新

依存関係を変更するときは開発サーバーを止め、一時コンテナで操作する。次の「パッケージ名」は実際の対象名に置き換える。

```bash
docker compose stop web
docker compose run --rm --no-deps web npm install パッケージ名
docker compose run --rm --no-deps web npm install -D パッケージ名
docker compose build
docker compose up -d
```

必要なinstallだけを選ぶ。通常の実行依存はinstall、開発用ツールはinstall -D。package.jsonとpackage-lock.jsonはバインドマウントを通じてホストにも更新される。両方をレビュー・Git管理する。

```bash
docker compose stop web
docker compose run --rm --no-deps web npm outdated
docker compose run --rm --no-deps web npm update
docker compose build
docker compose up -d
```

npm updateはpackage.jsonの範囲内で更新する。メジャー更新は対象と互換性を確認してnpm install パッケージ名@バージョンで明示する。更新後は型検査、lint、buildを実行する。ロックファイルを意図せず書き換えずに復元する場合はnpm ciを使う。npm ciはpackage.jsonとロックファイルが不一致だと失敗する。

### ビルドとTypeScript

npm run buildは既存のnpm run typecheck（tsc -b）を呼んでからvite buildを行い、ホストのdist/に静的ファイルを生成する。tsconfig.app.jsonとtsconfig.node.jsonは公式テンプレートのstrict: trueを維持する。Viteの開発サーバーだけでは型検査は保証されないため、typecheckまたはbuildを実行する。

ゲーム用の型を変更したときは、[型検査例](../src/examples/game-types.typecheck.ts)に正常例と、誤って許可したくない例を加える。`tsconfig.app.json` の `include` は `src` 全体を含むため、`docker compose exec web npm run typecheck` で検査できる。`@ts-expect-error` が未使用になったら、想定した誤りが通るようになった理由を調べる。値の範囲や履歴の不変性は処理の実装時にVitestで検証する。

dist/は静的配信用の成果物で、Gitには含めない。Issue #12でCloudflare向け設定を追加した。設定と確認手順は[デプロイ手順](deployment.md)を参照する。

### HMRとファイル監視

画面のコンポーネントを編集して保存し、ページの再読み込みなしで変更が反映されることを確認する。具体例は[画面と確認方法](#画面と確認方法)を参照する。

WSL2での検知漏れを避けるため、ComposeはVITE_USE_POLLING=trueを既定で渡し、Viteが300ミリ秒間隔で監視する。CPU使用率との交換条件がある。Linux側の通常監視で問題がない環境では、次のように無効化できる。

```bash
VITE_USE_POLLING=false docker compose up -d --force-recreate
```

ポートはstrictPort: trueで固定する。5173が使用中なら別ポートへ自動移動せず、エラーとして分かるようにする。

### バージョン・権限と各ファイル

| ファイル | 役割と理由 |
| --- | --- |
| Dockerfile | 公式node:24.24.0-bookworm-slimを使用。Alpineのmuslとの差異を避けつつサイズを抑える。最初に/appの所有者を設定し、その後はUSER nodeでインストールと実行を行う |
| compose.yml | web、ポート転送、ソースのバインドマウント、node_modules名前付きボリューム、起動時npm ciを定義。init: trueで子プロセスの終了処理を補助する |
| .node-version | 任意でホストにもNodeを導入する場合の版を指定。Dockerfileと同時に更新する |
| package.json / package-lock.json | コマンドと依存関係、Node 24系の条件を定義し、解決済みの依存関係を固定する |
| vite.config.ts | Reactプラグイン、コンテナ内の接続受付、固定ポート、切替可能なポーリング監視 |
| tsconfig.json / tsconfig.app.json / tsconfig.node.json | アプリと設定ファイルの型検査を分け、strictモードを維持する |
| eslint.config.js | 公式テンプレートのflat configを維持し、ESLint 10と対応プラグインで検証する |
| index.html / src/ | エントリーポイント、画面と共通部品、画像、シミュレーションと設定・型・テスト |
| .gitignore / .dockerignore | node_modules、dist、ログ、.env類をGitやビルド送信から除外。package-lock.jsonは除外しない |

イメージのnodeユーザーはUID/GID 1000。今回確認したWSLユーザーも1000で、生成ファイルをホストから編集できる。異なるUID/GIDの環境ではそのまま書き込めないことがあるため、idと所有者を確認し、nodeユーザーと作業ディレクトリ・ボリュームの所有者を合わせる設計変更が必要。chmod 777や常時root実行で回避しない。

Nodeを更新するときはDockerfile、.node-version、package.jsonのenginesを整合させ、buildとup -dで作り直して検証する。タグの固定は更新管理を容易にするが、イメージの完全な不変性を保証するdigest固定は今回は導入していない。

### よくあるエラー

| 症状 | 確認と対処 |
| --- | --- |
| dockerが見つからない / daemonへ接続できない | Docker Desktop起動、Linuxコンテナ、WSL 2エンジン、UbuntuのWSL Integrationを確認し、docker versionでClientとServerが出ることを確認 |
| localhost:5173に接続できない | docker compose psとlogsで起動状態を確認。npm ci完了前は待つ。ポート競合や起動エラーを解消する |
| tscやeslintが見つからない | 起動時npm ci中のexecを避け、readyを待つ。失敗時はログを確認する |
| npm ciが失敗する | 通信とロックファイルの一致を確認。意図した依存関係変更ならnpm installでロックを更新し、再ビルド・再起動 |
| 保存しても画面が変わらない | WSL側の対象フォルダーを編集しているか、バインドマウントとVITE_USE_POLLINGを確認。/mnt/cではなくLinux側に配置 |
| EACCES / permission denied | ホストのidとコンテナのid、生成ファイルの所有者を確認。1000以外のUID/GIDやrootで作成したファイルの有無を確認する |
| ESLintのサポート終了警告 | テンプレート由来の9系指定が原因だった。ESLint 10と対応する@eslint/js・プラグインへ更新済み。再発時はnpm ls eslintと公式のサポート状況・peerDependenciesを確認し、互換性を無視して更新しない |
| npmのinstall-scripts警告 | esbuildのpostinstallが未承認だった。処理内容を確認し、package.jsonのallowScriptsでesbuild@0.28.2だけを承認済み。依存更新で別バージョンになった場合は再確認する。全パッケージを無条件許可しない |

### 参照した公式ドキュメント

- [Viteの開始手順とreact-tsテンプレート](https://vite.dev/guide/)
- [Viteの接続・監視設定](https://vite.dev/config/server-options)
- [Node公式Dockerイメージの推奨事項](https://github.com/nodejs/docker-node/blob/main/docs/BestPractices.md)
- [Docker DesktopとWSL2](https://docs.docker.com/desktop/features/wsl/)
- [Composeの名前付きボリューム](https://docs.docker.com/reference/compose-file/volumes/)
- [Node.js 24.24.0 LTS](https://nodejs.org/en/blog/release/v24.24.0/)

### 初回環境構築時の動作確認結果（2026-12-10）

WindowsのDocker Desktop 4.40.0 / Docker Engine 28.0.4、Compose v2.34.0とWSL2 Ubuntuで確認した。コンテナ内はNode.js 24.24.0 / npm 11.21.3。解決されたViteは7.3.8、TypeScriptは5.9.3。

- docker compose config、build、up -d：成功。
- 初回起動のnpm ci完了後、npm run typecheck、lint、build：成功。dist/に静的ファイルを生成した。
- コンテナはnode（UID/GID 1000）、dist/の所有者も1000であることを確認した。
- localhost:5173のHTTP応答とブラウザの初期画面・カウンター操作：成功。
- App.tsxの見出しを一時変更し、ブラウザを再読み込みせずに表示更新とカウンターの状態維持を確認した。確認用の変更は復元済み。
- stop → start、down → up -d：ともに再起動後のHTTP応答に成功。名前付きボリュームを保持した再作成後もビルドとブラウザ表示が成功した。
- ブラウザ再読み込み後のコンソールエラー：なし。
- git diff --check、文書内の相対リンク、生成物・環境変数ファイルのGit除外、package-lock.jsonが除外されないこと：確認済み。
- 起動直後のexecはnpm ciと重なりtsc等が見つからなかった。Viteのreadyを待って再実行すると成功したため、手順にも待機を明記した。
- 当初のnpm ciの監査結果は脆弱性0件だったが、ESLint 9のサポート終了、esbuildのinstall-scriptsに関する警告が出た。以下の追加修正で両方を解消した。

初回時点では依存関係の更新は未検証だったが、下記のESLint更新で確認した。任意のパッケージ追加とUID/GIDが1000以外の環境は未検証。前述の追加・更新手順を実行した場合は、readyを待ってtypecheck・lint・buildを実行し、必要に応じてHMRも確認する。Cloudflareでの配信確認は対象外。ゲーム仕様や科学的数値は決めていない。


### ESLint・npm警告の原因と修正（2026-12-10）

修正はfix/update-eslintブランチで行い、前回からの未コミット変更は保持した。

- 原因：公式テンプレートのeslintと@eslint/jsが9系指定で、通常のnpm installでは10系に移行しなかった。ESLint 9は2026-08-06にEOLとなり、ESLintチームからの修正提供が終了している。警告はアプリの即時故障を意味しないが、新規開発の基盤として使い続けるべき状態ではなかった。
- 対応：eslintを10.16.0、@eslint/jsを10.0.1、eslint-plugin-react-refreshを0.5.8へ更新。typescript-eslintの最低版を8.75.0、eslint-plugin-react-hooksを7.1.1へ揃えた。Node.js 24・TypeScript 5.9と、各パッケージのpeerDependenciesの対応を確認した。--forceや--legacy-peer-depsは使用していない。
- 別の警告：npm 11.21.3がesbuildのpostinstallを未承認として通知していた。バイナリの準備・検証を行うinstall.jsを確認し、npm install-scripts approve esbuildでesbuild@0.28.2のみをバージョン指定で承認した。承認はpackage.jsonのallowScriptsに記録される。
- 再確認手順：開発サーバーをstopし、docker compose run --rm --no-deps web npm ciで再インストールする。npm install-scripts lsで未確認スクリプトがないことを確認し、lint・typecheck・buildを実行する。最後にdocker compose buildとup -dで再作成し、logsで警告が消えたことを確認する。
- esbuildが更新された場合は、停止中の一時コンテナでnpm install-scripts lsを実行して新しい処理内容を確認し、承認が妥当な対象だけをapproveする。package.jsonとpackage-lock.jsonの差分を確認してから再検証する。
- 検証結果：クリーンなnpm ci、npm ls、lint、typecheck、build、Docker再ビルド・再起動が成功した。未確認スクリプトは0件、npmの監査結果は脆弱性0件。新しいコンテナの起動ログにnpm warnがないことと、localhost:5173のHTTP 200を確認した。意図的なany型・未使用変数を標準入力でLintに渡し、想定どおり検出されることも確認した（確認用ファイルは作成していない）。アプリのコードやLint設定自体は変更していない。

参照：[ESLintのサポート状況](https://eslint.org/version-support/)、[ESLint 10移行ガイド](https://eslint.org/docs/latest/use/migrate-to-10.0.0)、[npm install-scripts](https://docs.npmjs.com/cli/commands/npm-install-scripts/)。

## Tailwind CSS v4（Issue #2）

### 構成と動作の仕組み

tailwindcssと@tailwindcss/viteはともに4.3.5を導入した。ビルド用ツールとしてdevDependenciesに追加し、package-lock.jsonで依存関係を固定する。導入時のViteは7.3.8で、プラグインのpeerDependenciesが対応することを確認した。

1. src/main.tsxがsrc/index.cssを読み込む。
2. index.cssの `@import "tailwindcss";` でTailwindを有効にする。
3. vite.config.tsのtailwindcss()がソース中のクラスを検出し、対応するCSSを生成する。
4. 開発中はViteが変更を自動反映し、npm run buildではdist/assets/に静的CSSを出力する。

Reactプラグイン、0.0.0.0、5173固定、ポーリング監視の設定は維持した。Tailwindのためのtailwind.config.js、content設定、PostCSS設定、autoprefixerの直接追加、旧v3の@tailwindディレクティブは不要。DaisyUIなどのUIライブラリは使わない。

### Docker内での導入・依存関係更新

実行済みの導入手順は以下。既存環境を起動するだけなら、通常のbuild / up -dでよい。

```bash
docker compose stop web
docker compose run --rm --no-deps web npm install -D tailwindcss@4 @tailwindcss/vite@4
docker compose build
docker compose up -d
docker compose logs -f web
```

起動時npm ciが完了し、Viteのreadyが出てからブラウザを開く。名前付きボリュームにもロックファイルの変更が反映される。ホストへのnpm導入や、コンテナ内でのグローバルインストールは不要。

### クラスの基本的な使い方

ReactではclassNameにクラス名を書く。小さなクラスを組み合わせて背景、文字色、余白、角丸などを指定する。

```tsx
<div className="grid gap-4 md:grid-cols-3">
  <article className="rounded-xl bg-white p-6 text-stone-800">
    <h2 className="text-lg font-bold">森でのくらし</h2>
  </article>
</div>
<button className="rounded-xl bg-emerald-800 px-5 py-3 text-white hover:bg-emerald-950">
  生まれる
</button>
```

- bg-white：白い背景、text-stone-800：濃い文字色、p-6：内側の余白。
- text-lg / font-bold：文字サイズと太字。
- hover:：ポインターを重ねたときのスタイル。
- sm: / md:：指定幅以上で適用するスタイル。例のカードは通常1列、md以上では3列になる。
- クラス名は文字列として完全な形で記述する。`bg-${color}-800`のような動的な連結では検出できないため、分岐する場合も完全なクラス名を列挙する。

### 画面と確認方法

[開発画面](http://localhost:5173)で「生まれる」を押し、誕生プロフィールを確認する。出生地域などの6項目はスマホで2列、`sm` 以上で3列になる。「人生を始める」で最初の場面を開き、注釈の開閉と前後移動を試す。前の場面に戻ったときに文章・点数が同じこと、最後から「人生を振り返る」へ進めることを確認する。

Tailwindの共通色、見出し、ボタン、区切り線、注釈は `src/index.css`、画面ごとの配置は `src/pages/` を参照する。

HMRを試すときは `src/pages/BirthScreen.tsx` の見出し「の森に生まれました」を一時的に書き換える。画面や個体の情報を保ったまま見出しだけが変わることを確認し、自分が変えた箇所を戻す。操作と自動テストの違いは[画面の検証](ui-design.md#動作確認)を参照する。

### 対応範囲と参考資料

実機のスマートフォン、Safari、Firefoxでは未確認。Tailwind v4の基本機能はChrome 111以上、Safari 16.4以上、Firefox 128以上を前提としている。採用する端末・ブラウザの最終範囲はMVP設計時に決める。Cloudflareへのデプロイは今回の対象外だが、生成物は静的ファイルのままである。

- [Tailwind CSS v4のVite導入手順](https://tailwindcss.com/docs/installation/using-vite)
- [ユーティリティクラス](https://tailwindcss.com/docs/styling-with-utility-classes)
- [レスポンシブデザイン](https://tailwindcss.com/docs/responsive-design)
- [クラス名の検出](https://tailwindcss.com/docs/detecting-classes-in-source-files)
- [対応ブラウザと互換性](https://tailwindcss.com/docs/compatibility)


### Issue #2の動作確認結果（2026-12-10）

- Docker内で依存関係を導入し、型検査・ESLint・本番ビルド・Dockerイメージのビルドと起動に成功した。
- PC幅1280pxでカード3列・見出し48px、スマートフォン幅390pxでカード1列・見出し30pxを確認。どちらも横方向のはみ出しはなかった。
- ボタンの操作と、ポインターが重なったときの背景色の変更をブラウザで確認した。
- 未使用だった背景色クラスを一時追加し、再読み込みなしで色が変わり、テキストの表示状態も維持されることを確認した。確認用の色変更は元に戻した。
- コンテナ再起動後もブラウザで背景・文字色・カード・ボタンが正しく表示され、コンソールエラーがないことを確認した。
- 名前付きボリュームと起動時npm ciの構成は維持し、未確認インストールスクリプトの追加はなかった。導入時のnpm監査では脆弱性0件だった。
- Tailwind CSS導入時点では、実機・Safari・Firefoxでの確認およびCloudflareへの公開は未実施。ゲーム機能や科学的な確率・数値は追加していない。

## ESLint・Prettierによる品質管理

### 役割と採用した構成

ESLint 10の既存Flat Configを使い、React Hooks、React Refresh、TypeScriptの品質ルールを維持する。Prettier 3.10.2とeslint-config-prettier 10.2.0をDocker内の開発用依存関係として導入し、整形結果が意図せず変わらないよう固定版で管理する。

ESLintは未使用変数やHooksの呼び出し違反などを検出する。Prettierはインデントや改行などをそろえる。eslint.config.jsの最後にeslint-config-prettier/flatを配置し、Prettierと競合する書式ルールだけを無効化する。eslint-plugin-prettierは導入せず、品質検査と整形を別コマンドに分ける。

### コーディング規約と対象範囲

.prettierrc.jsonを唯一の整形ルールとして、スペース2つ、JavaScript / TypeScriptのセミコロンなし、文字列のシングルクォート、可能な場所で末尾カンマあり、行幅の目安100文字、LFを設定する。JSONやJSX属性のクォート、CSSで必要なセミコロンは各構文に従う。長い文字列やTailwindのクラス列は100文字を超えることがある。

.prettierignoreでnode_modules、dist、dist-ssr、coverage、.vite、Git内部、package-lock.json、環境変数ファイルを除外する。ドキュメントの不要な書式変更を避けるため、Markdownは一括整形から除外する。文書は必要な箇所のみ手動で更新する。ESLintもdist、dist-ssr、coverage、.viteを除外し、node_modulesは標準で検査しない。

.gitignoreと.dockerignoreにもcoverageと.viteを追加した。既存の生成物は削除しない。.vscodeはsettings.jsonとextensions.jsonだけをGit管理し、個人用設定の混入を避ける。

### Docker内でのコマンド

Viteのreadyを確認してから実行する。

| コマンド（docker compose exec web に続けて実行） | 内容 |
| --- | --- |
| npm run lint | ESLintで品質を確認 |
| npm run lint:fix | ESLintが修正できる違反を自動修正 |
| npm run format | Prettierでコードと設定を整形 |
| npm run format:check | 整形済みかを確認。ファイルは変更しない |
| npm run typecheck | TypeScriptの型検査 |
| npm run check | lint → format:check → typecheck → testを順に実行 |
| npm run build | 型検査と本番ビルド |

```bash
docker compose exec web npm run format
docker compose exec web npm run check
docker compose exec web npm run build
```

変更したコードを整形し、完了前にはcheckを実行する。アプリ・設定・依存関係の変更時はbuildも実行する。checkにはVitestの単体テストを含む。buildは別コマンドとする。lint:fixやformatの実行後は必ず差分を確認する。停止中はdocker compose run --rm --no-deps web npm run checkのように一時コンテナを利用できる。

競合設定を追加した疑いがある場合は、導入済みのヘルパーを使う。

```bash
docker compose exec web ./node_modules/.bin/eslint-config-prettier src/App.tsx src/main.tsx vite.config.ts eslint.config.js
```

### VS Codeの保存時整形とDockerの制約

1. VS CodeでWSL側のプロジェクトを開く。
2. 拡張機能の推奨一覧（@recommended）からPrettier（esbenp.prettier-vscode）とESLint（dbaeumer.vscode-eslint）を利用する。WSL側で動作する拡張としてインストールする。
3. .vscode/settings.jsonがPrettierを既定のフォーマッターにし、保存時整形、設定ファイル必須、LFを指定する。
4. TypeScriptファイルの空白を崩して保存し、自動整形されるか確認する。うまく動かない場合は「出力」のPrettier / ESLintを確認する。確認用の編集は元に戻す。

WSL側のnode_modulesは空のマウント先であり、依存関係の実体はDockerの名前付きボリューム内にある。コンテナ内の/app/node_modulesをWSL上の拡張から直接参照できるわけではない。prettier.prettierPathやeslint.nodePathへコンテナ内パスを指定しても解決しない。

Prettier拡張はローカル版を解決できない場合に拡張内蔵版を利用するため、プラグイン不要の本設定では保存時整形に利用できる。ただし内蔵版とプロジェクト固定版が異なる可能性があり、拡張の版やモジュール解決エラーによって動かない場合もある。正式な確認はDocker内のformatとcheckを基準とする。

ESLint拡張は、ワークスペースなどからESLint本体を解決する必要がある。WSL側に依存関係がない状態では、エディター内のESLint診断を利用できない場合がある。その場合もDocker内のlint / checkは利用できる。

固定版と完全に一致するエディター連携が必要なら、任意でVS CodeのDev Containers拡張の「Attach to Running Container...」からwebコンテナに接続し、/appを開いて両拡張をコンテナ側へインストールする。これにより同じnode_modulesを参照できる。今回はDev Container設定や拡張の自動インストールを追加せず、Composeのマウント構成も変えていない。ホストへのnpm ciやnode_modulesのコピーは必須手順にしない。

実際のVS Code拡張のインストールと保存時整形は未確認。上記の保存・出力確認とDocker内checkで確認できる。

### 参考資料

- [ESLint公式ドキュメント](https://eslint.org/docs/latest/)
- [Prettierのオプション](https://prettier.io/docs/options)
- [Prettierの除外設定](https://prettier.io/docs/ignore)
- [eslint-config-prettier](https://github.com/prettier/eslint-config-prettier)
- [VS CodeのPrettier拡張とバージョン解決](https://github.com/prettier/prettier-vscode)
- [VS CodeのESLint拡張](https://github.com/microsoft/vscode-eslint)

### 品質管理環境の検証結果（2026-12-10）

- Docker内でnpm run format、lint、format:check、typecheck、check、buildがすべて成功した。lint:fixも正常終了した。
- eslint-config-prettierのヘルパーで競合ルールがないことを確認した。
- 導入前後でReact Hooks・React Refresh・TypeScriptの対象品質ルール33件が維持されていることを、有効設定を比較して確認した。
- 不整形コードと条件分岐内のHooks呼び出しを標準入力で渡し、PrettierとESLintがそれぞれ想定どおり検出することを確認した。確認用のファイルは作成していない。
- 整形前後のApp.tsx・main.tsxの変換結果、CSS、tsconfig.json、Composeの解釈結果が同等であることを比較した。ゲームの仕様や挙動は変更していない。
- ESLint / PrettierのAPIで生成物とロックファイルなどの除外を確認した。READMEなど既存Markdownの一括整形は行っていない。
- Dockerのビルドと起動、起動時npm ci、localhost:5173のHTTP 200を確認した。依存関係の監査結果は脆弱性0件、未確認インストールスクリプトの追加もなかった。
- .vscodeの2設定ファイルがGitの除外対象ではないことを確認した。Git運用ルール、要件定義の内容は今回変更していない。
- VS Code拡張のインストール・保存時の実操作は未確認。WSL側のnode_modulesが空であることは確認済みで、制約と確認方法は上記のとおり。品質管理環境の整備時点ではVitest、CI、Git Hooksは未導入だった。Vitestは下記の作業で導入した。

## Vitestによる単体テスト

### 役割と構成

Vitest 5.1.2を開発用依存関係として固定版で導入した。既存のNode.js 24.24.0、Vite 7.3.8、TypeScript 5.9.3で互換性と動作を確認した。

Vitestはテストファイルを探し、Viteの変換機能でTypeScriptを実行可能にして、関数の結果と期待値を比較する。今回はブラウザを用意せず、Node環境でUIから独立したゲームロジックを検証するための基盤とする。テスト実行だけではTypeScriptの型検査を保証しないため、typecheckも別途実行する。

- vite.config.tsにtest設定を追加し、React・Tailwind・ポート・ファイル監視の既存設定を共用する。vitest.config.tsは作成しない。
- defineConfigをvitest/configからimportし、同じ設定ファイル内のtestも型検査できるようにする。
- environment: 'node'を明示し、globals: falseでdescribe / it / expectは各ファイルからimportする。
- include: ['src/**/*.test.ts']で今回の単体テストの対象を限定する。
- テストはsrc配下のため、既存のtsconfig.app.json、ESLint、Prettierの対象になる。新しい型検査プロジェクトやテスト用グローバル定義は追加しない。
- .vitestは将来のレポート等の生成先として、Git、Dockerビルド送信、ESLint、Prettierの対象外にする。生成物はコミットしない。

### 実行方法

コンテナ起動時のnpm ciとViteのreadyを確認してから、WSLのプロジェクトルートで実行する。

```bash
docker compose exec web npm run test
docker compose exec web npm run test:watch
docker compose exec web npm run check
docker compose exec web npm run build
```

testはvitest runを1回実行して終了する。test:watchはvitestを起動し、変更を検知するたびに再実行する。watchはqで終了する。対話操作のため通常はexecに-Tを付けない。

コンテナ停止中でも、単発テストはdocker compose run --rm --no-deps web npm run testで実行できる。watchは終了するまで動き続けるため、通常の一括品質確認には含めない。

checkはlint → format:check → typecheck → testを順に実行する。途中で失敗すれば非0の終了コードで停止する。buildは従来どおり別途実行する。テスト失敗を隠す設定や、失敗時に成功終了する処理は入れていない。

### 配置と命名

原則として対象ファイルの隣に、対象ファイル名.test.tsを置く。

```text
src/
  examples/
    add.ts
    add.test.ts
```

実際のロジックを追加する際も、例えばtime.tsとtime.test.tsを同じディレクトリに置く。今回のexamplesはテスト環境確認専用で、App.tsxからは読み込まない。将来、実際のロジックのテストがそろったらサンプルの整理を検討する。

将来の統合テストはtests/integration/、ブラウザE2Eテストはe2e/など、単体テストと分かる別の場所に配置する方針とする。具体的な構成・実行ツールは導入時に決定する。現在のincludeではこれらを実行しないため、将来の導入時に実行設定・型検査対象も合わせて見直す。今回はディレクトリや別テスト環境を先行作成しない。

### 基本的な書き方

```ts
import { describe, expect, it } from 'vitest'
import { add } from './add'

describe('add', () => {
  it('2つの数を足した結果を返す', () => {
    expect(add(1, 2)).toBe(3)
  })
})
```

describeは検証対象のまとまり、itは確認したい振る舞い、expectには実際の結果、toBeには期待値を書く。例は「1と2を渡すと3を返す」という契約を確認する。オブジェクトや配列の内容を比べる場合はtoEqualなど、対象に適した比較を使う。

期待値を3から4にすると、「実際は3、期待は4」という不一致で失敗する。失敗確認のための変更は必ず戻し、最後にtestとcheckが成功することを確認する。故意に失敗するテストを残さない。

### 今後のゲームロジックへの活用

- イベント抽選：同じシードと同じ前提で結果が再現されること、抽選対象の条件が守られることを検証する。
- 時間経過：合意した季節の順序や年齢の更新規則を検証する。
- 状態管理：決定済みの栄養・健康の変化や範囲、境界条件を検証する。
- 死亡判定：確定した終了条件を満たす場合と満たさない場合を分けて検証する。
- 乱数・時刻・外部状態に依存する処理は制御できる形にし、テストの実行順や実際の日時によって結果が変わらないようにする。

これらの具体的な数値・確率・判定条件は未確定。テストを書くために独断で決めない。今回のaddはクマの生態やゲームの仕様を表す関数ではない。

Vitest導入時点ではReact Testing Library、jsdom、E2E、カバレッジ、GitHub Actions、デプロイは対象外とした。GitHub Actionsは下記のIssue #11で追加した。既存のVS Codeの依存参照制約も引き続き適用され、Docker内のcheckを基準とする。

### 公式資料

- [Vitestの開始手順](https://vitest.dev/guide/)
- [Vite設定の共用](https://vitest.dev/config/)
- [テスト環境](https://vitest.dev/guide/environment)

### Vitest環境の検証結果（2026-12-12）

- Docker内でVitest 5.1.2を導入し、Vite 7.3.8を既存のプラグインと重複なく共用していることを確認した。
- npm run test：1ファイル・2テストが成功。
- npm run test:watch：対話端末で起動し、テスト変更時の自動再実行を確認。意図的な失敗を検出し、復元後に2件成功へ戻ることを確認した。新規に成功状態で起動したwatchはqで終了コード0となることも確認した。
- 期待値を一時的に3から4へ変えた状態では、npm run checkがlint・format:check・typecheckを通過後、テスト段階で終了コード1になった。finallyでテストを復元し、故意の失敗を残していない。
- テストファイルがtscの対象一覧に含まれること、ESLintの品質ルールとPrettierのTypeScriptパーサーが適用されることを確認した。
- Dockerのビルド・起動、本番ビルドが成功。既存の画面表示とサンプルボタンの切り替え、ブラウザのコンソールエラーがないことも確認した。
- App.tsxなどのUIコード、Dockerfile・Composeの実行設定、TypeScriptの既存設定は変更していない。テスト専用のサンプルは画面からimportしない。
- React Testing Library、jsdom、E2E、カバレッジ、CI、デプロイは対象外。VS Codeのテスト拡張の導入・操作や、実際のゲームロジックのテストは未実施。

## GitHub ActionsによるCI（Issue #11）

### 目的と動作の流れ

CIはContinuous Integration（継続的インテグレーション）の略で、変更を取り込む際に品質チェックやテストを自動実行する仕組み。Codexや人が行った変更を同じ基準で確認し、mainの安定性を高める。CIが成功しても、未実装のゲーム仕様や手動確認が必要な画面表示まで保証するものではない。

GitHubは.github/workflows/ci.ymlを読み、指定イベントが起きるとUbuntuの実行環境を用意する。コード取得 → Node.js準備 → npm ci → Lint → 整形確認 → 単体テスト → 型検査・本番ビルドの順に実行し、結果とログを保存する。

| 用語 | このプロジェクトでの意味 |
| --- | --- |
| ワークフロー | ci.ymlに書いた自動処理全体。表示名はCI |
| ランナー | コマンドを実行するマシン。GitHub提供のUbuntu 24.04を使用 |
| ジョブ | 同じランナーで順に実行する処理のまとまり。qualityというIDで、表示名はQuality checks |
| ステップ | ジョブ内の1つの処理。npm ciなどのコマンドやActionを実行する |
| Action | 再利用可能な処理。checkoutでコード取得、setup-nodeでNode.js準備とnpmキャッシュを扱う |

### ワークフローの設定と採用理由

| 設定 | 内容・理由 |
| --- | --- |
| on.pull_request.branches: [main] | mainを取り込み先とするPRの作成・再オープン・コミット更新で実行。既定のopened / reopened / synchronizeを使用 |
| on.push.branches: [main] | mainへのpush（PRマージを含む）でも、取り込まれた状態を検証 |
| workflow_dispatch | Actions画面から手動実行できるようにする |
| permissions.contents: read | 自動発行されるGITHUB_TOKENに、コード取得に必要な読み取り権限だけを付与 |
| concurrency | ワークフロー名・イベント・PR番号（PR以外はref）で実行をまとめ、同じPRの古い実行をキャンセル。mainへのpushや手動実行は進行中の処理をキャンセルしない |
| runs-on: ubuntu-24.04 | GitHubが管理するUbuntuランナーを使用。OSの世代を明示 |
| timeout-minutes: 10 | ジョブが終了せず実行時間を消費し続けることを防ぐ上限。今後の処理量に応じて見直す |
| uses: actions/checkout@SHA | v7.0.1のコミットに固定。persist-credentials: falseで後続Git操作の認証情報を残さない |
| uses: actions/setup-node@SHA | v7.2.0のコミットに固定。.node-versionからNode.jsのバージョンを選ぶ |
| cache: npm / cache-dependency-path | package-lock.jsonをキーの材料にnpmのダウンロードキャッシュを再利用 |
| run | パッケージの追加・修正ではなく、ロックファイルに基づくインストールと検査・ビルドを実行 |

checkoutは3d3c42e5aac5ba805825da76410c181273ba90b1、setup-nodeは8fccf151e3ba8038c300f83b40c8fd1e94f9c5ceで固定した。公式リリースのタグとSHA、各ActionのNode.js 24実行環境を確認した。setup-nodeのNode.js 24対応にはrunner v2.327.1以降が必要で、GitHub提供ランナーを前提とする。自前ランナーは今回構築しない。

タグ名だけを指定する場合と比べ、コミットSHAで固定すると同名タグの参照先変更による影響を避けられる。更新時は公式リリース・互換性・タグの実際のSHAを確認し、SHAとコメントのバージョンを一緒に更新する。機密情報や追加のSecretsは不要。PRのコードを検証する通常のpull_requestイベントを使用する。

### チェックの構成：check一括実行との比較

| 方法 | 長所と注意点 |
| --- | --- |
| npm run check → npm run build | ローカルと同じ一括コマンドで管理しやすい。ただし型検査が両方に含まれ、現在のtsc設定では実際に二度実行される |
| 個別ステップ＋型検査を含むbuild（採用） | Lint・整形・テストの失敗箇所をステップ名で把握でき、型検査はbuild内で一度だけ実行できる |

CIではnpm run lint、npm run format:check、npm run test、npm run buildを実行する。buildはnpm run typecheck && vite buildとし、既存のtsc -b → vite buildという処理を維持しながら、型検査コマンドを共用する。最後のTypecheck and buildステップのログで両方の結果を確認できる。checkの追加実行や別のtypecheckステップは設けない。

各コマンドは失敗すると非0で終了し、後続ステップも通常は実行されずジョブが失敗する。型検査に失敗すると&&の後のViteビルドも実行しない。continue-on-errorや失敗を成功扱いする処理は使わない。formatやlint:fixによる自動修正も行わない。

ローカルの完了確認は引き続きDocker内でnpm run checkとnpm run buildを実行する。CIの重複を省くために、ローカルの既存コマンドや確認手順を削除しない。

### Node.js・npm・キャッシュとDockerの関係

.node-versionとDockerfileはいずれもNode.js 24.24.0を指定する。この公式配布版に付属するnpmは11.21.3で、現在のDocker内と、一時的に用意した公式Node.js環境の両方で一致を確認した。CIではsetup-nodeでこのNode.jsを選び、Show tool versionsステップにnode --version / npm --versionを出力して確認する。GitHub上の実際のログとの照合は初回実行時に行う。npmを別途最新版へ更新する処理は追加しない。

npm ciはpackage-lock.jsonに従って依存関係を新しくインストールし、package.jsonとの不一致があれば失敗する。npm installのようにロックファイルを更新せず、開発者間とCIで同じ依存関係を再現するために使用する。

npmキャッシュはダウンロード済みパッケージの再取得を減らすためのもの。node_modulesはキャッシュしないため、キャッシュの有無にかかわらず毎回npm ciを実行する。キャッシュだけでインストールを省略しない。setup-nodeの組み込み機能で足りるため、別のキャッシュ用Actionは追加しない。

現在の検証は静的フロントエンドのNode.jsコマンドだけで完結するため、CIではDockerイメージの構築や開発サーバー起動を省き、Ubuntu上で直接実行する。ローカルではDockerがWindows / WSL2の環境差を減らす役割を持つ。CIはNode.jsとロックファイル、npmスクリプトを共用するが、DockerfileやCompose自体の検証、ブラウザ表示、HMRはCIに含まれない。Docker構成を変更した場合はローカルで対応する確認も行う。

### GitHubでの初回確認と日常の使い方

1. ユーザーの指示に従ってブランチをpushし、mainを対象とするPRを作成する。pushやPR作成はこの作業では行っていない。
2. PRのChecksまたは[Actions画面](https://github.com/shige7ga/bearlife_64000/actions)を開き、CI → Quality checksの結果を確認する。
3. Show tool versionsでNode.js 24.24.0 / npm 11.21.3、Install dependenciesでnpm ciの成功、各チェックとbuildの成功を確認する。
4. PRに追加コミットをpushした場合は新しい実行が始まり、同じPRの古い進行中の実行がキャンセルされることを確認する。
5. PRが承認された後にmainへマージすると、mainへのpushイベントでもCIが動くことを確認する。マージには別途明示的な指示が必要。
6. ワークフローがmainに入った後、Actions → CI → Run workflowでブランチを選び、手動実行も確認する。workflow_dispatchの操作にはワークフローがデフォルトブランチに存在することと、適切な権限が必要。

GitHub Actionsの実行を許可する設定はSettings → Actions → Generalで確認する。リポジトリや組織の制限がある場合は公式のcheckout / setup-nodeを実行できるポリシーか確認する。fork由来のPRなどでは実行承認が必要な場合がある。今回、GitHub側の設定変更やSecretsの登録は行っていない。

### CIが失敗したとき

赤い実行からQuality checksを開き、最初に失敗したステップのログを読む。前段が失敗すると後段はスキップされるため、スキップを成功と解釈しない。

| 失敗箇所 | 確認・対応 |
| --- | --- |
| Set up Node.js / コード取得 | .node-version、ActionのSHA、GitHubの利用制限・障害を確認 |
| Install dependencies | Node.js・npmのログ、通信、package.jsonとロックの一致を確認。意図した依存変更ならDocker内でnpm installし、両ファイルの差分を確認 |
| Lint | 指摘されたファイル・行を修正し、Docker内でnpm run lintを実行 |
| Check formatting | Docker内でnpm run formatを実行し、差分を確認してnpm run format:checkで再確認 |
| Run unit tests | 失敗したテストの期待値と実際値を調べる。仕様に照らして実装かテストを修正し、npm run testで確認 |
| Typecheck and build | typecheckの型エラーかViteのビルドエラーかをログで確認し、該当コード・設定を修正 |

修正後はDocker内でcheckとbuildを実行し、ユーザーの指示でコミット・pushする。同じPRでCIが再実行される。一時的な通信障害などで再実行する場合は、失敗理由を確認したうえでActionsのRe-run jobsを使う。チェックの無効化やエラーの無視で成功扱いにしない。

### ブランチ保護の推奨設定（今回変更なし）

CIワークフローを追加するだけでは、失敗したPRのマージを自動的に禁止できない。必要なら、初回CIの成功後に管理権限のあるユーザーが以下を設定する。今回は設定を変更しない。

1. Settings → Branches → Add classic branch protection ruleを開き、対象ブランチをmainにする。
2. Require a pull request before mergingとRequire status checks to pass before mergingを有効にする。
3. 最初のCI実行後に表示されるQuality checksを必須チェックに追加する。GitHub上の実際の表示名を確認する（CI / Quality checksと表示される場合がある）。
4. 必要に応じてRequire branches to be up to date before mergingを有効にする。main更新後の再検証が必要になるため、開発の進め方に合わせて判断する。
5. 保存後、対象PRのChecksとマージ条件に必須チェックが表示されることを確認する。

プランや権限、組織ポリシーによって使える設定が異なる場合がある。Required checkの追加は、実際のCI実行でチェック名が登録されてから行う。

### 公式資料

- [GitHub Actionsの概要](https://docs.github.com/ja/actions)
- [actions/checkout v7.0.1](https://github.com/actions/checkout/releases/tag/v7.0.1)
- [actions/setup-node v7.2.0](https://github.com/actions/setup-node/releases/tag/v7.2.0)
- [setup-nodeのバージョン指定・npmキャッシュ](https://github.com/actions/setup-node)
- [同時実行とキャンセル](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency)
- [手動実行](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)
- [ブランチ保護ルール](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/managing-a-branch-protection-rule)

### Issue #11のローカル検証結果（2026-12-12）

- Docker内でnpm run format、npm run check（Lint・整形確認・型検査・2件のテスト）、npm run buildが成功した。
- Dockerを使わない一時コピーに、チェックサムを照合した公式Node.js 24.24.0を用意した。npm 11.21.3を確認し、ワークフローの全runコマンド（npm ciから各検査・buildまで）が成功した。
- 一時コピーでサンプルテストの期待値を意図的に変えるとnpm run testが終了コード1となり、失敗を検出した。確認用変更は復元済みで、プロジェクトのテストコードは変更していない。
- 一時利用のactionlint 1.7.12でワークフローの構文・式の静的検査が成功した。公式配布物のチェックサムを確認し、プロジェクトの依存関係には追加していない。外部のShellCheck / pyflakes連携は使用していない。
- docker compose config --quiet、開発サーバーのlocalhost:5173へのHTTP 200応答、git diff --check、文書内の相対リンクを確認した。
- package-lock.json、.node-version、Dockerfile、compose.yml、Vite・ESLint・TypeScriptの設定、アプリとテストのソースは変更していない。ブラウザの再操作・HMR・Dockerイメージの再ビルドは今回未実施（それらの実装・設定は変更していない）。
- GitHub上のAction自体の起動、キャッシュ復元、PR更新時のキャンセル、main push、手動実行は未確認。commit / push / PR作成を行っていないため、上記の初回確認手順を実施する。ローカル実行の成功をGitHub上の成功として扱わない。

## Cloudflare公開設定（Issue #12）

Wrangler 4.173.1をDocker内で開発用依存関係に追加した。React・Viteの開発サーバー、CIのワークフロー、DockerfileとComposeの構成は維持する。WorkerスクリプトやCloudflare Viteプラグインは追加しない。

- wrangler.jsonc：dist/をWorkers Static Assetsとして公開する設定。Worker名はbearlife-64000、SPAの未一致パスにはindex.htmlを返す。
- package.json：deploy:dry-runとdeployを追加。前者は公開せず設定を確認し、後者は公開操作となる。既存コマンドは維持する。
- packageManager: npm@11.21.3：Workers BuildsのnpmをDockerにそろえる。.node-versionでNode.js 24.24.0を指定する。
- .wrangler/：Wranglerのローカル生成物。.dev.vars*：ローカルの秘密値用ファイル。Git・Docker送信・Prettierから除外し、.wranglerはESLintからも除外する。
- Cloudflareのビルドでは自動依存インストールを無効にし、明示的にnpm ciを行う。設定値は[デプロイ手順](deployment.md)を参照する。

### 公開しない検証

```bash
docker compose exec web npm run format
docker compose exec web npm run check
docker compose exec web npm run build
docker compose exec -e WRANGLER_SEND_METRICS=false web npm run deploy:dry-run
```

buildで生成したdist/をドライランが読み取る。ドライランにはCloudflareログインは不要で、実際のアップロード・配信設定・アカウント権限までは検証しない。WRANGLER_SEND_METRICS=falseはこのコマンドの利用状況送信を無効にするための任意指定。

### インストール時の警告の確認

workerd@1.20261208.1のpostinstall警告を確認した。node_modules/workerd/install.jsは、OS別の実行ファイルの配置とバージョン検査を行い、OS別パッケージがない場合には同じバージョンをnpmから取得する処理を持つ。今回のLinux環境ではOS別パッケージが解決できること、実行ファイルの--versionが成功することを確認した。内容と公式パッケージを確認したうえで、次の操作によりそのバージョンだけを許可した。

```bash
docker compose exec web npm install-scripts approve workerd@1.20261208.1
docker compose exec web npm ci
docker compose exec web npm install-scripts ls
```

許可はpackage.jsonのallowScriptsに保存済みで、通常のセットアップ時に再承認する必要はない。今後Wrangler更新でworkerdのバージョンが変わった場合は、再度内容を確認する。一括許可は行わない。

別途、node-domexception@1.0.0の非推奨警告が残る。依存経路はwrangler → cloudflare@5.2.0 → formdata-node@4.4.1 → node-domexception。Node.js 24が備えるDOMExceptionの代替実装用パッケージで、Node.js 24では既存のネイティブ実装を使用する。導入時のnpm監査は脆弱性0件。ビルドとドライランの失敗ではなく、上流依存の非推奨通知として扱い、無関係な強制上書きは追加しない。更新時に依存経路と警告の解消状況を確認する。

### Issue #12のローカル検証結果（2026-12-12）

- Docker内のnpm ci、npm run format、npm run check、npm run build、npm run deploy:dry-runが成功。単体テストは2件成功し、dist/index.htmlとJavaScript・CSSを生成した。
- .node-versionに一致する公式Node.js 24.24.0 / npm 11.21.3を使い、Dockerを介さないUbuntu上の一時コピーでも、既存CIの全runコマンドとドライランが成功した。Cloudflareの実環境やGitHub上の新しいCI実行は未確認。
- docker compose config --quietとdocker compose buildが成功。up -dで再作成後、起動時npm ciとViteのready、localhost:5173のHTTP 200とReactのルート要素を確認した。
- npm install-scripts lsは未確認0件。導入・クリーンインストール時のnpm監査は脆弱性0件。node-domexceptionの非推奨警告は上記の経路で残る。npmの最新版通知による自動更新は行わず、固定版を維持する。
- ロックファイルに追加した依存を確認し、既存パッケージのバージョンに変更がないことを確認した。
- Dockerfile・Compose・Vite設定・既存CIワークフロー・アプリとテストのソースは変更していない。ブラウザでの再操作とHMRの再検証は未実施で、ゲーム・UIは今回の変更対象に含めていない。
- git diff --check、文書内の相対リンク、.wranglerと.dev.vars類のGit除外を確認した。Issue #12のローカル検証後、ユーザーが初回公開を完了した。公開URL、権限、SPAフォールバック、mainからの自動デプロイ、ロールバックの確認状況は[デプロイ手順](deployment.md)を参照する。
