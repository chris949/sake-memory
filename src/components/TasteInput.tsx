"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { TasteFrame, tastePosition } from "@/components/TasteChart";
import { describeTaste, moveTaste, TASTE_STEP, type Taste } from "@/lib/taste";

const MOVES: Record<string, [number, number]> = {
  ArrowLeft: [-TASTE_STEP, 0],
  ArrowRight: [TASTE_STEP, 0],
  ArrowUp: [0, TASTE_STEP],
  ArrowDown: [0, -TASTE_STEP],
};

/**
 * 味わいの位置を、図の上に印を置いて決める入力(任意)。
 * 押した場所に印が付き、押したまま動かすと位置を直せる。キーボードでは矢印キーで動かす。
 * 値は taste_x / taste_y で送られる。置いていなければ空で送る。
 */
export function TasteInput({ defaultValue = null }: { defaultValue?: Taste | null }) {
  const [taste, setTaste] = useState<Taste | null>(defaultValue);

  function place(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = (value: number, size: number) =>
      Math.min(100, Math.max(0, Math.round((value / size) * 100)));
    setTaste({
      x: ratio(event.clientX - box.left, box.width),
      y: ratio(box.bottom - event.clientY, box.height),
    });
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const move = MOVES[event.key];
    if (move) {
      event.preventDefault();
      // まだ置いていなければ、真ん中から動かしはじめる
      setTaste((current) => moveTaste(current ?? { x: 50, y: 50 }, ...move));
    } else if ((event.key === "Backspace" || event.key === "Delete") && taste) {
      event.preventDefault();
      setTaste(null);
    }
  }

  return (
    <div>
      <input type="hidden" name="taste_x" value={taste?.x ?? ""} />
      <input type="hidden" name="taste_y" value={taste?.y ?? ""} />

      <TasteFrame className="max-w-72">
        <div
          role="slider"
          tabIndex={0}
          aria-label="味わいの位置(任意)。矢印キーで動かせます"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={taste?.x ?? 50}
          aria-valuetext={taste ? describeTaste(taste) : "未設定"}
          onKeyDown={onKeyDown}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            place(event);
          }}
          onPointerMove={(event) => {
            if (event.currentTarget.hasPointerCapture(event.pointerId)) place(event);
          }}
          className="absolute inset-0 cursor-crosshair touch-none rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gosu"
        >
          {taste && (
            <span
              aria-hidden
              style={tastePosition(taste)}
              className="pointer-events-none absolute size-6 -translate-x-1/2 translate-y-1/2 rounded-full border-[3px] border-gosu bg-surface"
            />
          )}
        </div>
      </TasteFrame>

      <p className="mt-1.5 flex min-h-11 flex-wrap items-center gap-x-3 text-sm">
        {taste ? (
          <>
            <span className="font-bold">{describeTaste(taste)}</span>
            <button type="button" onClick={() => setTaste(null)} className="text-action">
              印を外す
            </button>
          </>
        ) : (
          <span className="text-ink-soft">感じた味わいのあたりを押して、印を置きます。</span>
        )}
      </p>
    </div>
  );
}
