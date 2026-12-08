/*
 * 味わいの位置。横が 辛口(0)〜甘口(100)、縦が スッキリ(0)〜華やか(100)。
 * レビューごとに任意で1点置ける。
 */

export type Taste = { x: number; y: number };

export const TASTE_AXES = {
  x: { low: "辛口", high: "甘口" },
  y: { low: "スッキリ", high: "華やか" },
} as const;

/** キーボードで動かすときの1歩。 */
export const TASTE_STEP = 5;

const clamp = (value: number) => Math.min(100, Math.max(0, Math.round(value)));

/** フォームやデータベースから来た値を確かめる。縦横がそろっていなければ null(置いていない扱い)。 */
export function parseTaste(x: unknown, y: unknown): Taste | null {
  const numbers = [x, y].map((value) =>
    typeof value === "number"
      ? value
      : typeof value === "string" && value !== ""
        ? Number(value)
        : NaN,
  );
  if (!numbers.every((value) => Number.isInteger(value) && value >= 0 && value <= 100)) return null;
  return { x: numbers[0], y: numbers[1] };
}

/** 位置をずらす(端で止まる)。 */
export function moveTaste(taste: Taste, dx: number, dy: number): Taste {
  return { x: clamp(taste.x + dx), y: clamp(taste.y + dy) };
}

function word(value: number, low: string, high: string): string | null {
  if (value <= 20) return low;
  if (value < 40) return `やや${low}`;
  if (value <= 60) return null;
  if (value < 80) return `やや${high}`;
  return high;
}

/** 位置をことばにする(例:「やや甘口・華やか」)。真ん中は「中間」。 */
export function describeTaste({ x, y }: Taste): string {
  const words = [
    word(x, TASTE_AXES.x.low, TASTE_AXES.x.high),
    word(y, TASTE_AXES.y.low, TASTE_AXES.y.high),
  ].filter(Boolean);
  return words.length > 0 ? words.join("・") : "中間";
}

/** みんなの位置の平均。1件もなければ null。 */
export function averageTaste(tastes: Taste[]): Taste | null {
  if (tastes.length === 0) return null;
  const sum = tastes.reduce((total, taste) => ({ x: total.x + taste.x, y: total.y + taste.y }), {
    x: 0,
    y: 0,
  });
  return { x: clamp(sum.x / tastes.length), y: clamp(sum.y / tastes.length) };
}
