import "server-only";
import { cache } from "react";
import { requireUser } from "@/lib/auth";
import { DEMO_LINKS, DEMO_REVIEWS, DEMO_SAKES } from "@/lib/demo";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { PurchaseLink, Review, Sake, SakeDetail } from "@/lib/types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REVIEW_COLUMNS =
  "id, sake_id, user_id, rating, body, taste_x, taste_y, created_at, updated_at, author:profiles(id, display_name, avatar_url)";

export type SakeListItem = Sake & {
  latestReview: Review | null;
  /** この銘柄に付いた感想の本文(新しい順)。キーワード検索に使う。 */
  reviewTexts: string[];
};

/** 銘柄の一覧。ログインしていなくても読める。検索・絞り込み・並び替えは lib/search で行う。 */
export async function listSakes(): Promise<SakeListItem[]> {
  if (!isSupabaseConfigured) {
    return DEMO_SAKES.map((sake) => {
      const reviews = DEMO_REVIEWS.filter((r) => r.sake_id === sake.id).sort((a, b) =>
        b.created_at.localeCompare(a.created_at),
      );
      return {
        ...sake,
        latestReview: reviews[0] ?? null,
        reviewTexts: reviews.map((r) => r.body),
      };
    });
  }

  const supabase = await createClient();
  const [sakes, reviews] = await Promise.all([
    supabase
      .from("sake_summaries")
      .select("*")
      .order("last_activity_at", { ascending: false })
      .limit(300),
    supabase
      .from("reviews")
      .select(REVIEW_COLUMNS)
      .order("created_at", { ascending: false })
      .limit(2000),
  ]);
  if (sakes.error) throw new Error(sakes.error.message);
  if (reviews.error) throw new Error(reviews.error.message);

  // 新しい順に届くので、銘柄ごとの先頭が最新のレビューになる
  const reviewsBySake = new Map<string, Review[]>();
  for (const review of reviews.data as unknown as Review[]) {
    const list = reviewsBySake.get(review.sake_id);
    if (list) list.push(review);
    else reviewsBySake.set(review.sake_id, [review]);
  }
  return (sakes.data as Sake[]).map((sake) => {
    const list = reviewsBySake.get(sake.id) ?? [];
    return { ...sake, latestReview: list[0] ?? null, reviewTexts: list.map((r) => r.body) };
  });
}

/** 銘柄1件と、その購入リンク・レビュー。見つからなければ null。同じリクエスト内では1回だけ取得する。 */
export const getSakeDetail = cache(async (id: string): Promise<SakeDetail | null> => {
  if (!isSupabaseConfigured) {
    const sake = DEMO_SAKES.find((s) => s.id === id);
    if (!sake) return null;
    return {
      sake,
      links: DEMO_LINKS.filter((l) => l.sake_id === id),
      reviews: DEMO_REVIEWS.filter((r) => r.sake_id === id).sort((a, b) =>
        b.created_at.localeCompare(a.created_at),
      ),
    };
  }

  if (!UUID.test(id)) return null;
  const supabase = await createClient();
  const [sake, links, reviews] = await Promise.all([
    supabase.from("sake_summaries").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("purchase_links")
      .select("id, sake_id, url, title, created_by")
      .eq("sake_id", id)
      .order("created_at"),
    supabase
      .from("reviews")
      .select(REVIEW_COLUMNS)
      .eq("sake_id", id)
      .order("created_at", { ascending: false }),
  ]);
  if (sake.error) throw new Error(sake.error.message);
  if (!sake.data) return null;

  return {
    sake: sake.data as Sake,
    links: (links.data ?? []) as PurchaseLink[],
    reviews: (reviews.data ?? []) as unknown as Review[],
  };
});

export type SakeCandidate = Pick<Sake, "id" | "name" | "brewery">;

/** 名前の一部から登録済みの銘柄を探す。重複登録を防ぐための候補表示に使う。 */
export async function findSakesByName(query: string): Promise<SakeCandidate[]> {
  await requireUser();
  const keyword = query.trim();
  if (keyword.length < 2) return [];

  if (!isSupabaseConfigured) {
    return DEMO_SAKES.filter((s) => s.name.includes(keyword))
      .slice(0, 5)
      .map(({ id, name, brewery }) => ({ id, name, brewery }));
  }

  const supabase = await createClient();
  const pattern = `%${keyword.replace(/[\\%_]/g, "\\$&")}%`;
  const { data } = await supabase
    .from("sakes")
    .select("id, name, brewery")
    .ilike("name", pattern)
    .limit(5);
  return (data ?? []) as SakeCandidate[];
}
