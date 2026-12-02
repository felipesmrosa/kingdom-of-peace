/** Anel de progresso da água. */
export function WaterRing({ ml, goal, size = 132 }: { ml: number; goal: number; size?: number }) {
  const pct = Math.min(1, goal > 0 ? ml / goal : 0);
  const r = 52;
  const c = 2 * Math.PI * r;
  const done = ml >= goal;
  const liters = (v: number) => (v / 1000).toFixed(v % 1000 === 0 ? 0 : 2).replace(/0$/, "").replace(".", ",");
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" role="img" aria-label={`${liters(ml)} litros de ${liters(goal)}`}>
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="12" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke={done ? "var(--moss)" : "var(--sky)"}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          style={{ transition: "stroke-dashoffset 0.4s ease" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <span className="num text-2xl font-extrabold leading-none">{liters(ml)}</span>
        <span className="mt-1 text-xs font-medium text-muted">de {liters(goal)} L</span>
      </div>
    </div>
  );
}
