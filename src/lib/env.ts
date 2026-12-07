export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

/** Supabaseの接続先が未設定のあいだは、サンプルデータを見せるデモ表示で動かす。 */
export const isSupabaseConfigured =
  supabaseUrl !== "" && supabasePublishableKey !== "";

export const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
).replace(/\/$/, "");
