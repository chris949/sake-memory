"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { uploadSakeImage } from "@/app/actions";
import { shrinkImage } from "@/lib/shrink-image";

type Props = {
  /** いま選ばれている画像のURL。空なら画像なし。 */
  value: string;
  onChange: (url: string) => void;
  /** 購入リンクのページから見つけた画像の候補。 */
  candidates: string[];
  /** 候補の並びの下に置く操作(編集画面の「購入リンクから探す」など)。 */
  children?: ReactNode;
};

/**
 * 銘柄の画像を決める。候補から選ぶ、自分の写真を上げる、画像なしにする、のどれか。
 * 決めたURLは image_url としてフォームと一緒に送られる。
 */
export function ImagePicker({ value, onChange, candidates, children }: Props) {
  const [error, setError] = useState("");
  const [uploaded, setUploaded] = useState<string[]>([]);
  const [uploading, startUpload] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  // 上げた写真も候補に並べ、あとから選び直せるようにする
  // 読み込めなかった候補(店が外部からの表示を止めている画像など)は並べない
  const [broken, setBroken] = useState<string[]>([]);
  const choices = [...new Set([...uploaded, ...candidates])].filter((url) => !broken.includes(url));

  function upload(file: File | undefined) {
    if (!file) return;
    setError("");
    startUpload(async () => {
      const small = await shrinkImage(file);
      if (!small) {
        setError("この写真は読み込めませんでした。別の写真でお試しください。");
        return;
      }
      const formData = new FormData();
      formData.set("file", small, "photo.jpg");
      const result = await uploadSakeImage(formData);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setUploaded((current) => [result.url, ...current]);
      onChange(result.url);
    });
  }

  return (
    <div>
      <p className="label" id="image-label">
        画像 <span className="font-normal text-ink-soft">任意</span>
      </p>
      <input type="hidden" name="image_url" value={value} />

      {choices.length > 0 && (
        <ul aria-labelledby="image-label" className="mb-3 flex flex-wrap gap-2">
          {choices.map((url, index) => {
            const selected = url === value;
            return (
              <li key={url}>
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onChange(url)}
                  className={`block h-24 w-[4.5rem] overflow-hidden rounded-sm border bg-surface ${
                    selected ? "border-gosu outline outline-2 outline-gosu" : "border-line"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={url}
                    alt={`画像の候補 ${index + 1}${selected ? "(選択中)" : ""}`}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={() => setBroken((current) => [...current, url])}
                    className="h-full w-full object-contain"
                  />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            upload(e.target.files?.[0]);
            // 同じ写真を選び直しても反応するように、選択を空に戻す
            e.target.value = "";
          }}
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          className="btn btn-ghost"
        >
          {uploading ? "アップロード中…" : "写真をアップロード"}
        </button>
        {children}
        {value && (
          <button type="button" onClick={() => onChange("")} className="btn btn-ghost">
            画像なしにする
          </button>
        )}
      </div>

      <p className="hint mt-1.5">
        {choices.length > 1 && "使う画像を選べます。"}
        アップロードした写真は、だれでも見られます。顔や住所などの写り込みにご注意ください。
      </p>
      <p role="alert" className="error mt-1.5">
        {error}
      </p>
    </div>
  );
}
