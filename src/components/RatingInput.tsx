"use client";

import { useState } from "react";
import { CupShape } from "@/components/Rating";

const WORDS = ["", "いまひとつ", "ふつう", "おいしい", "かなり好き", "また飲みたい"];

/**
 * お猪口1〜5杯で評価を選ぶ入力。選んだ値は name="rating" で送られる。
 * required でないときは、選んだお猪口をもう一度押すと選択を外せる。
 */
export function RatingInput({
  defaultValue = 0,
  required = false,
  describedBy,
}: {
  defaultValue?: number;
  required?: boolean;
  describedBy?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  const [hover, setHover] = useState(0);
  const shown = hover || value;

  return (
    <div className="flex flex-wrap items-center gap-x-3">
      <div
        role="radiogroup"
        aria-label={required ? "評価(必須)" : "評価"}
        aria-describedby={describedBy}
        className="-ml-1 flex"
        onMouseLeave={() => setHover(0)}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <label
            key={n}
            className="grid size-11 cursor-pointer place-items-center rounded-full has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-0 has-[:focus-visible]:outline-gosu"
            onMouseEnter={() => setHover(n)}
          >
            <input
              type="radio"
              name="rating"
              value={n}
              required={required}
              checked={value === n}
              onChange={() => setValue(n)}
              onClick={() => {
                if (!required && value === n) setValue(0);
              }}
              className="sr-only"
              aria-label={`${n}杯 ${WORDS[n]}`}
            />
            <svg
              viewBox="0 0 20 20"
              className={`size-9 ${n <= shown ? "text-gosu" : "text-cup"}`}
              aria-hidden
            >
              <CupShape filled={n <= shown} />
            </svg>
          </label>
        ))}
      </div>
      <span className="min-w-24 text-sm font-bold" aria-hidden>
        {shown ? `${shown}杯 ${WORDS[shown]}` : ""}
      </span>
    </div>
  );
}
