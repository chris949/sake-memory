import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { signInWithDiscord } from "@/app/actions";
import { Janome } from "@/components/Rating";
import { isSupabaseConfigured } from "@/lib/env";
import { safePath } from "@/lib/format";

export const metadata: Metadata = { title: "ログイン" };

const ERRORS: Record<string, string> = {
  not_member:
    "このDiscordアカウントは、対象のサーバーに参加していないためログインできません。参加しているアカウントでログインし直してください。",
  discord: "Discordでサーバーへの参加を確認できませんでした。時間をおいてもう一度お試しください。",
  auth: "ログインできませんでした。もう一度お試しください。",
};

async function LoginForm({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { error, next } = await searchParams;
  const message = typeof error === "string" ? ERRORS[error] : undefined;
  const destination = safePath(next);

  return (
    <>
      {message && (
        <p role="alert" className="error mt-6 rounded-md border border-alert px-4 py-3 text-left">
          {message}
        </p>
      )}
      {isSupabaseConfigured ? (
        <form action={signInWithDiscord} className="mt-8">
          <input type="hidden" name="next" value={destination} />
          <button className="btn btn-primary w-full">Discordでログイン</button>
          <p className="hint mt-3">
            投稿できるのはサーバーのメンバーだけです。読むだけなら、ログインは要りません。
          </p>
          <Link href="/" className="text-action mt-2 inline-flex">
            ログインせずに見る
          </Link>
        </form>
      ) : (
        <div className="mt-8">
          <Link href={destination} className="btn btn-primary w-full">
            デモ表示で見る
          </Link>
          <p className="hint mt-3">Supabaseが未設定のため、サンプルを表示します。</p>
        </div>
      )}
    </>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="grid flex-1 place-items-center px-4 py-12">
      <div className="w-full max-w-sm text-center">
        <div className="flex justify-center">
          <Janome size={152} />
        </div>
        <h1 className="mt-8 text-4xl">Sake Memory</h1>
        <p className="mt-3 text-sm text-ink-soft">
          飲んだ一本と、その感想を。
          <br />
          仲間と残していく日本酒の手帖です。
        </p>
        <Suspense>
          <LoginForm searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
