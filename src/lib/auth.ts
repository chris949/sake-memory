import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { DEMO_USER } from "@/lib/demo";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

/**
 * ログイン中のメンバーを返す。プロフィールの行があること = サーバーのメンバーと確認済み。
 * 同じリクエストの中では1回だけ問い合わせる。
 */
export const getCurrentUser = cache(async (): Promise<Profile | null> => {
  if (!isSupabaseConfigured) return DEMO_USER;

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url, is_admin")
    .eq("id", userId)
    .maybeSingle();
  return (profile as Profile | null) ?? null;
});

export async function requireUser(): Promise<Profile> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
