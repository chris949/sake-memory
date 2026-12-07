import { describe, expect, it } from "vitest";
import { formatDate, linkLabel, safePath } from "@/lib/format";

describe("formatDate", () => {
  it("日本語の長い日付にする", () => {
    expect(formatDate("2026-12-05T03:00:00Z")).toBe("2026年12月5日");
  });

  it("日付は日本時間で決める", () => {
    // UTCではまだ12月5日だが、日本では日付が変わっている
    expect(formatDate("2026-12-05T15:30:00Z")).toBe("2026年12月6日");
  });
});

describe("linkLabel", () => {
  it("名前があればそのまま使う", () => {
    expect(linkLabel("https://example.com/item", "はせがわ酒店")).toBe("はせがわ酒店");
  });

  it("名前がなければドメインを使い、www. は省く", () => {
    expect(linkLabel("https://www.example.com/item/1", null)).toBe("example.com");
  });

  it("URLとして読めなければ入力をそのまま返す", () => {
    expect(linkLabel("よくわからない文字", null)).toBe("よくわからない文字");
  });
});

describe("safePath", () => {
  it("アプリ内のパスは通す", () => {
    expect(safePath("/sakes/123?link=1#write")).toBe("/sakes/123?link=1#write");
  });

  it.each([
    ["外部のURL", "https://evil.example"],
    ["// で始まる外部への移動", "//evil.example"],
    ["/\\ で始まる外部への移動", "/\\evil.example"],
    ["/ で始まらないもの", "sakes/123"],
    ["空文字", ""],
    ["文字列でないもの", null],
    ["長すぎるもの", `/${"a".repeat(500)}`],
  ])("%s は一覧(/)にする", (_label, value) => {
    expect(safePath(value)).toBe("/");
  });
});
