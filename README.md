# Sake Memory

飲んだ日本酒とその感想を、Discordサーバーの仲間と残していくWebアプリです。
銘柄ごとにレビューと購入リンクがまとまり、新しい投稿はDiscordのチャンネルに通知されます。

- Next.js(App Router)/ Supabase(データベースとDiscordログイン)/ Vercel
- ログインできるのは、指定したDiscordサーバーのメンバーだけです。

## まず画面を見る

設定なしで起動すると、サンプルを表示する「デモ表示」になります(投稿は保存されません)。

```bash
npm install
npm run dev
```

## 本番用のセットアップ

### 1. Supabase

1. [Supabase](https://supabase.com/) でプロジェクトを作る。
2. SQL Editor に `supabase/migrations/0001_init.sql` の中身を貼り付けて実行する。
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

| 名前 | 内容 |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase のプロジェクトURL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key |
| `SUPABASE_SECRET_KEY` | Secret key(サーバー専用。公開しない) |
| `DISCORD_GUILD_ID` | ログインを許可するサーバーのID |
| `ADMIN_DISCORD_IDS` | 管理者のDiscordユーザーID(カンマ区切り) |
| `DISCORD_WEBHOOK_URL` | 通知先の Webhook URL(空なら通知しない) |
| `NEXT_PUBLIC_SITE_URL` | 通知に載せるリンクの基準URL |

## しくみのメモ

- **メンバーの確認**: ログイン直後に、Discordへ「このサーバーのメンバーか」を問い合わせます(`src/app/auth/callback/route.ts`)。
  確認できた人だけ `profiles` に行が作られ、データベースの行レベルセキュリティは、この行がある人にだけ読み書きを許します。
- **サーバーを抜けた人**: 次にログインし直すまでは使えてしまいます。すぐ止めたいときは、Supabase で `profiles` の該当行を削除してください。
- **権限**: 編集・削除は投稿した本人と管理者だけです。判定はデータベース側で行います。
- **通知**: 銘柄の登録時とレビューの投稿時に送ります。編集や削除では送りません。
