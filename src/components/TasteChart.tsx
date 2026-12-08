import type { ReactNode } from "react";
import { TASTE_AXES, type Taste } from "@/lib/taste";

/** 位置を、枠の中の左下を原点にした CSS の位置に直す。 */
export function tastePosition({ x, y }: Taste) {
  return { left: `${x}%`, bottom: `${y}%` };
}

/**
 * 味わいの図の枠。横が辛口〜甘口、縦がスッキリ〜華やか。
 * 中に置くもの(点や入力)は children で渡す。
 */
export function TasteFrame({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-1 text-xs text-ink-soft ${className}`}
    >
      <span className="col-start-2 text-center">{TASTE_AXES.y.high}</span>
      <span className="col-start-1 row-start-2">{TASTE_AXES.x.low}</span>
      <div className="relative col-start-2 row-start-2 aspect-square rounded-md border border-line bg-surface">
        {/* 十字の目安線 */}
        <span
          aria-hidden
          className="absolute inset-y-0 left-1/2 border-l border-dashed border-line"
        />
        <span
          aria-hidden
          className="absolute inset-x-0 top-1/2 border-t border-dashed border-line"
        />
        {children}
      </div>
      <span className="col-start-3 row-start-2">{TASTE_AXES.x.high}</span>
      <span className="col-start-2 row-start-3 text-center">{TASTE_AXES.y.low}</span>
    </div>
  );
}

/** みんなが置いた位置(小さい点)と、その平均(二重丸)を重ねて見せる。 */
export function TasteChart({
  points,
  average,
  className,
}: {
  points: Taste[];
  average: Taste | null;
  className?: string;
}) {
  return (
    <TasteFrame className={className}>
      {points.map((point, index) => (
        <span
          key={index}
          aria-hidden
          style={tastePosition(point)}
          className="absolute size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-gosu opacity-45"
        />
      ))}
      {average && (
        <span
          aria-hidden
          style={tastePosition(average)}
          className="absolute size-5 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-gosu bg-surface outline outline-2 -outline-offset-[7px] outline-gosu"
        />
      )}
    </TasteFrame>
  );
}

/** レビュー1件の位置を示す、文字の横に置く小さな図。 */
export function TasteMark({ taste }: { taste: Taste }) {
  return (
    <span
      aria-hidden
      className="relative inline-block size-4 shrink-0 rounded-[3px] border border-ink-soft"
    >
      <span
        style={tastePosition(taste)}
        className="absolute size-1.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-gosu"
      />
    </span>
  );
}
