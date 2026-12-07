import type { Metadata } from "next";
import Link from "next/link";
import { NewSakeForm } from "@/components/NewSakeForm";

export const metadata: Metadata = { title: "銘柄を登録" };

export default function NewSakePage() {
  return (
    <div className="mx-auto max-w-xl">
      <Link href="/" className="back-link mb-3">
        銘柄一覧に戻る
      </Link>
      <h1 className="mb-8 text-3xl sm:text-4xl">銘柄を登録</h1>
      <NewSakeForm />
    </div>
  );
}
