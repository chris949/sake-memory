import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Avatar } from "@/components/Avatar";
import { ProfileForm } from "@/components/ProfileForm";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "プロフィール" };

async function ProfileSettings() {
  const user = await requireUser();
  return (
    <>
      <div className="mb-8 flex items-center gap-3 border-y border-line py-4">
        <Avatar name={user.display_name} url={user.avatar_url} size={48} />
        <div className="min-w-0">
          <p className="text-xs text-ink-soft">いまの表示</p>
          <p className="truncate font-bold">{user.display_name}</p>
        </div>
      </div>
      <ProfileForm profile={user} />
    </>
  );
}

export default function ProfilePage() {
  return (
    <div className="mx-auto max-w-xl">
      <Link href="/" className="back-link mb-3">
        銘柄一覧に戻る
      </Link>
      <h1 className="text-3xl sm:text-4xl">プロフィール</h1>
      <p className="mb-8 mt-3 text-sm text-ink-soft">
        レビューに添える名前とアイコンを決められます。ログインしていない人にも見える内容です。
      </p>
      <Suspense
        fallback={
          <p role="status" className="text-sm text-ink-soft">
            読み込み中
          </p>
        }
      >
        <ProfileSettings />
      </Suspense>
    </div>
  );
}
