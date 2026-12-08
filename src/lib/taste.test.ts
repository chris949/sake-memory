import { describe, expect, it } from "vitest";
import { averageTaste, describeTaste, moveTaste, parseTaste } from "@/lib/taste";

describe("parseTaste", () => {
  it("0〜100 の整数がそろっていれば受け付ける", () => {
    expect(parseTaste("0", "100")).toEqual({ x: 0, y: 100 });
    expect(parseTaste(35, 70)).toEqual({ x: 35, y: 70 });
  });

  it.each([
    ["両方とも空", "", ""],
    ["片方だけ", "50", ""],
    ["範囲の外", "101", "50"],
    ["負の数", "-1", "50"],
    ["小数", "50.5", "50"],
    ["数字ではない", "abc", "50"],
    ["値がない", null, undefined],
  ])("%s なら null", (_label, x, y) => {
    expect(parseTaste(x, y)).toBeNull();
  });
});

describe("moveTaste", () => {
  it("ずらした先が端を越えるときは、端で止まる", () => {
    expect(moveTaste({ x: 50, y: 50 }, 5, -5)).toEqual({ x: 55, y: 45 });
    expect(moveTaste({ x: 98, y: 2 }, 5, -5)).toEqual({ x: 100, y: 0 });
  });
});

describe("describeTaste", () => {
  it.each([
    [{ x: 0, y: 0 }, "辛口・スッキリ"],
    [{ x: 100, y: 100 }, "甘口・華やか"],
    [{ x: 30, y: 70 }, "やや辛口・やや華やか"],
    [{ x: 50, y: 90 }, "華やか"],
    [{ x: 10, y: 50 }, "辛口"],
    [{ x: 50, y: 50 }, "中間"],
  ])("%o は「%s」", (taste, expected) => {
    expect(describeTaste(taste)).toBe(expected);
  });
});

describe("averageTaste", () => {
  it("平均を整数で返す", () => {
    expect(
      averageTaste([
        { x: 20, y: 80 },
        { x: 40, y: 60 },
        { x: 45, y: 55 },
      ]),
    ).toEqual({ x: 35, y: 65 });
  });

  it("1件もなければ null", () => {
    expect(averageTaste([])).toBeNull();
  });
});
