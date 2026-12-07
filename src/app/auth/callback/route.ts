import { NextResponse, type NextRequest } from "next/server";
import { fetchGuildMember, isAdminDiscordId } from "@/lib/discord";
import { safePath } from "@/lib/format";
import { createAdminClient, createClient } from "@/lib/supabase/server";

/**
 * Discordでの認証から戻ってきたときの処理。
 * 対象サーバーのメンバーと確認できた人だけプロフィールを作り、投稿できるようにする。
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const fail = (reason: string) => NextResponse.redirect(`${origin}/login?error=${reason}`);

  if (!code) return fail("auth");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.session) return fail("auth");

  const providerToken = data.session.provider_token;
  let member;
  try {
    if (!providerToken) throw new Error("provider_token がありません");
    member = await fetchGuildMember(providerToken);
  } catch (cause) {
    console.error("Discordのメンバー確認に失敗しました", cause);
    await supabase.auth.signOut();
    return fail("discord");
  }

  if (!member) {
    await supabase.auth.signOut();
    return fail("not_member");
  }

  const { error: upsertError } = await createAdminClient()
    .from("profiles")
    .upsert({
      id: data.session.user.id,
      discord_id: member.discordId,
      // 画面に出す名前とアイコンは、本人の設定とあわせてデータベース側で決まる
      discord_name: member.displayName.slice(0, 100),
      discord_avatar_url: member.avatarUrl,
      is_admin: isAdminDiscordId(member.discordId),
    });
  if (upsertError) {
    console.error("プロフィールの保存に失敗しました", upsertError);
    await supabase.auth.signOut();
    return fail("auth");
  }

  // ログイン前に開こうとしていたページへ戻す
  const next = safePath(request.cookies.get("next_path")?.value);
  const response = NextResponse.redirect(`${origin}${next}`);
  response.cookies.delete("next_path");
  return response;
}
