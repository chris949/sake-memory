import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid flex-1 place-items-center px-4 py-16 text-center">
      <div>
        <h1 className="text-3xl">ページが見つかりません</h1>
        <p className="mt-2 text-sm text-ink-soft">
          削除されたか、URLが間違っている可能性があります。
        </p>
        <Link href="/" className="btn btn-primary mt-6">
          銘柄一覧へ
        </Link>
      </div>
    </main>
  );
}
