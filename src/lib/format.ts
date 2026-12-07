const dateFormat = new Intl.DateTimeFormat("ja-JP", {
  dateStyle: "long",
  timeZone: "Asia/Tokyo",
});

/** 2026-12-05T12:30:00Z → 2026年12月5日 */
export function formatDate(iso: string): string {
  return dateFormat.format(new Date(iso));
}

/** 購入リンクに名前がないときは、サイトのドメインを名前にする。 */
export function linkLabel(url: string, title: string | null): string {
  if (title) return title;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** ログイン後の戻り先。アプリ内のパス(/ から始まる)だけを通し、それ以外は一覧へ。 */
export function safePath(value: unknown): string {
  if (typeof value !== "string") return "/";
  if (!/^\/(?![\/\\])/.test(value) || value.length > 500) return "/";
  return value;
}
