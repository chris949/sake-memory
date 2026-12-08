import type { PurchaseLink } from "@/lib/types";

/** ホスト名から、サイトのまとまり(example.com や example.co.jp)を取り出す。 */
function siteOf(url: string): string | null {
  try {
    const labels = new URL(url).hostname.toLowerCase().split(".");
    const twoLevel =
      /^(co|ne|or|ac|go|gr|ed|lg)$/.test(labels.at(-2) ?? "") && labels.at(-1) === "jp";
    return labels.slice(twoLevel ? -3 : -2).join(".");
  } catch {
    return null;
  }
}

/**
 * 銘柄の画像の出どころにあたる購入リンクを選ぶ(画像に「画像: 店名」と添えるため)。
 * - メンバーが上げた写真(uploadBase で始まるURL)には、出典を付けない。
 * - 画像と同じサイトの購入リンクがあれば、それを出典にする。
 * - なければ、購入リンクが1件だけのときに限り、それを出典にする
 *   (画像を別のサーバーに置いている店があるため)。判断できないときは付けない。
 */
export function imageCredit(
  imageUrl: string | null,
  links: PurchaseLink[],
  uploadBase: string,
): PurchaseLink | null {
  if (!imageUrl || (uploadBase && imageUrl.startsWith(uploadBase))) return null;
  const site = siteOf(imageUrl);
  if (!site) return null;
  return links.find((link) => siteOf(link.url) === site) ?? (links.length === 1 ? links[0] : null);
}
