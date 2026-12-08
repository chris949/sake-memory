import "server-only";
import { PREFECTURES } from "@/lib/prefectures";

export type LinkPreview = {
  title: string | null;
  imageUrl: string | null;
  siteName: string | null;
  /** ページに項目として載っていた蔵元と都道府県。載っていなければ null。 */
  brewery: string | null;
  prefecture: string | null;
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

const BREWERY_LABEL = /^(蔵元|蔵元名|酒蔵|酒蔵名|製造元|醸造元|製造者|メーカー)$/;
const AREA_LABEL = /^(地域|都道府県|産地|生産地|県名)$/;

function plainText(fragment: string): string {
  return decodeEntities(fragment.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * 商品ページの「蔵元: ○○」「地域: ○○県」のような項目(表や定義リスト)から、蔵元と都道府県を読む。
 * 紹介文の中の記述は、別の蔵の話かもしれないので使わない。
 */
export function extractBrewery(html: string): Pick<LinkPreview, "brewery" | "prefecture"> {
  let brewery: string | null = null;
  let prefecture: string | null = null;

  const pairs = /<(dt|th)\b[^>]*>([\s\S]{0,80}?)<\/\1>\s*<(dd|td)\b[^>]*>([\s\S]{0,300}?)<\/\3>/gi;
  for (const [, , rawLabel, , rawValue] of html.matchAll(pairs)) {
    const label = plainText(rawLabel).replace(/[:：\s]/g, "");
    const value = plainText(rawValue).normalize("NFKC");
    if (!value) continue;
    const found = PREFECTURES.find((name) => value.includes(name)) ?? null;

    if (!brewery && BREWERY_LABEL.test(label)) {
      // 「せんきん(栃木県)」のように、都道府県が添えてあることがある
      const name = value
        .replace(/\([^)]*\)/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (name && name.length <= 100) {
        brewery = name;
        prefecture ??= found;
      }
    } else if (!prefecture && AREA_LABEL.test(label)) {
      prefecture = found;
    }
  }
  return { brewery, prefecture };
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

/** 商品ページなどのURLから、タイトルと画像、載っていれば蔵元を取り出す。取れなければ null。 */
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
    const html = decodeHtml(buffer.subarray(0, MAX_BYTES), res.headers.get("content-type"));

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
      ...extractBrewery(html),
    };
  } catch {
    return null;
  }
}
