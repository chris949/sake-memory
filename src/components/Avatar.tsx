export function Avatar({
  name,
  url,
  size = 32,
}: {
  name: string;
  url: string | null;
  size?: number;
}) {
  if (url) {
    return (
      // Discordの配信サーバーにある画像をそのまま表示する
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        className="shrink-0 rounded-full bg-surface-2 object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-full bg-surface-2 font-bold text-ink-soft"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {Array.from(name)[0] ?? "?"}
    </span>
  );
}
