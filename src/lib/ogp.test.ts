import { describe, expect, it, vi } from "vitest";
import { extractBrewery, extractImages, fetchLinkPreview, parsePublicUrl } from "@/lib/ogp";

function htmlResponse(
  body: string | Uint8Array<ArrayBuffer>,
  contentType = "text/html; charset=utf-8",
) {
  return new Response(body, { headers: { "content-type": contentType } });
}

function stubFetch(response: Response | Error, robotsTxt?: string) {
  const fetchMock = vi.fn<typeof fetch>(async (input) => {
    // ページの前に robots.txt を確かめに行く。指定がなければ「置いていない」ことにする
    if (String(input).endsWith("/robots.txt")) {
      return new Response(robotsTxt ?? "", { status: robotsTxt === undefined ? 404 : 200 });
    }
    if (response instanceof Error) throw response;
    return response;
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("parsePublicUrl", () => {
  it("公開されている http(s) のURLは通す", () => {
    expect(parsePublicUrl("  https://example.com/item?id=1  ")?.href).toBe(
      "https://example.com/item?id=1",
    );
    expect(parsePublicUrl("http://shop.example.co.jp/")?.hostname).toBe("shop.example.co.jp");
  });

  it.each([
    ["URLではない文字", "日本酒"],
    ["http(s) 以外", "javascript:alert(1)"],
    ["ファイル", "file:///etc/passwd"],
    ["localhost", "http://localhost:3000/"],
    ["IPv4アドレス", "http://127.0.0.1/"],
    ["クラウドの内部アドレス", "http://169.254.169.254/latest/meta-data"],
    ["IPv6アドレス", "http://[::1]/"],
    ["ドットのないホスト名", "http://intranet/"],
    [".local", "http://printer.local/"],
    [".internal", "http://db.internal/"],
  ])("%s は受け付けない", (_label, input) => {
    expect(parsePublicUrl(input)).toBeNull();
  });
});

describe("fetchLinkPreview", () => {
  it("OGPのタイトル・画像・サイト名を取り出す", async () => {
    stubFetch(
      htmlResponse(`<html><head>
        <meta property="og:title" content="月白 純米吟醸 &amp; 720ml">
        <meta property="og:image" content="/images/tsukishiro.jpg">
        <meta property="og:site_name" content='さけのみせ'>
        <title>使われないタイトル</title>
      </head></html>`),
    );

    expect(await fetchLinkPreview("https://shop.example.com/items/1")).toEqual({
      title: "月白 純米吟醸 & 720ml",
      // 相対パスの画像は、ページのURLをもとに完全なURLにする
      imageUrl: "https://shop.example.com/images/tsukishiro.jpg",
      images: ["https://shop.example.com/images/tsukishiro.jpg"],
      siteName: "さけのみせ",
      brewery: null,
      prefecture: null,
    });
  });

  it("OGPがなければ title 要素を使う", async () => {
    stubFetch(htmlResponse("<html><head><title> 風の森 &#x79cb;津穂 </title></head></html>"));

    expect(await fetchLinkPreview("https://shop.example.com/")).toEqual({
      title: "風の森 秋津穂",
      imageUrl: null,
      images: [],
      siteName: null,
      brewery: null,
      prefecture: null,
    });
  });

  it("Shift_JIS のページも読める", async () => {
    // 「日本酒」を Shift_JIS で表したもの
    const sjis = [0x93, 0xfa, 0x96, 0x7b, 0x8e, 0xf0];
    const head = new TextEncoder().encode('<meta charset="Shift_JIS"><title>');
    const tail = new TextEncoder().encode("</title>");
    stubFetch(htmlResponse(new Uint8Array([...head, ...sjis, ...tail]), "text/html"));

    expect((await fetchLinkPreview("https://shop.example.com/"))?.title).toBe("日本酒");
  });

  it("http(s) 以外の画像は使わない", async () => {
    stubFetch(htmlResponse('<meta property="og:image" content="javascript:alert(1)">'));

    expect((await fetchLinkPreview("https://shop.example.com/"))?.imageUrl).toBeNull();
  });

  it("長いタイトルは100文字に切る", async () => {
    stubFetch(htmlResponse(`<title>${"酒".repeat(150)}</title>`));

    expect((await fetchLinkPreview("https://shop.example.com/"))?.title).toHaveLength(100);
  });

  it("内部向けのURLには取りに行かない", async () => {
    const fetchMock = stubFetch(htmlResponse("<title>秘密</title>"));

    expect(await fetchLinkPreview("http://localhost:3000/")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("HTMLでない・エラー・通信失敗のときは null", async () => {
    stubFetch(new Response("{}", { headers: { "content-type": "application/json" } }));
    expect(await fetchLinkPreview("https://shop.example.com/")).toBeNull();

    stubFetch(
      new Response("<title>ない</title>", {
        status: 404,
        headers: { "content-type": "text/html" },
      }),
    );
    expect(await fetchLinkPreview("https://shop.example.com/")).toBeNull();

    stubFetch(new Error("network"));
    expect(await fetchLinkPreview("https://shop.example.com/")).toBeNull();
  });
});

describe("extractBrewery", () => {
  it("定義リストの「地域」「蔵元」を読む", () => {
    const html = `<dl> <dt class="w4">地域</dt> <dd>広島県</dd> <dt class="w4">蔵元</dt> <dd>相原酒造</dd></dl>`;
    expect(extractBrewery(html)).toEqual({ brewery: "相原酒造", prefecture: "広島県" });
  });

  it("表の「製造元」に添えてある都道府県を分けて読む", () => {
    const html = `<table><tr><th width="30%">容量</th><td>720ml</td></tr><tr><th>製造元</th><td>せんきん(栃木県)</td></tr></table>`;
    expect(extractBrewery(html)).toEqual({ brewery: "せんきん", prefecture: "栃木県" });
  });

  it("全角のかっこや文字参照があっても読む", () => {
    const html = `<table><tr><th>蔵元：</th><td><a href="/b/1">平和酒造&nbsp;（和歌山県）</a></td></tr></table>`;
    expect(extractBrewery(html)).toEqual({ brewery: "平和酒造", prefecture: "和歌山県" });
  });

  it("紹介文やメニューの中の「蔵元」は使わない", () => {
    const html = `<p>【蔵元紹介】宮泉銘醸 福島県会津若松市</p><a href="/c">蔵元で選ぶ</a><dl><dt>蔵元からのコメント</dt><dd>おすすめです</dd></dl>`;
    expect(extractBrewery(html)).toEqual({ brewery: null, prefecture: null });
  });
});

describe("fetchLinkPreview と robots.txt", () => {
  const page = () => htmlResponse("<title>月白</title>");

  it("読み取りを断っているページは読みに行かない", async () => {
    const fetchMock = stubFetch(page(), "User-agent: *\nDisallow: /items/");
    expect(await fetchLinkPreview("https://shop.example.com/items/1")).toBeNull();
    // robots.txt を確かめただけで、ページそのものは取りに行っていない
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("断られていないページは読む", async () => {
    stubFetch(page(), "User-agent: *\nDisallow: /cart");
    expect((await fetchLinkPreview("https://shop.example.com/items/1"))?.title).toBe("月白");
  });
});

describe("extractImages", () => {
  const BASE = "https://shop.example.com/items/1";

  it("共有用の画像、商品の構造化データの順に集める", () => {
    const html = `
      <meta property="og:image" content="/share.jpg">
      <meta name="twitter:image" content="/card.jpg">
      <script type="application/ld+json">{"@type":"Product","image":["https://cdn.example.com/bottle.jpg",{"url":"/box.jpg"}]}</script>`;
    expect(extractImages(html, BASE)).toEqual([
      "https://shop.example.com/share.jpg",
      "https://shop.example.com/card.jpg",
      "https://cdn.example.com/bottle.jpg",
      "https://shop.example.com/box.jpg",
    ]);
  });

  it("ページの中に置いてあるだけの画像は拾わない", () => {
    const html = `<img src="/photos/bottle.jpg" width="600"><img data-src="/photos/label.jpg">`;
    expect(extractImages(html, BASE)).toEqual([]);
  });

  it("商品(Product)以外の構造化データの画像は使わない", () => {
    const html = `<script type="application/ld+json">{"@graph":[{"@type":"Organization","image":"/logo.png"},{"@type":["Thing","Product"],"image":"/p.jpg"}]}</script>`;
    expect(extractImages(html, BASE)).toEqual(["https://shop.example.com/p.jpg"]);
  });

  it("大きさ違いの同じ画像は1枚にまとめる", () => {
    const html = `
      <meta property="og:image" content="//cdn.example.com/p.jpg?width=600">
      <script type="application/ld+json">{"@type":"Product","image":"https://cdn.example.com/p.jpg?width=1200"}</script>`;
    expect(extractImages(html, BASE)).toEqual(["https://cdn.example.com/p.jpg?width=600"]);
  });

  it("http の画像は https にし、http(s) 以外は外す", () => {
    const html = `<meta property="og:image" content="http://img.example.com/a.jpg"><meta name="twitter:image" content="javascript:alert(1)">`;
    expect(extractImages(html, BASE)).toEqual(["https://img.example.com/a.jpg"]);
  });

  it("壊れた構造化データがあっても止まらず、8枚までにする", () => {
    const images = Array.from({ length: 12 }, (_, i) => `"/photos/${i}.jpg"`).join(",");
    const html = `<script type="application/ld+json">{oops</script>
      <script type="application/ld+json">{"@type":"Product","image":[${images}]}</script>`;
    expect(extractImages(html, BASE)).toHaveLength(8);
  });
});
