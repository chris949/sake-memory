export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

/** Supabaseの接続先が未設定のあいだは、サンプルデータを見せるデモ表示で動かす。 */
export const isSupabaseConfigured = supabaseUrl !== "" && supabasePublishableKey !== "";

/**
 * 公開用(読むだけ)として見せるホスト名。PUBLIC_VIEW_HOSTS にカンマ区切りで書く。
 * SNSなどに貼る用のアドレスで、ここから開いたときはログインや投稿の入口を出さない。
 */
const publicViewHosts = (process.env.PUBLIC_VIEW_HOSTS ?? "")
  .split(",")
  .map((host) => host.trim().toLowerCase())
  .filter(Boolean);

/** 公開用のアドレス(1つ目)。未設定なら null。 */
export const publicSiteUrl = publicViewHosts[0] ? `https://${publicViewHosts[0]}` : null;

export function isPublicHost(host: string | null | undefined): boolean {
  return host ? publicViewHosts.includes(host.toLowerCase()) : false;
}

export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(
  /\/$/,
  "",
);
