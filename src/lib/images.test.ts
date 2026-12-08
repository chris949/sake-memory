import { describe, expect, it } from "vitest";
import { detectImage } from "@/lib/images";

const bytes = (...values: number[]) => new Uint8Array([...values, 0, 0, 0, 0]);

describe("detectImage", () => {
  it("JPEG・PNG・WebP を中身で見分ける", () => {
    expect(detectImage(bytes(0xff, 0xd8, 0xff, 0xe0))?.ext).toBe("jpg");
    expect(detectImage(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))?.ext).toBe("png");
    const webp = new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ");
    expect(detectImage(webp)).toEqual({ ext: "webp", contentType: "image/webp" });
  });

  it("画像ではないもの、受け付けない形式は null", () => {
    expect(detectImage(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(detectImage(new TextEncoder().encode("GIF89a........"))).toBeNull();
    expect(detectImage(new TextEncoder().encode("RIFF\0\0\0\0WAVEfmt "))).toBeNull();
    expect(detectImage(new Uint8Array())).toBeNull();
  });
});
