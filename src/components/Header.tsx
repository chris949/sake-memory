import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/app/actions";
import { Avatar } from "@/components/Avatar";
import { MenuDetails } from "@/components/MenuDetails";
import { Janome } from "@/components/Rating";
import { getCurrentUser } from "@/lib/auth";
import { isPublicView } from "@/lib/site";

/**
 * 右上の操作。ゲストにはログインだけを、メンバーには銘柄の登録と自分のメニューを出す。
 * 公開用のアドレスでは何も出さない。
 */
async function HeaderActions() {
  const [user, publicView] = await Promise.all([getCurrentUser(), isPublicView()]);
  if (publicView) return null;
  if (!user) {
    return (
      <Link href="/login" className="btn btn-ghost px-3.5 sm:px-[1.1rem]">
        ログイン
      </Link>
    );
  }
  return (
    <>
      <Link href="/sakes/new" className="btn btn-primary px-3.5 sm:px-[1.1rem]">
        銘柄を登録
      </Link>
      <MenuDetails
        summary={
          <summary
            aria-label={`${user.display_name} のメニュー`}
            className="grid size-11 cursor-pointer list-none place-items-center rounded-full [&::-webkit-details-marker]:hidden"
          >
            <Avatar name={user.display_name} url={user.avatar_url} size={36} />
          </summary>
        }
      >
        <div className="absolute right-0 top-full z-20 mt-1 w-52 rounded-md border border-line bg-surface p-1.5 shadow-lg">
          <p className="truncate px-3 py-2 text-sm font-bold">{user.display_name}</p>
          <Link
            href="/profile"
            className="flex min-h-11 w-full items-center rounded px-3 text-sm hover:bg-surface-2"
          >
            プロフィール
          </Link>
          <form action={signOut}>
            <button className="flex min-h-11 w-full items-center rounded px-3 text-left text-sm hover:bg-surface-2">
              ログアウト
            </button>
          </form>
        </div>
      </MenuDetails>
    </>
  );
}

export function Header() {
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-paper">
      <nav
        aria-label="メイン"
        className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-6"
      >
        <Link
          href="/"
          aria-label="Sake Memory 銘柄一覧"
          className="flex min-h-11 shrink-0 items-center gap-2 rounded"
        >
          <Janome size={30} />
          <span className="whitespace-nowrap font-label text-lg sm:text-xl">Sake Memory</span>
        </Link>
        <div className="flex items-center gap-2">
          <Suspense fallback={<span className="skeleton block size-9 rounded-full" />}>
            <HeaderActions />
          </Suspense>
        </div>
      </nav>
    </header>
  );
}
