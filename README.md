# Sake Memory

飲んだ日本酒とその感想を、Discordサーバーの仲間と残していくWebアプリです。
銘柄ごとにレビューと購入リンクがまとまり、新しい投稿はDiscordのチャンネルに通知されます。

- Next.js(App Router)/ Supabase(データベースとDiscordログイン)/ Vercel
- 読むだけならログインは要りません。投稿できるのは、指定したDiscordサーバーのメンバーだけです。

## まず画面を見る

設定なしで起動すると、サンプルを表示する「デモ表示」になります(投稿は保存されません)。
`.env.local` に `DEMO_GUEST=1` と書くと、ログインしていない人の見え方を確かめられます。

```bash
npm install
npm run dev
```

## 本番用のセットアップ

### 1. Supabase

1. [Supabase](https://supabase.com/) でプロジェクトを作る。
2. SQL Editor に `supabase/migrations/` の中のファイルを、番号順に1つずつ貼り付けて実行する。
3. Project Settings > API Keys で、URL・Publishable key・Secret key を控える。

### 2. Discord

1. [Discord Developer Portal](https://discord.com/developers/applications) でアプリケーションを作る。
2. OAuth2 の Redirects に `https://<プロジェクトID>.supabase.co/auth/v1/callback` を追加する。
3. Client ID と Client Secret を、Supabase の Authentication > Sign In / Providers > Discord に入力して有効にする。
4. Supabase の Authentication > URL Configuration で、Site URL にアプリのURLを入れ、
   Redirect URLs に `http://localhost:3000/auth/callback` と `https://<本番のドメイン>/auth/callback` を追加する。
5. 通知したいチャンネルの設定 > 連携サービス > ウェブフックで、Webhook URL を作る。
6. Discordの設定で開発者モードを有効にし、サーバーIDと自分のユーザーIDをコピーする。

### 3. 環境変数

`.env.example` を `.env.local` にコピーして値を入れます。Vercel にも同じ値を登録します。

| 名前                                   | 内容                                    |
| -------------------------------------- | --------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Supabase のプロジェクトURL              |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key                         |
| `SUPABASE_SECRET_KEY`                  | Secret key(サーバー専用。公開しない)    |
| `DISCORD_GUILD_ID`                     | ログインを許可するサーバーのID          |
| `ADMIN_DISCORD_IDS`                    | 管理者のDiscordユーザーID(カンマ区切り) |
| `DISCORD_WEBHOOK_URL`                  | 通知先の Webhook URL(空なら通知しない)  |
| `NEXT_PUBLIC_SITE_URL`                 | 通知に載せるリンクの基準URL             |

## しくみのメモ

- **できること**:

  | 状態                             | できること                                                   |
  | -------------------------------- | ------------------------------------------------------------ |
  | ログインなし(ゲスト)             | 銘柄・購入リンク・レビューを読む                             |
  | ログイン済み(サーバーのメンバー) | 上に加えて、投稿、自分の投稿の編集・削除、プロフィールの設定 |
  | 管理者                           | 上に加えて、他の人の投稿の編集・削除                         |

  判定はデータベースの行レベルセキュリティで行います。URLを知っていれば誰でも読めるため、検索エンジンには載らない設定にしています。

- **メンバーの確認**: ログイン直後に、Discordへ「このサーバーのメンバーか」を問い合わせます(`src/app/auth/callback/route.ts`)。
  確認できた人だけ `profiles` に行が作られ、この行がある人だけが投稿できます。
- **プロフィール**: 表示名とアイコンの表示は、ログイン後に「プロフィール」で変えられます。初めはDiscordでの名前とアイコンです。
  ゲストに見えるのは、表示名と(表示にしている場合の)アイコンだけです。DiscordのIDは外に出しません。
- **探す**: 銘柄一覧では、キーワード(銘柄・蔵元・都道府県・感想)、蔵元、並び順で絞り込めます。条件はURLに残るので、絞り込んだ一覧をそのまま共有できます(`src/lib/search.ts`)。
- **蔵元の自動入力**: 登録画面で購入リンクを貼ると、ページに「蔵元」「製造元」などの項目があればそこから読みます(`src/lib/ogp.ts`)。
  なければ、銘柄名の先頭が一致する銘柄を[さけのわデータ](https://sakenowa.com)で引きます(`src/lib/sakenowa.ts`)。どちらも初期値で、保存前に直せます。
  さけのわデータは出典の表示が利用の条件なので、このデータで欄を補ったときは、欄の下に出典へのリンクを出しています。
- **銘柄の画像**: 購入リンクのページから候補を集めて(共有用の画像 → 商品として登録された画像)、登録・編集画面で選べます(`src/lib/ogp.ts`)。
  自分の写真も上げられます。ブラウザの中で長辺1200pxのJPEGに縮小してから送るので、撮影場所などの付帯情報は残りません。
  保存先は Supabase Storage の `sake-images` で、上げられるのはメンバーだけ、見るのはだれでもです(`supabase/migrations/0004_sake_image_uploads.sql`)。
- **銘柄の編集**: 銘柄名・蔵元・都道府県・画像は、登録した人か管理者が銘柄ページの「銘柄の情報を直す」から直せます。
- **味わい**: レビューを書くとき、横が辛口〜甘口、縦がスッキリ〜華やかの図に印を1つ置けます(任意)。銘柄ページには、みんなの印と平均を重ねて出します(`src/lib/taste.ts`)。
- **公開用のアドレス**: 環境変数 `PUBLIC_VIEW_HOSTS` に書いたホスト名(カンマ区切り)から開くと、読むだけの表示になります。
  ログインや投稿の入口を出さず、ログイン画面やメンバー用のページは一覧へ送ります。SNSなどに貼る用で、メンバーは元のアドレスを使います(`src/lib/site.ts`, `src/proxy.ts`)。
- **販売店への配慮**: 販売ページから使う画像は、店が共有用・商品用として用意したものだけです。画像には出どころの店名とリンクを添えます(`src/lib/credit.ts`)。
  購入リンクと画像は参照元を隠さずに開くので、店の側でこのサイトからの流入が分かります。店が機械での読み取りを断っているページ(robots.txt)は読みに行きません(`src/lib/robots.ts`)。
- **SNSでの表示**: 銘柄ページを貼ると、銘柄名・蔵元・評価・最新の感想の冒頭と画像がカードに出ます。検索エンジンには載せない設定のままです。
- **サーバーを抜けた人**: 次にログインし直すまでは投稿できてしまいます。すぐ止めたいときは、Supabase で `profiles` の該当行を削除してください。
- **通知**: 銘柄の登録時とレビューの投稿時に送ります。編集や削除では送りません。

## 開発の進め方

変更はブランチで作り、プルリクエストにします。CI が通ると自動で `main` にマージされ、Vercel が本番に反映します。

```bash
npm run check
```

プルリクエストを出す前に、手元で同じ検査(整形・lint・型・テスト・ビルド)をまとめて実行できます。

| コマンド            | 内容                                         |
| ------------------- | -------------------------------------------- |
| `npm run format`    | Prettier でコードを整形する                  |
| `npm test`          | テストを実行する(Vitest。`src/**/*.test.ts`) |
| `npm run lint`      | 書き方と、下の「構成の決まりごと」を確かめる |
| `npm run typecheck` | 型を検査する                                 |

### 構成の決まりごと

`app`(画面・Server Actions)→ `components`(部品)→ `lib`(データとロジック)の向きにだけ依存します。
次の点は lint で確かめていて、破るとCIが失敗します(定義は `eslint.config.mjs`)。

- `lib` は `app` や `components` を読み込まない。
- データベースに触れるのは `lib` と `src/app/actions.ts` だけ。画面と部品は `lib/data` か Server Actions を通す。
- Supabase のライブラリを直接使うのは `src/lib/supabase` と `src/proxy.ts` だけ。
- 行レベルセキュリティを無視する `createAdminClient` は、ログイン処理(`src/app/auth`)専用。
- 読み込みは `../` ではなく `@/…` で書く。

### 自動マージのしくみ

- `.github/workflows/ci.yml`: プルリクエストごとに整形の確認・lint・型の検査・テスト・ビルドを実行する。
- `.github/workflows/auto-merge.yml`: リポジトリの持ち主が出したプルリクエストに自動マージを予約する(外部からのものは対象外)。
- `main` のブランチ保護で CI の `check` を必須にしているため、通るまではマージされない。
- データベースの変更(`supabase/migrations/`)は自動では適用されない。マージ後に Supabase の SQL Editor で実行する。

### 依存関係の更新(Dependabot)

毎週月曜の朝に、Dependabot がライブラリと GitHub Actions の更新をプルリクエストで提案します。脆弱性の修正は、見つかり次第すぐに提案されます。

| 更新の種類                                   | 扱い                                                         |
| -------------------------------------------- | ------------------------------------------------------------ |
| パッチ・マイナー更新(互換性を保つ更新)       | CI が通れば自動でマージ                                      |
| メジャー更新                                 | 自動ではマージしない。変更点を確かめて手でマージ             |
| 0.x の版のマイナー更新(`@supabase/ssr` など) | 同上                                                         |
| GitHub Actions の更新                        | ライブラリと同じ(パッチ・マイナーは自動、メジャーは手で判断) |
| CI が失敗した更新                            | マージされずに残る                                           |

- 公開から7日たっていない版は提案されません(乗っ取られた版がすぐ入るのを避けるため)。脆弱性の修正は例外です。
- Node.js は `package.json` の `engines` で `24.x` を指定しています。CI と Vercel はこの指定に従い、24 系の最新を使います。次のメジャー(26 など)へ上げるときは、この値を手で変えます。
