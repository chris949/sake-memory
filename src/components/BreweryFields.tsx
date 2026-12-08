"use client";

import { PREFECTURES } from "@/lib/prefectures";

export type BrewerySource = "page" | "sakenowa" | null;

type Props = {
  brewery: string;
  prefecture: string;
  /** 自動で入れた値の出どころ。手で直したら null に戻す。 */
  source: BrewerySource;
  onBrewery: (value: string) => void;
  onPrefecture: (value: string) => void;
};

const OPTIONAL = <span className="font-normal text-ink-soft">任意</span>;

/** 蔵元と都道府県の入力欄。自動で入れたときは、どこから取った値かを添える。 */
export function BreweryFields({ brewery, prefecture, source, onBrewery, onPrefecture }: Props) {
  return (
    <div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="brewery" className="label">
            蔵元 {OPTIONAL}
          </label>
          <input
            id="brewery"
            name="brewery"
            maxLength={100}
            autoComplete="off"
            value={brewery}
            onChange={(e) => onBrewery(e.target.value)}
            aria-describedby="brewery-source"
            className="field"
          />
        </div>
        <div>
          <label htmlFor="prefecture" className="label">
            都道府県 {OPTIONAL}
          </label>
          <select
            id="prefecture"
            name="prefecture"
            value={prefecture}
            onChange={(e) => onPrefecture(e.target.value)}
            aria-describedby="brewery-source"
            className="field"
          >
            <option value="">選択しない</option>
            {PREFECTURES.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </div>
      </div>
      <p id="brewery-source" className="hint mt-1.5" role="status">
        {source === "page" && "販売ページの記載から入れました。違っていたら直してください。"}
        {source === "sakenowa" && (
          <>
            銘柄名から
            <a
              href="https://sakenowa.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gosu underline underline-offset-4"
            >
              さけのわデータ
            </a>
            で調べて入れました。違っていたら直してください。
          </>
        )}
      </p>
    </div>
  );
}
