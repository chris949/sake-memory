import { Header } from "@/components/Header";
import { isSupabaseConfigured } from "@/lib/env";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Header />
      {!isSupabaseConfigured && (
        <p className="border-b border-line bg-surface-2 px-4 py-2 text-center text-xs text-ink-soft">
          デモ表示中（投稿は保存されません）
        </p>
      )}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-8 sm:px-6 sm:pt-12">
        {children}
      </main>
    </>
  );
}
