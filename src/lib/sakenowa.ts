import "server-only";
import { PREFECTURES } from "@/lib/prefectures";
import { normalizeText } from "@/lib/search";

/*
 * 銘柄名から蔵元と都道府県を引く。もとにするのは「さけのわデータ」(https://sakenowa.com)。
 * 利用の条件は出典の表示。このデータで欄を補った画面には、出典へのリンクを出す。
 */

export type BreweryGuess = {
  brewery: string | null;
  prefecture: string | null;
  /** page: 販売ページの記載 / sakenowa: さけのわデータ */
  source: "page" | "sakenowa";
};

export type BrandEntry = { key: string; brewery: string; prefecture: string | null };

const API = "https://muro.sakenowa.com/sakenowa-data/api";
const KEEP_MS = 24 * 60 * 60 * 1000;

// 旧字体で書かれる銘柄を、さけのわデータ側の表記に寄せる(例: 冩樂 → 写楽)
const OLD_KANJI: Record<string, string> = {
  冩: "写",
  樂: "楽",
  國: "国",
  龍: "竜",
  櫻: "桜",
  萬: "万",
  壽: "寿",
  澤: "沢",
  齋: "斎",
  寶: "宝",
  禮: "礼",
};

/** 照合用に表記をならす。先頭の飾り(◇や【限定】など)と空白は落とす。 */
export function brandKey(text: string): string {
  return normalizeText(text)
    .replace(/^(?:\s|【[^】]*】|\[[^\]]*\]|[^\p{L}\p{N}])+/u, "")
    .replace(/\s+/g, "")
    .replace(/./gu, (ch) => OLD_KANJI[ch] ?? ch);
}

/** 名前の先頭が一致する銘柄を探す。複数あれば、長く一致したものを採る。 */
export function matchBrand(entries: BrandEntry[], name: string): BrandEntry | null {
  const key = brandKey(name);
  let best: BrandEntry | null = null;
  for (const entry of entries) {
    if (key.startsWith(entry.key) && entry.key.length > (best?.key.length ?? 0)) best = entry;
  }
  return best;
}

type Brand = { name?: string; breweryId?: number };
type Brewery = { id: number; name?: string; areaId?: number };
type Area = { id: number; name?: string };

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API}/${path}`, {
    signal: AbortSignal.timeout(6000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`sakenowa ${path}: ${res.status}`);
  return (await res.json()) as T;
}

async function loadEntries(): Promise<BrandEntry[]> {
  const [brands, breweries, areas] = await Promise.all([
    getJson<{ brands: Brand[] }>("brands"),
    getJson<{ breweries: Brewery[] }>("breweries"),
    getJson<{ areas: Area[] }>("areas"),
  ]);
  const areaNames = new Map(areas.areas.map((area) => [area.id, area.name ?? ""]));
  const breweryById = new Map(breweries.breweries.map((brewery) => [brewery.id, brewery]));

  const entries: BrandEntry[] = [];
  for (const brand of brands.brands) {
    const brewery = brand.breweryId ? breweryById.get(brand.breweryId) : undefined;
    const key = brandKey(brand.name ?? "");
    // 1文字の銘柄は、別の銘柄の先頭にたまたま一致しやすいので使わない
    if (!brewery?.name || key.length < 2) continue;
    const area = areaNames.get(brewery.areaId ?? -1) ?? "";
    entries.push({
      key,
      brewery: brewery.name.slice(0, 100),
      prefecture: PREFECTURES.includes(area) ? area : null,
    });
  }
  return entries;
}

// 一覧は数千件あるので、サーバーが動いているあいだは1日使い回す
let kept: { at: number; entries: Promise<BrandEntry[]> } | null = null;

/** 銘柄名(商品名でもよい)から蔵元と都道府県を引く。分からなければ null。 */
export async function lookupBrewery(name: string): Promise<BreweryGuess | null> {
  if (brandKey(name).length < 2) return null;

  if (!kept || Date.now() - kept.at > KEEP_MS) {
    kept = { at: Date.now(), entries: loadEntries() };
  }
  const current = kept;
  try {
    const hit = matchBrand(await current.entries, name);
    return hit ? { brewery: hit.brewery, prefecture: hit.prefecture, source: "sakenowa" } : null;
  } catch {
    // 取得に失敗したら覚えず、次の機会に取り直す
    if (kept === current) kept = null;
    return null;
  }
}
