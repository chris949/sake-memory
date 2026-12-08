import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deleteLink, deleteSake } from "@/app/actions";
import { AddLinkForm } from "@/components/AddLinkForm";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Rating } from "@/components/Rating";
import { ReviewCard } from "@/components/ReviewCard";
import { ReviewForm } from "@/components/ReviewForm";
import { SakeImage } from "@/components/SakeImage";
import { TasteChart } from "@/components/TasteChart";
import { getCurrentUser } from "@/lib/auth";
import { imageCredit } from "@/lib/credit";
import { getSakeDetail } from "@/lib/data";
import { supabaseUrl } from "@/lib/env";
import { linkLabel } from "@/lib/format";
import { parsePublicUrl } from "@/lib/ogp";
import { isPublicView } from "@/lib/site";
import { averageTaste, describeTaste, parseTaste } from "@/lib/taste";

type Props = PageProps<"/sakes/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const detail = await getSakeDetail(id);
  if (!detail) return { title: "銘柄" };

  // SNSなどに貼られたときのカードに、銘柄・蔵元・評価と画像を出す
  const { sake, reviews } = detail;
  const facts = [
    [sake.brewery, sake.prefecture].filter(Boolean).join(" "),
    sake.avg_rating !== null ? `評価 ${sake.avg_rating.toFixed(1)}(${sake.review_count}件)` : "",
  ].filter(Boolean);
  const quote = reviews[0] ? `「${Array.from(reviews[0].body).slice(0, 70).join("")}」` : "";
  const description = [facts.join("・"), quote].filter(Boolean).join(" ") || undefined;

  return {
    title: sake.name,
    description,
    openGraph: {
      type: "article",
      siteName: "Sake Memory",
      title: sake.name,
      description,
      ...(sake.image_url ? { images: [{ url: sake.image_url, alt: sake.name }] } : {}),
    },
    twitter: { card: "summary", title: sake.name, description },
  };
}

const UNSAVED: Record<string, string> = {
  review: "レビュー",
  link: "購入リンク",
};

async function SakeDetail({ params, searchParams }: Props) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const [user, detail, publicView] = await Promise.all([
    getCurrentUser(),
    getSakeDetail(id),
    isPublicView(),
  ]);
  if (!detail) notFound();

  const { sake, links, reviews } = detail;
  // ログインしていない人(ゲスト)は読むだけ。投稿の入口はログイン画面へ案内する
  const canManage = user !== null && (user.is_admin || sake.created_by === user.id);
  // レビューで置かれた味わいの位置を集める(置いていないレビューは数えない)
  const tastes = reviews.flatMap((review) => parseTaste(review.taste_x, review.taste_y) ?? []);
  const tasteAverage = averageTaste(tastes);
  // 販売店の画像には、出どころの店を添える(メンバーが上げた写真には付けない)
  const credit = imageCredit(sake.image_url, links, supabaseUrl ? `${supabaseUrl}/storage/` : "");
  const loginHref = `/login?next=${encodeURIComponent(`/sakes/${sake.id}#write`)}`;

  // 登録画面から「すでに登録済みの銘柄」へ移ってきたとき、貼ってあったURLを引き継ぐ
  const carriedUrl =
    typeof query.link === "string" ? parsePublicUrl(query.link)?.toString() : undefined;
  // 銘柄は登録できたが、一緒に送ったレビューやリンクを保存できなかったとき
  const unsaved =
    typeof query.unsaved === "string"
      ? query.unsaved
          .split(",")
          .map((key) => UNSAVED[key])
          .filter(Boolean)
      : [];

  return (
    <>
      {unsaved.length > 0 && (
        <p role="alert" className="error mb-6 rounded-md border border-alert px-4 py-3">
          銘柄は登録しましたが、{unsaved.join("と")}
          を保存できませんでした。このページからもう一度追加してください。
        </p>
      )}

      {/* 何のお酒かが、まず目に入るように */}
      <header className="flex gap-5 sm:gap-8">
        <figure className="w-32 shrink-0 sm:w-48">
          <SakeImage
            name={sake.name}
            url={sake.image_url}
            alt=""
            className="h-44 w-full rounded-sm border border-line sm:h-64"
          />
          {credit && (
            <figcaption className="mt-1.5 text-xs leading-snug text-ink-soft">
              画像:{" "}
              <a
                href={credit.url}
                target="_blank"
                rel="noopener"
                className="underline underline-offset-2"
              >
                {linkLabel(credit.url, credit.title)}
              </a>
            </figcaption>
          )}
        </figure>
        <div className="flex min-w-0 flex-col justify-center gap-2">
          <h1 className="text-[1.75rem] sm:text-5xl">{sake.name}</h1>
          {(sake.brewery || sake.prefecture) && (
            <p className="flex flex-wrap gap-x-3 text-sm text-ink-soft">
              {sake.brewery && <span>{sake.brewery}</span>}
              {sake.prefecture && <span>{sake.prefecture}</span>}
            </p>
          )}
          {sake.avg_rating !== null && (
            <p className="flex flex-wrap items-center gap-x-2">
              <Rating value={sake.avg_rating} size={20} />
              <span className="text-lg font-bold tabular-nums" aria-hidden>
                {sake.avg_rating.toFixed(1)}
              </span>
              <span className="text-sm text-ink-soft">レビュー{sake.review_count}件</span>
            </p>
          )}
          {canManage && (
            <Link
              href={`/sakes/${sake.id}/edit`}
              className="self-start text-sm text-gosu underline underline-offset-4"
            >
              銘柄の情報を直す
            </Link>
          )}
          {user ? (
            <a href="#write" className="btn btn-primary mt-2 self-start">
              レビューを書く
            </a>
          ) : (
            // 公開用のアドレスは読むだけなので、投稿の入口は出さない
            !publicView && (
              <Link href={loginHref} className="btn btn-primary mt-2 self-start">
                ログインしてレビューを書く
              </Link>
            )
          )}
        </div>
      </header>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_19rem] lg:grid-rows-[auto_1fr] lg:gap-x-14">
        {/* スマホではレビューより先に見せる。広い画面では右の列 */}
        <section aria-labelledby="buy" className="lg:col-start-2 lg:row-start-1">
          <h2 id="buy" className="text-xl">
            買えるところ
          </h2>
          {links.length > 0 ? (
            <ul className="mt-3 flex flex-col gap-2">
              {links.map((link) => (
                <li key={link.id} className="flex items-center gap-1">
                  <a
                    href={link.url}
                    target="_blank"
                    // 店の側で「このサイトから来た」と分かるように、参照元は隠さない
                    rel="noopener"
                    className="btn btn-ghost min-w-0 flex-1 justify-between"
                  >
                    <span className="truncate leading-normal">
                      {linkLabel(link.url, link.title)}
                    </span>
                    <svg
                      viewBox="0 0 16 16"
                      className="size-4 shrink-0"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden
                    >
                      <path d="M6 3H3v10h10v-3M9 3h4v4M13 3L7.5 8.5" />
                    </svg>
                    <span className="sr-only">（新しいタブで開きます）</span>
                  </a>
                  {user && (user.is_admin || link.created_by === user.id) && (
                    <form action={deleteLink}>
                      <input type="hidden" name="link_id" value={link.id} />
                      <input type="hidden" name="sake_id" value={sake.id} />
                      <ConfirmButton
                        message="この購入リンクを削除しますか？"
                        className="grid size-11 place-items-center rounded-full text-ink-soft hover:bg-surface-2 hover:text-alert"
                      >
                        <svg
                          viewBox="0 0 16 16"
                          className="size-4"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          aria-hidden
                        >
                          <path d="M4 4l8 8M12 4l-8 8" />
                        </svg>
                        <span className="sr-only">{linkLabel(link.url, link.title)} を削除</span>
                      </ConfirmButton>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-ink-soft">購入リンクはまだありません。</p>
          )}
          {user && (
            <div className="mt-1">
              <AddLinkForm sakeId={sake.id} defaultUrl={carriedUrl} />
            </div>
          )}
        </section>

        {tasteAverage && (
          <section aria-labelledby="taste" className="lg:col-start-2 lg:row-start-2">
            <h2 id="taste" className="text-xl">
              みんなの味わい
              <span className="ml-3 font-sans text-sm text-ink-soft">{tastes.length}件</span>
            </h2>
            <p className="mt-2 text-sm">
              平均は<span className="font-bold">「{describeTaste(tasteAverage)}」</span>
              <span className="text-ink-soft">(二重丸が平均、薄い点が各レビュー)</span>
            </p>
            <TasteChart points={tastes} average={tasteAverage} className="mt-3 max-w-72" />
          </section>
        )}

        <div className="lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <section aria-labelledby="reviews">
            <h2 id="reviews" className="text-xl">
              みんなのレビュー
              <span className="ml-3 font-sans text-sm text-ink-soft">{reviews.length}件</span>
            </h2>
            {reviews.length > 0 ? (
              <ul className="mt-2 border-t border-line">
                {reviews.map((review) => (
                  <ReviewCard
                    key={review.id}
                    review={review}
                    canEdit={user !== null && (user.is_admin || review.user_id === user.id)}
                  />
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-ink-soft">
                レビューはまだありません。{user && "最初の感想を書いてみませんか。"}
              </p>
            )}
          </section>

          {!publicView && (
            <section
              id="write"
              aria-labelledby="write-heading"
              className="mt-10 rounded-md border border-line bg-surface p-4 sm:p-6"
            >
              <h2 id="write-heading" className="mb-4 text-xl">
                レビューを書く
              </h2>
              {user ? (
                <ReviewForm sakeId={sake.id} />
              ) : (
                <>
                  <p className="text-sm text-ink-soft">
                    レビューを書けるのは、サーバーのメンバーです。Discordでログインすると投稿できます。
                  </p>
                  <Link href={loginHref} className="btn btn-primary mt-4">
                    ログインしてレビューを書く
                  </Link>
                </>
              )}
            </section>
          )}

          {canManage && (
            <form action={deleteSake} className="mt-8 flex justify-end">
              <input type="hidden" name="sake_id" value={sake.id} />
              <ConfirmButton
                message={`「${sake.name}」を削除しますか？ レビューと購入リンクもすべて消え、元に戻せません。`}
                className="text-action hover:text-alert"
              >
                この銘柄を削除
              </ConfirmButton>
            </form>
          )}
        </div>
      </div>
    </>
  );
}

function DetailSkeleton() {
  return (
    <>
      <p role="status" className="sr-only">
        読み込み中
      </p>
      <div aria-hidden className="flex gap-5 sm:gap-8">
        <div className="skeleton h-44 w-32 shrink-0 sm:h-64 sm:w-48" />
        <div className="flex flex-1 flex-col justify-center gap-3">
          <div className="skeleton h-9 w-3/4" />
          <div className="skeleton h-4 w-1/3" />
          <div className="skeleton h-5 w-1/2" />
        </div>
      </div>
    </>
  );
}

export default function SakePage(props: Props) {
  return (
    <>
      <Link href="/" className="back-link mb-3">
        銘柄一覧に戻る
      </Link>
      <Suspense fallback={<DetailSkeleton />}>
        <SakeDetail {...props} />
      </Suspense>
    </>
  );
}
