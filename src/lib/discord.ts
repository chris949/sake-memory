import "server-only";
import { siteUrl } from "@/lib/env";

const API = "https://discord.com/api/v10";

export type GuildMember = {
  discordId: string;
  displayName: string;
  avatarUrl: string | null;
};

type RawMember = {
  nick: string | null;
  avatar: string | null;
  user: {
    id: string;
    username: string;
    global_name: string | null;
    avatar: string | null;
  };
};

/**
 * ログインした人が対象サーバーのメンバーかをDiscordに問い合わせる。
 * メンバーでなければ null。Discord側の不調などで確認できなければ例外を投げる。
 */
export async function fetchGuildMember(
  providerToken: string,
): Promise<GuildMember | null> {
  const guildId = process.env.DISCORD_GUILD_ID;
  if (!guildId) throw new Error("DISCORD_GUILD_ID が設定されていません");

  const res = await fetch(`${API}/users/@me/guilds/${guildId}/member`, {
    headers: { Authorization: `Bearer ${providerToken}` },
    cache: "no-store",
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Discord API ${res.status}`);

  const member = (await res.json()) as RawMember;
  const { user } = member;
  let avatarUrl: string | null = null;
  if (member.avatar) {
    avatarUrl = `https://cdn.discordapp.com/guilds/${guildId}/users/${user.id}/avatars/${member.avatar}.png?size=128`;
  } else if (user.avatar) {
    avatarUrl = `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128`;
  }
  return {
    discordId: user.id,
    displayName: member.nick ?? user.global_name ?? user.username,
    avatarUrl,
  };
}

export function isAdminDiscordId(discordId: string): boolean {
  return (process.env.ADMIN_DISCORD_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .includes(discordId);
}

type Notice = {
  sakeId: string;
  sakeName: string;
  imageUrl: string | null;
  authorName: string;
  authorAvatarUrl: string | null;
  review?: { rating: number; body: string };
};

/** 新しい銘柄・レビューをDiscordのチャンネルに知らせる。失敗しても投稿自体は成功させる。 */
export async function notifyDiscord(notice: Notice): Promise<void> {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) return;

  const { review } = notice;
  const stars = review
    ? "★".repeat(review.rating) + "☆".repeat(5 - review.rating)
    : "";
  const excerpt =
    review && review.body.length > 300
      ? `${review.body.slice(0, 300)}…`
      : review?.body;

  try {
    await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        // 本文中の @everyone などで通知が飛ばないようにする
        allowed_mentions: { parse: [] },
        embeds: [
          {
            title: `🍶 ${notice.sakeName}`,
            url: `${siteUrl}/sakes/${notice.sakeId}`,
            description: review
              ? `${stars}\n${excerpt}`
              : "レビューはまだありません。最初の感想をどうぞ。",
            color: 0x1c3d9e,
            author: {
              name: review
                ? `${notice.authorName} さんのレビュー`
                : `${notice.authorName} さんが銘柄を登録`,
              ...(notice.authorAvatarUrl
                ? { icon_url: notice.authorAvatarUrl }
                : {}),
            },
            ...(notice.imageUrl
              ? { thumbnail: { url: notice.imageUrl } }
              : {}),
          },
        ],
      }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (error) {
    console.error("Discordへの通知に失敗しました", error);
  }
}
