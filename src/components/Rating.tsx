/**
 * 評価は星ではなく「蛇の目のお猪口」で見せる。
 * 利き酒に使うお猪口を真上から見た形で、底の青い二重丸が注がれた一杯を表す。
 */

/** お猪口ひとつ(20×20)。filled なら底の蛇の目を描く。 */
export function CupShape({ filled, x = 0 }: { filled: boolean; x?: number }) {
  return (
    <g transform={`translate(${x} 0)`} fill="none" stroke="currentColor">
      <circle cx="10" cy="10" r="8.4" strokeWidth="1.4" />
      {filled && (
        <>
          <circle cx="10" cy="10" r="4.9" strokeWidth="2.3" />
          <circle cx="10" cy="10" r="1.5" fill="currentColor" stroke="none" />
        </>
      )}
    </g>
  );
}

function CupRow({ filled, className }: { filled: boolean; className: string }) {
  return (
    <svg viewBox="0 0 100 20" className={`block h-full ${className}`} aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => (
        <CupShape key={i} filled={filled} x={i * 20} />
      ))}
    </svg>
  );
}

/** 5杯のうち何杯ぶんの評価かを見せる。平均点のような小数は途中まで塗る。 */
export function Rating({ value, size = 16 }: { value: number; size?: number }) {
  const percent = Math.max(0, Math.min(100, (value / 5) * 100));
  return (
    <span
      role="img"
      aria-label={`評価 5点中${value}点`}
      className="relative inline-block shrink-0 align-middle"
      style={{ width: size * 5, height: size }}
    >
      <CupRow filled={false} className="text-cup" />
      <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${percent}%` }}>
        <span className="block h-full" style={{ width: size * 5 }}>
          <CupRow filled className="text-gosu" />
        </span>
      </span>
    </span>
  );
}

/** ロゴやログイン画面に使う、大きな蛇の目。 */
export function Janome({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden className="shrink-0">
      <circle cx="50" cy="50" r="48" className="fill-surface stroke-cup" strokeWidth="2" />
      <circle cx="50" cy="50" r="29" className="fill-none stroke-gosu" strokeWidth="13" />
      <circle cx="50" cy="50" r="9" className="fill-gosu" />
    </svg>
  );
}
