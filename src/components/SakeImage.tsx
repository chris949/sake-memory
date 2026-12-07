/**
 * 銘柄の写真。写真がないときは、銘柄名を縦書きにした酒瓶の「ラベル」を代わりに見せる。
 * 隣に銘柄名の文字があるときは alt を空にして、読み上げの重複を避ける。
 */
export function SakeImage({
  name,
  url,
  alt,
  className = "",
}: {
  name: string;
  url: string | null;
  alt?: string;
  className?: string;
}) {
  if (url) {
    return (
      <div className={`overflow-hidden bg-surface ${className}`}>
        {/* 販売店などの外部画像をそのまま表示する */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt={alt ?? name}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="h-full w-full object-contain"
        />
      </div>
    );
  }

  // 「月白 純米吟醸」なら「月白」だけをラベルにする
  const label = Array.from(name.split(/[\s　]/)[0] || name)
    .slice(0, 4)
    .join("");
  return (
    <div
      aria-hidden
      className={`grid place-items-center overflow-hidden bg-surface-2 [container-type:size] ${className}`}
    >
      {/* 二重の枠で酒瓶のラベルに見立てる。文字は枠の高さに合わせて縮む */}
      <span className="whitespace-nowrap border border-ink bg-surface px-[0.55em] py-[0.8em] font-label text-[clamp(0.75rem,13cqh,1.5rem)] tracking-[0.2em] text-ink outline outline-1 outline-offset-2 outline-ink [writing-mode:vertical-rl]">
        {label}
      </span>
    </div>
  );
}
