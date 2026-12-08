import { describe, expect, it } from "vitest";
import { imageCredit } from "@/lib/credit";
import type { PurchaseLink } from "@/lib/types";

const link = (id: string, url: string): PurchaseLink => ({
  id,
  sake_id: "s1",
  url,
  title: null,
  created_by: "u1",
});
const UPLOADS = "https://abc.supabase.co/storage/";

describe("imageCredit", () => {
  const shopA = link("a", "https://www.shop-a.co.jp/products/1");
  const shopB = link("b", "https://shop-b.com/items/2");

  it("画像と同じサイトの購入リンクを出典にする", () => {
    expect(imageCredit("https://img.shop-b.com/p/2.jpg", [shopA, shopB], UPLOADS)).toBe(shopB);
    expect(imageCredit("https://cdn.shop-a.co.jp/1.jpg", [shopA, shopB], UPLOADS)).toBe(shopA);
  });

  it("画像が別のサーバーにあっても、購入リンクが1件だけならそれを出典にする", () => {
    expect(imageCredit("https://cdn.example.net/1.jpg", [shopA], UPLOADS)).toBe(shopA);
  });

  it("購入リンクが複数あって判断できないときは、出典を付けない", () => {
    expect(imageCredit("https://cdn.example.net/1.jpg", [shopA, shopB], UPLOADS)).toBeNull();
  });

  it("メンバーが上げた写真や、画像なしには出典を付けない", () => {
    expect(
      imageCredit(`${UPLOADS}v1/object/public/sake-images/u/1.jpg`, [shopA], UPLOADS),
    ).toBeNull();
    expect(imageCredit(null, [shopA], UPLOADS)).toBeNull();
    expect(imageCredit("https://cdn.example.net/1.jpg", [], UPLOADS)).toBeNull();
  });

  it("co.jp のような2段のドメインを、別の店と取り違えない", () => {
    const other = link("c", "https://other.co.jp/1");
    expect(imageCredit("https://img.shop-a.co.jp/1.jpg", [other, shopA], UPLOADS)).toBe(shopA);
  });
});
