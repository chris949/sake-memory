import { beforeEach, describe, expect, it, vi } from "vitest";
import { brandKey, matchBrand, type BrandEntry } from "@/lib/sakenowa";

const ENTRIES: BrandEntry[] = [
  { key: brandKey("雨後の月"), brewery: "相原酒造", prefecture: "広島県" },
  { key: brandKey("仙禽"), brewery: "せんきん", prefecture: "栃木県" },
  { key: brandKey("写楽"), brewery: "宮泉銘醸", prefecture: "福島県" },
  { key: brandKey("紀土"), brewery: "平和酒造", prefecture: "和歌山県" },
  { key: brandKey("紀土 KID"), brewery: "平和酒造(長い方)", prefecture: "和歌山県" },
];

describe("brandKey", () => {
  it("全角・半角、大文字・小文字、空白の違いをならす", () => {
    expect(brandKey("ＫＩＤ　純米")).toBe(brandKey("kid 純米"));
  });

  it("先頭の飾りを落とす", () => {
    expect(brandKey("◇仙禽　モダン")).toBe(brandKey("仙禽モダン"));
    expect(brandKey("【限定】雨後の月")).toBe(brandKey("雨後の月"));
  });

  it("旧字体を新字体に寄せる", () => {
    expect(brandKey("冩樂")).toBe(brandKey("写楽"));
  });
});

describe("matchBrand", () => {
  it("商品名の先頭が銘柄名と一致すれば引ける", () => {
    expect(matchBrand(ENTRIES, "雨後の月 純米大吟醸 八反 ひやおろし")?.brewery).toBe("相原酒造");
    expect(matchBrand(ENTRIES, "◇仙禽　モダン　伍式(発泡貴醸酒)　720ml")?.brewery).toBe("せんきん");
    expect(matchBrand(ENTRIES, "冩樂 純米 火入 720ml")?.brewery).toBe("宮泉銘醸");
  });

  it("複数に一致するときは、長く一致した銘柄を採る", () => {
    expect(matchBrand(ENTRIES, "紀土 KID 純米大吟醸")?.brewery).toBe("平和酒造(長い方)");
    expect(matchBrand(ENTRIES, "紀土 純米酒")?.brewery).toBe("平和酒造");
  });

  it("途中に銘柄名が出てくるだけでは一致させない", () => {
    expect(matchBrand(ENTRIES, "純米 雨後の月")).toBeNull();
  });

  it("知らない銘柄は null", () => {
    expect(matchBrand(ENTRIES, "もえ姫")).toBeNull();
  });
});

describe("lookupBrewery", () => {
  const DATA: Record<string, unknown> = {
    brands: {
      brands: [
        { id: 1, name: "雨後の月", breweryId: 10 },
        { id: 2, name: "蔵元なし", breweryId: 0 },
        { id: 3, name: "泉", breweryId: 11 },
        { id: 4, name: "海外の酒", breweryId: 12 },
      ],
    },
    breweries: {
      breweries: [
        { id: 10, name: "相原酒造", areaId: 34 },
        { id: 11, name: "一文字酒造", areaId: 34 },
        { id: 12, name: "海外酒造", areaId: 99 },
      ],
    },
    areas: {
      areas: [
        { id: 34, name: "広島県" },
        { id: 99, name: "その他" },
      ],
    },
  };

  function stubApi(ok = true) {
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      if (!ok) return new Response("error", { status: 500 });
      const key = String(input).split("/").pop() ?? "";
      return Response.json(DATA[key]);
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  // 一覧を覚える仕組みがあるので、テストごとに読み込み直す
  async function load() {
    vi.resetModules();
    return (await import("@/lib/sakenowa")).lookupBrewery;
  }

  beforeEach(() => {
    vi.useRealTimers();
  });

  it("銘柄名から蔵元と都道府県を返す", async () => {
    stubApi();
    const lookupBrewery = await load();
    expect(await lookupBrewery("雨後の月 涼風")).toEqual({
      brewery: "相原酒造",
      prefecture: "広島県",
      source: "sakenowa",
    });
  });

  it("一覧は覚えておき、2回目は取りに行かない", async () => {
    const fetchMock = stubApi();
    const lookupBrewery = await load();
    await lookupBrewery("雨後の月");
    await lookupBrewery("雨後の月 純米");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("蔵元の分からない銘柄や、1文字の銘柄は使わない", async () => {
    stubApi();
    const lookupBrewery = await load();
    expect(await lookupBrewery("蔵元なし 純米")).toBeNull();
    expect(await lookupBrewery("泉川 純米")).toBeNull();
  });

  it("都道府県の一覧にない地域は、都道府県を空にする", async () => {
    stubApi();
    const lookupBrewery = await load();
    expect(await lookupBrewery("海外の酒")).toEqual({
      brewery: "海外酒造",
      prefecture: null,
      source: "sakenowa",
    });
  });

  it("取得に失敗したら null を返し、次は取り直す", async () => {
    stubApi(false);
    const lookupBrewery = await load();
    expect(await lookupBrewery("雨後の月")).toBeNull();
    stubApi();
    expect((await lookupBrewery("雨後の月"))?.brewery).toBe("相原酒造");
  });

  it("短すぎる名前では取りに行かない", async () => {
    const fetchMock = stubApi();
    const lookupBrewery = await load();
    expect(await lookupBrewery(" a ")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
