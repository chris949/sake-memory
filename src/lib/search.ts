/** 銘柄一覧の検索・絞り込み・並び替え。画面にもデータベースにも依存しない純粋な処理。 */

export const SORTS = {
  review: "レビューが新しい順",
  rating: "評価が高い順",
  added: "登録が新しい順",
} as const;

export type SakeSort = keyof typeof SORTS;

export type SakeQuery = {
  /** キーワード。空白で区切ると、すべてを含むものに絞る。 */
  q: string;
  /** 蔵元の名前(完全一致)。空なら絞り込まない。 */
  brewery: string;
  sort: SakeSort;
};

export type SearchableSake = {
  name: string;
  brewery: string | null;
  prefecture: string | null;
  created_at: string;
  avg_rating: number | null;
  review_count: number;
  latestReview: { created_at: string } | null;
  /** この銘柄に付いた感想の本文。キーワード検索の対象にする。 */
  reviewTexts: string[];
};

type RawParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

/** URLの ?q=…&brewery=…&sort=… を読む。知らない値は既定に戻す。 */
export function parseSakeQuery(params: RawParams): SakeQuery {
  const sort = first(params.sort);
  return {
    q: first(params.q).slice(0, 100),
    brewery: first(params.brewery).slice(0, 100),
    sort: sort in SORTS ? (sort as SakeSort) : "review",
  };
}

export function isFiltered(query: SakeQuery): boolean {
  return query.q !== "" || query.brewery !== "";
}

/**
 * 表記の揺れをならす。全角・半角、大文字・小文字、ひらがな・カタカナを同じものとして扱う。
 * (例:「ＫＩＤ」と「kid」、「うごのつき」と「ウゴノツキ」)
 */
export function normalizeText(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

function matches(sake: SearchableSake, terms: string[]): boolean {
  if (terms.length === 0) return true;
  const haystack = normalizeText(
    [sake.name, sake.brewery ?? "", sake.prefecture ?? "", ...sake.reviewTexts].join("\n"),
  );
  return terms.every((term) => haystack.includes(term));
}

const byNewest = (a: string | undefined, b: string | undefined) =>
  // 日付のないもの(レビューがまだない銘柄)は後ろへ
  (b ?? "").localeCompare(a ?? "");

const COMPARE: Record<SakeSort, (a: SearchableSake, b: SearchableSake) => number> = {
  review: (a, b) =>
    byNewest(a.latestReview?.created_at, b.latestReview?.created_at) ||
    byNewest(a.created_at, b.created_at),
  rating: (a, b) =>
    (b.avg_rating ?? -1) - (a.avg_rating ?? -1) ||
    b.review_count - a.review_count ||
    byNewest(a.latestReview?.created_at, b.latestReview?.created_at),
  added: (a, b) => byNewest(a.created_at, b.created_at),
};

export function filterAndSortSakes<T extends SearchableSake>(sakes: T[], query: SakeQuery): T[] {
  const terms = normalizeText(query.q).split(/\s+/).filter(Boolean);
  return sakes
    .filter(
      (sake) => (query.brewery === "" || sake.brewery === query.brewery) && matches(sake, terms),
    )
    .sort(COMPARE[query.sort]);
}

/** 絞り込みの選択肢にする蔵元の一覧。銘柄の多い順、同数なら名前順。 */
export function listBreweries(sakes: SearchableSake[]): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const sake of sakes) {
    if (sake.brewery) counts.set(sake.brewery, (counts.get(sake.brewery) ?? 0) + 1);
  }
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ja"));
}
