import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { Avatar } from "@/components/Avatar";
import { Rating } from "@/components/Rating";
import { SakeImage } from "@/components/SakeImage";
import { getCurrentUser } from "@/lib/auth";
import { listSakes, type SakeListItem } from "@/lib/data";
import {
  SORTS,
  filterAndSortSakes,
  isFiltered,
  listBreweries,
  parseSakeQuery,
  type SakeQuery,
} from "@/lib/search";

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

/** キーワード・蔵元・並び順。URLに条件が残るので、絞り込んだ一覧をそのまま共有できる。 */
function SearchForm({
  query,
  breweries,
}: {
  query: SakeQuery;
  breweries: { name: string; count: number }[];
}) {
  return (
    <Form
      // 条件が変わったら入力欄も作り直して、URLの内容にそろえる
      key={JSON.stringify(query)}
      action="/"
      role="search"
      aria-label="銘柄を探す"
      className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-[1fr_15rem_13rem_auto] lg:items-end"
    >
      <div className="col-span-2 lg:col-span-1">
        <label htmlFor="search-q" className="label">
          キーワード
        </label>
        <input
          id="search-q"
          name="q"
          type="search"
          defaultValue={query.q}
          maxLength={100}
          placeholder="銘柄・蔵元・感想のことば"
          className="field"
        />
      </div>
      <div>
        <label htmlFor="search-brewery" className="label">
          蔵元
        </label>
        <select id="search-brewery" name="brewery" defaultValue={query.brewery} className="field">
          <option value="">すべての蔵元</option>
          {breweries.map((brewery) => (
            <option key={brewery.name} value={brewery.name}>
              {brewery.name}（{brewery.count}）
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="search-sort" className="label">
          並び順
        </label>
        <select id="search-sort" name="sort" defaultValue={query.sort} className="field">
          {Object.entries(SORTS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <button type="submit" className="btn btn-ghost col-span-2 lg:col-span-1">
        この条件で探す
      </button>
    </Form>
  );
}

async function SakeList({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const [all, user, params] = await Promise.all([listSakes(), getCurrentUser(), searchParams]);

  if (all.length === 0) {
    return (
      <div className="mt-10 max-w-md">
        <p className="font-label text-2xl">
          {user ? "最初の一本を残しましょう" : "まだ銘柄がありません"}
        </p>
        <p className="mt-2 text-sm text-ink-soft">
          {user
            ? "飲んだ日本酒を登録すると、ここに並びます。"
            : "メンバーが日本酒を登録すると、ここに並びます。"}
        </p>
        {user && (
          <Link href="/sakes/new" className="btn btn-primary mt-6">
            銘柄を登録
          </Link>
        )}
      </div>
    );
  }

  const query = parseSakeQuery(params);
  const sakes = filterAndSortSakes(all, query);
  const filtered = isFiltered(query);

  return (
    <>
      <SearchForm query={query} breweries={listBreweries(all)} />

      <p role="status" className="mt-6 flex flex-wrap items-center gap-x-4 text-sm text-ink-soft">
        <span>
          {sakes.length}銘柄{filtered && `（全${all.length}銘柄から絞り込み）`}
        </span>
        {filtered && (
          <Link
            href={query.sort === "review" ? "/" : `/?sort=${query.sort}`}
            className="text-action"
          >
            絞り込みをやめる
          </Link>
        )}
      </p>

      {sakes.length > 0 ? (
        <ul className="mt-3 grid border-t border-line lg:grid-cols-2 lg:gap-x-14">
          {sakes.map((sake) => (
            <SakeRow key={sake.id} sake={sake} />
          ))}
        </ul>
      ) : (
        <p className="mt-6 border-t border-line pt-6">
          条件に合う銘柄が見つかりませんでした。キーワードを短くするか、蔵元の指定を外してみてください。
        </p>
      )}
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

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <>
      <h1 className="text-3xl sm:text-4xl">銘柄一覧</h1>
      <Suspense fallback={<SakeListSkeleton />}>
        <SakeList searchParams={searchParams} />
      </Suspense>
    </>
  );
}
