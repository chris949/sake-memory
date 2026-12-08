import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EditSakeForm } from "@/components/EditSakeForm";
import { requireUser } from "@/lib/auth";
import { getSakeDetail } from "@/lib/data";

export const metadata: Metadata = { title: "銘柄の情報を直す" };

type Props = PageProps<"/sakes/[id]/edit">;

async function EditSake({ params }: Props) {
  const { id } = await params;
  const [user, detail] = await Promise.all([requireUser(), getSakeDetail(id)]);
  // 直せるのは登録した本人か管理者だけ(保存のときにデータベース側でも確かめる)
  if (!detail || !(user.is_admin || detail.sake.created_by === user.id)) notFound();

  const { sake } = detail;
  return (
    <>
      <Link href={`/sakes/${sake.id}`} className="back-link mb-3">
        {sake.name} に戻る
      </Link>
      <h1 className="mb-8 text-3xl sm:text-4xl">銘柄の情報を直す</h1>
      <EditSakeForm
        sake={{
          id: sake.id,
          name: sake.name,
          brewery: sake.brewery,
          prefecture: sake.prefecture,
          image_url: sake.image_url,
        }}
      />
    </>
  );
}

export default function EditSakePage(props: Props) {
  return (
    <div className="mx-auto max-w-xl">
      <Suspense
        fallback={
          <p role="status" className="text-sm text-ink-soft">
            読み込み中…
          </p>
        }
      >
        <EditSake {...props} />
      </Suspense>
    </div>
  );
}
