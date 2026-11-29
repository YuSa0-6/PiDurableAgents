# 内製 Bot（naisei）

D1Agents の中に足した、承認つきの Bot です。親 Bot が毎時カレンダーと GitHub を見て、必要なら子 Bot に開発を頼みます。危ないツールは人が Web 画面で許可するまで動きません。

## 入口

| パス                            | 守り                 | 行き先                                       |
| ------------------------------- | -------------------- | -------------------------------------------- |
| `/naisei/*`                     | なし（静的ファイル） | Web 画面（SolidJS 2、`web/`）                |
| `/naisei/api/*`                 | Cloudflare Access    | 管理 API（Hono、`admin-routes.ts`）          |
| `/agents/parent-bot/bot_parent` | Cloudflare Access    | `ParentBot` への WebSocket（チャットと承認） |
| Cron `0 * * * *`                | なし                 | `ParentBot.heartbeat`（7〜23 時 JST だけ）   |

既存の `/api/*`（Bearer）と `/mcp` はそのままです。

## 層ごとの置き場所

| 層          | 場所                      | 中身                                                                                                     |
| ----------- | ------------------------- | -------------------------------------------------------------------------------------------------------- |
| Domain      | `src/domain/naisei/`      | 権限（Grant）の判定、子 Bot への権限の絞り込み、承認の期限、動く時間帯、予算                             |
| Usecase     | `src/usecase/naisei/`     | ツールの許可と監査記録、子 Bot の作成、親 Bot への権限追加                                               |
| Infra       | `src/infra/naisei/`       | D1 の保存、Google Calendar、GitHub 検索、Access の JWT 検証、Valibot のスキーマ、pi のツールと承認ゲート |
| Application | `src/application/naisei/` | `ParentBot`・`ChildBot`（Agents SDK の `Agent`）、管理 API、Worker の振り分け                            |

型の検証は Valibot です。`src/**/naisei/**` と `web/**` では zod を使えないように lint で止めています。Domain と Usecase では Valibot も使えません。

## ツールと承認

| ツール               | 権限名              | 承認     | 中身                                                |
| -------------------- | ------------------- | -------- | --------------------------------------------------- |
| `calendar_read`      | `calendar.read`     | いらない | Google Calendar の予定を読む                        |
| `github_read`        | `github.read`       | いらない | 自分が関わる Issue と PR、レビュー依頼を読む        |
| `github_request_dev` | `github.requestDev` | いる     | 既存の `PiAgent` に開発を頼む（`sendEvent` を使う） |

承認待ちは 24 時間で切れます。子 Bot の権限は親の権限より広くできず、仕事が終わると取り消します。

## 決めたことと、まだ確かめていないこと

| 項目                            | いまの形                                                                                   | 状態             |
| ------------------------------- | ------------------------------------------------------------------------------------------ | ---------------- |
| 定時の見回りのモデル            | チャットと同じモデル（`claude-sonnet-5.5`）を親 Bot のセッションで使う                     | 決めた           |
| 1 日の予算                      | `createBudgetExtension` を Bot の Durable Object ごとに使う（親と子は別々）                | 決めた           |
| 承認の待ち方                    | 子 Bot の `runTask` は承認が来るまで RPC を開いたまま待つ                                  | 要確認           |
| Sandbox と Google のトークン    | Google のトークンは Sandbox に渡さない                                                     | 決めた           |
| Access と静的ファイルの振り分け | `runWorkerFirst: true` で Worker が先に受ける                                              | デプロイで要確認 |
| `bun run build`                 | このリポジトリの Sandbox コンテナのため Docker が要る。Docker なしの環境では確かめていない | 要確認           |

## デプロイの前に要るもの（まだしていない）

| もの              | 名前                                                                                                                   |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------- |
| D1 データベース   | `naisei-bot`（`migrations/0001_naisei_bot.sql` を流す）                                                                |
| R2 バケット       | `naisei-bot-skills`                                                                                                    |
| Secrets           | `GOOGLE_CLIENT_ID`・`GOOGLE_CLIENT_SECRET`・`GOOGLE_REFRESH_TOKEN`・`GITHUB_TOKEN`・`ACCESS_TEAM_DOMAIN`・`ACCESS_AUD` |
| Cloudflare Access | `/naisei/api/*` と `/agents/parent-bot/*` を守るアプリ                                                                 |

`cloudflare.config.ts` には名前だけを書いています。値はどこにも入れていません。
