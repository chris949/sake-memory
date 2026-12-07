import { describe, expect, it, vi } from "vitest";
import { fetchGuildMember, isAdminDiscordId, notifyDiscord } from "@/lib/discord";

function stubFetch(response: Response | Error) {
  const fetchMock = vi.fn<typeof fetch>(async () => {
    if (response instanceof Error) throw response;
    return response;
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const rawMember = {
  nick: null,
  avatar: null,
  user: { id: "42", username: "taro", global_name: null, avatar: null },
};

describe("isAdminDiscordId", () => {
  it("カンマ区切りの一覧にあるIDだけを管理者とする(前後の空白は無視)", () => {
    vi.stubEnv("ADMIN_DISCORD_IDS", "111, 222 ,333");

    expect(isAdminDiscordId("222")).toBe(true);
    expect(isAdminDiscordId("444")).toBe(false);
    expect(isAdminDiscordId("11")).toBe(false);
  });

  it("未設定なら誰も管理者にしない", () => {
    vi.stubEnv("ADMIN_DISCORD_IDS", undefined);

    expect(isAdminDiscordId("111")).toBe(false);
  });
});

describe("fetchGuildMember", () => {
  it("対象サーバーのメンバー情報を、ログインした人のトークンで問い合わせる", async () => {
    vi.stubEnv("DISCORD_GUILD_ID", "999");
    const fetchMock = stubFetch(Response.json(rawMember));

    await fetchGuildMember("token-abc");

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://discord.com/api/v10/users/@me/guilds/999/member");
    expect(init?.headers).toEqual({ Authorization: "Bearer token-abc" });
  });

  it("メンバーでなければ(404)null", async () => {
    vi.stubEnv("DISCORD_GUILD_ID", "999");
    stubFetch(new Response("{}", { status: 404 }));

    expect(await fetchGuildMember("token")).toBeNull();
  });

  it("Discord側のエラーは、メンバーでない扱いにせず例外にする", async () => {
    vi.stubEnv("DISCORD_GUILD_ID", "999");
    stubFetch(new Response("{}", { status: 500 }));

    await expect(fetchGuildMember("token")).rejects.toThrow("Discord API 500");
  });

  it("サーバーIDが未設定なら例外にする", async () => {
    vi.stubEnv("DISCORD_GUILD_ID", undefined);

    await expect(fetchGuildMember("token")).rejects.toThrow();
  });

  it("表示名は、サーバーでのニックネーム → 表示名 → ユーザー名の順に選ぶ", async () => {
    vi.stubEnv("DISCORD_GUILD_ID", "999");
    const user = { ...rawMember.user, global_name: "たろう" };

    stubFetch(Response.json({ ...rawMember, nick: "酒好き", user }));
    expect((await fetchGuildMember("token"))?.displayName).toBe("酒好き");

    stubFetch(Response.json({ ...rawMember, user }));
    expect((await fetchGuildMember("token"))?.displayName).toBe("たろう");

    stubFetch(Response.json(rawMember));
    expect((await fetchGuildMember("token"))?.displayName).toBe("taro");
  });

  it("アイコンは、サーバー用があればそれを、なければ本人のものを使う", async () => {
    vi.stubEnv("DISCORD_GUILD_ID", "999");
    const user = { ...rawMember.user, avatar: "userhash" };

    stubFetch(Response.json({ ...rawMember, avatar: "guildhash", user }));
    expect((await fetchGuildMember("token"))?.avatarUrl).toBe(
      "https://cdn.discordapp.com/guilds/999/users/42/avatars/guildhash.png?size=128",
    );

    stubFetch(Response.json({ ...rawMember, user }));
    expect((await fetchGuildMember("token"))?.avatarUrl).toBe(
      "https://cdn.discordapp.com/avatars/42/userhash.png?size=128",
    );

    stubFetch(Response.json(rawMember));
    expect((await fetchGuildMember("token"))?.avatarUrl).toBeNull();
  });
});

describe("notifyDiscord", () => {
  const notice = {
    sakeId: "abc",
    sakeName: "月白",
    imageUrl: null,
    authorName: "たろう",
    authorAvatarUrl: null,
  };

  function sentBody(fetchMock: ReturnType<typeof stubFetch>) {
    return JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
  }

  it("Webhook が未設定なら何も送らない", async () => {
    vi.stubEnv("DISCORD_WEBHOOK_URL", undefined);
    const fetchMock = stubFetch(new Response(null, { status: 204 }));

    await notifyDiscord(notice);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("銘柄の登録を知らせる。本文中のメンションでは通知を飛ばさない", async () => {
    vi.stubEnv("DISCORD_WEBHOOK_URL", "https://discord.example/webhook");
    const fetchMock = stubFetch(new Response(null, { status: 204 }));

    await notifyDiscord(notice);

    expect(fetchMock.mock.calls[0][0]).toBe("https://discord.example/webhook");
    const body = sentBody(fetchMock);
    expect(body.allowed_mentions).toEqual({ parse: [] });
    expect(body.embeds[0].title).toBe("🍶 月白");
    expect(body.embeds[0].url).toMatch(/\/sakes\/abc$/);
    expect(body.embeds[0].author).toEqual({ name: "たろう さんが銘柄を登録" });
    expect(body.embeds[0].thumbnail).toBeUndefined();
  });

  it("レビューは評価と感想を載せ、長い感想は300文字で切る", async () => {
    vi.stubEnv("DISCORD_WEBHOOK_URL", "https://discord.example/webhook");
    const fetchMock = stubFetch(new Response(null, { status: 204 }));

    await notifyDiscord({
      ...notice,
      imageUrl: "https://shop.example.com/a.jpg",
      authorAvatarUrl: "https://cdn.example.com/u.png",
      review: { rating: 4, body: "旨".repeat(400) },
    });

    const embed = sentBody(fetchMock).embeds[0];
    expect(embed.description).toBe(`★★★★☆\n${"旨".repeat(300)}…`);
    expect(embed.author).toEqual({
      name: "たろう さんのレビュー",
      icon_url: "https://cdn.example.com/u.png",
    });
    expect(embed.thumbnail).toEqual({ url: "https://shop.example.com/a.jpg" });
  });

  it("送信に失敗しても例外を外に出さない(投稿は成功させる)", async () => {
    vi.stubEnv("DISCORD_WEBHOOK_URL", "https://discord.example/webhook");
    vi.spyOn(console, "error").mockImplementation(() => {});
    stubFetch(new Error("network"));

    await expect(notifyDiscord(notice)).resolves.toBeUndefined();
  });
});
