/*
 * 写真をブラウザの中で縮小する(アップロードの前に使う)。
 * 描き直して保存するので、撮影場所などの付帯情報(Exif)は残らない。
 */

const MAX_SIDE = 1200;
const TARGET_BYTES = 400_000;

function toJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}

/** 長辺 1200px までの JPEG にする。ブラウザが開けない画像なら null。 */
export async function shrinkImage(file: File): Promise<Blob | null> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return null;
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) return null;

  // 透明な部分は JPEG で黒くなるので、白で塗っておく
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  for (const quality of [0.85, 0.7, 0.55]) {
    const blob = await toJpeg(canvas, quality);
    if (blob && (blob.size <= TARGET_BYTES || quality === 0.55)) return blob;
  }
  return null;
}
