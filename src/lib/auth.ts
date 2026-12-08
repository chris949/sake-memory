import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { DEMO_USER } from "@/lib/demo";
import { isSupabaseConfigured } from "@/lib/env";
import { isPublicView } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

/**
 * ログイン中のメンバーを返す。ログインしていない人(ゲスト)は null。
 * プロフィールの行があること = サーバーのメンバーと確認済み。
 * 同じリクエストの中では1回だけ問い合わせる。
 */
export const getCurrentUser = cache(async (): Promise<Profile | null> => {
  // 公開用のアドレスは読むだけ。だれが開いてもゲストとして扱う
  if (await isPublicView()) return null;
  // デモ表示では、DEMO_GUEST=1 でゲストの見え方も確かめられる
  if (!isSupabaseConfigured) return process.env.DEMO_GUEST === "1" ? null : DEMO_USER;

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url, is_admin, custom_name, show_avatar")
    .eq("id", userId)
    .maybeSingle();
  return (profile as Profile | null) ?? null;
});

/** 投稿や設定など、メンバーだけができる処理の入口で使う。ゲストはログイン画面へ送る。 */
export async function requireUser(): Promise<Profile> {
  const user = await getCurrentUser();
  if (!user) redirect((await isPublicView()) ? "/" : "/login");
  return user;
}
