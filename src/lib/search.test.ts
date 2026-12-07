import { describe, expect, it } from "vitest";
import {
  filterAndSortSakes,
  isFiltered,
  listBreweries,
  normalizeText,
  parseSakeQuery,
  type SakeQuery,
  type SearchableSake,
} from "@/lib/search";

function sake(name: string, extra: Partial<SearchableSake> = {}): SearchableSake {
  return {
    name,
    brewery: null,
    prefecture: null,
    created_at: "2026-01-01T00:00:00Z",
    avg_rating: null,
    review_count: 0,
    latestReview: null,
    reviewTexts: [],
    ...extra,
  };
}

const all: SakeQuery = { q: "", brewery: "", sort: "review" };
const names = (sakes: SearchableSake[]) => sakes.map((s) => s.name);

describe("parseSakeQuery", () => {
  it("URLの値を読む", () => {
    expect(parseSakeQuery({ q: " 雨後の月 ", brewery: "相原酒造", sort: "rating" })).toEqual({
      q: "雨後の月",
      brewery: "相原酒造",
      sort: "rating",
    });
  });

  it("値がない・知らない並び順のときは既定にする", () => {
    expect(parseSakeQuery({ sort: "drop table" })).toEqual(all);
    expect(parseSakeQuery({ q: ["a", "b"] }).q).toBe("a");
  });

  it("絞り込んでいるかどうかを判定する(並び順だけなら絞り込みではない)", () => {
    expect(isFiltered({ ...all, sort: "rating" })).toBe(false);
    expect(isFiltered({ ...all, q: "生" })).toBe(true);
    expect(isFiltered({ ...all, brewery: "相原酒造" })).toBe(true);
  });
});

describe("normalizeText", () => {
  it("全角・半角、大文字・小文字、ひらがな・カタカナをそろえる", () => {
    expect(normalizeText("ＫＩＤ")).toBe("kid");
    expect(normalizeText("ウゴノツキ")).toBe(normalizeText("うごのつき"));
    expect(normalizeText("ｱｲﾘｽ")).toBe(normalizeText("あいりす"));
  });
});

describe("filterAndSortSakes", () => {
  const sakes = [
    sake("雨後の月 純米大吟醸", { brewery: "相原酒造", prefecture: "広島県" }),
    sake("うごのつき 涼風", { brewery: "相原酒造", reviewTexts: ["夏バテしててもいけそう"] }),
    sake("紀土 KID 純米吟醸", { brewery: "平和酒造", reviewTexts: ["この値段でこの味はすごい"] }),
  ];

  it("銘柄名・蔵元・都道府県・感想のどれかにキーワードがあれば残す", () => {
    expect(names(filterAndSortSakes(sakes, { ...all, q: "涼風" }))).toEqual(["うごのつき 涼風"]);
    expect(names(filterAndSortSakes(sakes, { ...all, q: "平和" }))).toEqual(["紀土 KID 純米吟醸"]);
    expect(names(filterAndSortSakes(sakes, { ...all, q: "広島" }))).toEqual([
      "雨後の月 純米大吟醸",
    ]);
    expect(names(filterAndSortSakes(sakes, { ...all, q: "夏バテ" }))).toEqual(["うごのつき 涼風"]);
  });

  it("表記が違っても見つかる", () => {
    expect(names(filterAndSortSakes(sakes, { ...all, q: "kid" }))).toEqual(["紀土 KID 純米吟醸"]);
    expect(names(filterAndSortSakes(sakes, { ...all, q: "ウゴノツキ" }))).toEqual([
      "うごのつき 涼風",
    ]);
  });

  it("空白で区切ったキーワードは、すべてを含むものに絞る", () => {
    expect(names(filterAndSortSakes(sakes, { ...all, q: "相原　涼風" }))).toEqual([
      "うごのつき 涼風",
    ]);
    expect(filterAndSortSakes(sakes, { ...all, q: "相原 紀土" })).toEqual([]);
  });

  it("蔵元で絞り込む。キーワードと組み合わせられる", () => {
    expect(filterAndSortSakes(sakes, { ...all, brewery: "相原酒造" })).toHaveLength(2);
    expect(names(filterAndSortSakes(sakes, { ...all, brewery: "相原酒造", q: "大吟醸" }))).toEqual([
      "雨後の月 純米大吟醸",
    ]);
  });

  it("レビューが新しい順。レビューのない銘柄は後ろで、登録の新しい順", () => {
    const list = [
      sake("レビューなし・古い", { created_at: "2026-01-01T00:00:00Z" }),
      sake("レビュー古い", { latestReview: { created_at: "2026-02-01T00:00:00Z" } }),
      sake("レビューなし・新しい", { created_at: "2026-12-01T00:00:00Z" }),
      sake("レビュー新しい", { latestReview: { created_at: "2026-03-01T00:00:00Z" } }),
    ];
    expect(names(filterAndSortSakes(list, all))).toEqual([
      "レビュー新しい",
      "レビュー古い",
      "レビューなし・新しい",
      "レビューなし・古い",
    ]);
  });

  it("評価が高い順。同じ評価ならレビューの多い順、評価のない銘柄は後ろ", () => {
    const list = [
      sake("評価なし"),
      sake("4.0", { avg_rating: 4, review_count: 1 }),
      sake("5.0・1件", { avg_rating: 5, review_count: 1 }),
      sake("5.0・3件", { avg_rating: 5, review_count: 3 }),
    ];
    expect(names(filterAndSortSakes(list, { ...all, sort: "rating" }))).toEqual([
      "5.0・3件",
      "5.0・1件",
      "4.0",
      "評価なし",
    ]);
  });

  it("登録が新しい順", () => {
    const list = [
      sake("古い", { created_at: "2026-01-01T00:00:00Z" }),
      sake("新しい", { created_at: "2026-06-01T00:00:00Z" }),
    ];
    expect(names(filterAndSortSakes(list, { ...all, sort: "added" }))).toEqual(["新しい", "古い"]);
  });

  it("元の配列は並べ替えない", () => {
    const list = [sake("a", { avg_rating: 1 }), sake("b", { avg_rating: 5 })];
    filterAndSortSakes(list, { ...all, sort: "rating" });
    expect(names(list)).toEqual(["a", "b"]);
  });
});

describe("listBreweries", () => {
  it("銘柄の多い順に並べ、蔵元のない銘柄は数えない", () => {
    const list = [
      sake("a", { brewery: "平和酒造" }),
      sake("b", { brewery: "相原酒造" }),
      sake("c", { brewery: "相原酒造" }),
      sake("d"),
    ];
    expect(listBreweries(list)).toEqual([
      { name: "相原酒造", count: 2 },
      { name: "平和酒造", count: 1 },
    ]);
  });
});
