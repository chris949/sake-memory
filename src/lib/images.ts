/** アップロードした銘柄の写真を置く、Supabase Storage の入れ物の名前。 */
export const IMAGE_BUCKET = "sake-images";

/** 受け付ける大きさの上限。ブラウザ側で縮小してから送るので、ふつうはこの数分の一に収まる。 */
export const MAX_IMAGE_BYTES = 1_500_000;

export type ImageKind = { ext: "jpg" | "png" | "webp"; contentType: string };

/**
 * ファイルの先頭を見て、画像の種類を確かめる。
 * 拡張子や申告された種類は偽れるので、中身で判定する。受け付けない形式なら null。
 */
export function detectImage(bytes: Uint8Array): ImageKind | null {
  const starts = (signature: number[], offset = 0) =>
    signature.every((byte, index) => bytes[offset + index] === byte);

  if (starts([0xff, 0xd8, 0xff])) return { ext: "jpg", contentType: "image/jpeg" };
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { ext: "png", contentType: "image/png" };
  }
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) {
    return { ext: "webp", contentType: "image/webp" };
  }
  return null;
}
