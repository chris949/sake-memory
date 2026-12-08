import { describe, expect, it } from "vitest";
import { isAllowedByRobots } from "@/lib/robots";

const BOT = "LinkPreviewBot";

describe("isAllowedByRobots", () => {
  it("決まりがなければ読んでよい", () => {
    expect(isAllowedByRobots("", "/items/1", BOT)).toBe(true);
    expect(isAllowedByRobots("User-agent: *\nDisallow:", "/items/1", BOT)).toBe(true);
  });

  it("全体向けに断られているパスは読まない", () => {
    const robots = "User-agent: *\nDisallow: /cart\nDisallow: /admin/";
    expect(isAllowedByRobots(robots, "/cart", BOT)).toBe(false);
    expect(isAllowedByRobots(robots, "/admin/login", BOT)).toBe(false);
    expect(isAllowedByRobots(robots, "/products/1", BOT)).toBe(true);
  });

  it("サイト全体が断られていれば読まない", () => {
    expect(isAllowedByRobots("User-agent: *\nDisallow: /", "/products/1", BOT)).toBe(false);
  });

  it("長く一致した決まりを優先する", () => {
    const robots = "User-agent: *\nDisallow: /\nAllow: /products/";
    expect(isAllowedByRobots(robots, "/products/1", BOT)).toBe(true);
    expect(isAllowedByRobots(robots, "/account", BOT)).toBe(false);
  });

  it("自分の名前向けの決まりがあれば、全体向けより優先する", () => {
    const robots = "User-agent: *\nDisallow: /\n\nUser-agent: linkpreviewbot\nDisallow: /private";
    expect(isAllowedByRobots(robots, "/products/1", BOT)).toBe(true);
    expect(isAllowedByRobots(robots, "/private/x", BOT)).toBe(false);
  });

  it("ほかのロボット向けの決まりは当てはめない", () => {
    const robots = "User-agent: Googlebot\nDisallow: /\n\nUser-agent: *\nAllow: /";
    expect(isAllowedByRobots(robots, "/products/1", BOT)).toBe(true);
  });

  it("複数の user-agent をまとめた書き方、コメント、* と $ を読める", () => {
    const robots = [
      "# コメント",
      "User-agent: a-bot",
      "User-agent: *",
      "Disallow: /*?sort= # 並び替え",
      "Disallow: /*.pdf$",
    ].join("\r\n");
    expect(isAllowedByRobots(robots, "/list?sort=price", BOT)).toBe(false);
    expect(isAllowedByRobots(robots, "/doc/a.pdf", BOT)).toBe(false);
    expect(isAllowedByRobots(robots, "/doc/a.pdf.html", BOT)).toBe(true);
    expect(isAllowedByRobots(robots, "/list", BOT)).toBe(true);
  });
});
