import { describe, expect, it, vi } from "vitest";
import { fetchLinkPreview, parsePublicUrl } from "@/lib/ogp";

function htmlResponse(
  body: string | Uint8Array<ArrayBuffer>,
  contentType = "text/html; charset=utf-8",
) {
  return new Response(body, { headers: { "content-type": contentType } });
}

function stubFetch(response: Response | Error) {
  const fetchMock = vi.fn(async () => {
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
      siteName: "さけのみせ",
    });
  });

  it("OGPがなければ title 要素を使う", async () => {
    stubFetch(htmlResponse("<html><head><title> 風の森 &#x79cb;津穂 </title></head></html>"));

    expect(await fetchLinkPreview("https://shop.example.com/")).toEqual({
      title: "風の森 秋津穂",
      imageUrl: null,
      siteName: null,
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
