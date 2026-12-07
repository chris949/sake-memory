import "server-only";

export type LinkPreview = {
  title: string | null;
  imageUrl: string | null;
  siteName: string | null;
};

const MAX_BYTES = 1_000_000;

/** 入力されたURLを確認する。http(s)以外や、内部向けの宛先は受け付けない。 */
export function parsePublicUrl(input: string): URL | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;

  const host = url.hostname.toLowerCase();
  const isIpLiteral = /^[\d.]+$/.test(host) || host.includes(":");
  if (
    isIpLiteral ||
    host === "localhost" ||
    !host.includes(".") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return null;
  }
  return url;
}

function decodeEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

function metaContent(html: string, key: string): string | null {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const name = /(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
    if (name?.toLowerCase() !== key) continue;
    const content = /content\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag);
    const value = content?.[1] ?? content?.[2];
    if (value) return decodeEntities(value).trim();
  }
  return null;
}

/** 日本の通販サイトは Shift_JIS / EUC-JP が残っているので、文字コードを見て読む。 */
function decodeHtml(bytes: Uint8Array, contentType: string | null): string {
  const fromHeader = /charset=([\w-]+)/i.exec(contentType ?? "")?.[1];
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 4096));
  const fromMeta = /<meta[^>]+charset\s*=\s*["']?([\w-]+)/i.exec(head)?.[1];
  for (const charset of [fromHeader, fromMeta, "utf-8"]) {
    if (!charset) continue;
    try {
      return new TextDecoder(charset).decode(bytes);
    } catch {
      // 知らない文字コード名なら次の候補へ
    }
  }
  return "";
}

/** 商品ページなどのURLから、タイトルと画像を取り出す。取れなければ null。 */
export async function fetchLinkPreview(input: string): Promise<LinkPreview | null> {
  const url = parsePublicUrl(input);
  if (!url) return null;

  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; LinkPreviewBot/1.0)",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "ja,en;q=0.8",
      },
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    if (!(res.headers.get("content-type") ?? "").includes("html")) return null;

    const buffer = new Uint8Array(await res.arrayBuffer());
    const html = decodeHtml(
      buffer.subarray(0, MAX_BYTES),
      res.headers.get("content-type"),
    );

    const rawTitle =
      metaContent(html, "og:title") ??
      decodeEntities(/<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1] ?? "").trim();
    const rawImage = metaContent(html, "og:image");

    let imageUrl: string | null = null;
    if (rawImage) {
      try {
        const resolved = new URL(rawImage, res.url || url);
        if (resolved.protocol === "https:" || resolved.protocol === "http:") {
          imageUrl = resolved.toString();
        }
      } catch {
        imageUrl = null;
      }
    }

    return {
      title: rawTitle ? rawTitle.slice(0, 100) : null,
      imageUrl,
      siteName: metaContent(html, "og:site_name")?.slice(0, 100) ?? null,
    };
  } catch {
    return null;
  }
}
