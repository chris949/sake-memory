import Link from "next/link";
import { Suspense } from "react";
import { Avatar } from "@/components/Avatar";
import { Rating } from "@/components/Rating";
import { SakeImage } from "@/components/SakeImage";
import { listSakes, type SakeListItem } from "@/lib/data";

function SakeRow({ sake }: { sake: SakeListItem }) {
  const review = sake.latestReview;
  return (
    <li className="border-b border-line">
      <Link href={`/sakes/${sake.id}`} className="group flex gap-4 rounded py-5 sm:gap-5">
        <SakeImage
          name={sake.name}
          url={sake.image_url}
          alt=""
          className="h-32 w-24 shrink-0 rounded-sm border border-line"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div>
            <h2 className="text-xl decoration-1 underline-offset-4 group-hover:underline sm:text-[1.375rem]">
              {sake.name}
            </h2>
            {(sake.brewery || sake.prefecture) && (
              <p className="flex flex-wrap gap-x-3 text-[0.8125rem] text-ink-soft">
                {sake.brewery && <span>{sake.brewery}</span>}
                {sake.prefecture && <span>{sake.prefecture}</span>}
              </p>
            )}
          </div>

          {sake.avg_rating !== null ? (
            <p className="flex items-center gap-2 text-sm">
              <Rating value={sake.avg_rating} size={16} />
              <span className="font-bold tabular-nums" aria-hidden>
                {sake.avg_rating.toFixed(1)}
              </span>
              <span className="text-[0.8125rem] text-ink-soft">レビュー{sake.review_count}件</span>
            </p>
          ) : (
            <p className="text-[0.8125rem] text-ink-soft">レビューはまだありません</p>
          )}

          {review && (
            <p className="mt-auto flex items-start gap-2 text-[0.8125rem] leading-relaxed text-ink-soft">
              <Avatar name={review.author.display_name} url={review.author.avatar_url} size={22} />
              <span className="sr-only">{review.author.display_name}さんの感想：</span>
              <span className="line-clamp-2">{review.body}</span>
            </p>
          )}
        </div>
      </Link>
    </li>
  );
}

async function SakeList() {
  const sakes = await listSakes();

  if (sakes.length === 0) {
    return (
      <div className="mt-10 max-w-md">
        <p className="font-label text-2xl">最初の一本を残しましょう</p>
        <p className="mt-2 text-sm text-ink-soft">
          飲んだ日本酒を登録すると、ここに並びます。
        </p>
        <Link href="/sakes/new" className="btn btn-primary mt-6">
          銘柄を登録
        </Link>
      </div>
    );
  }

  return (
    <>
      <p className="text-sm text-ink-soft">{sakes.length}銘柄</p>
      <ul className="mt-3 grid border-t border-line lg:grid-cols-2 lg:gap-x-14">
        {sakes.map((sake) => (
          <SakeRow key={sake.id} sake={sake} />
        ))}
      </ul>
    </>
  );
}

function SakeListSkeleton() {
  return (
    <>
      <p role="status" className="sr-only">
        読み込み中
      </p>
      <ul aria-hidden className="mt-9 grid border-t border-line lg:grid-cols-2 lg:gap-x-14">
        {[0, 1, 2, 3].map((i) => (
          <li key={i} className="flex gap-4 border-b border-line py-5">
            <div className="skeleton h-32 w-24 shrink-0" />
            <div className="flex flex-1 flex-col gap-3 pt-1">
              <div className="skeleton h-6 w-3/4" />
              <div className="skeleton h-3 w-1/3" />
              <div className="skeleton h-4 w-1/2" />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function HomePage() {
  return (
    <>
      <h1 className="text-3xl sm:text-4xl">銘柄一覧</h1>
      <Suspense fallback={<SakeListSkeleton />}>
        <SakeList />
      </Suspense>
    </>
  );
}
