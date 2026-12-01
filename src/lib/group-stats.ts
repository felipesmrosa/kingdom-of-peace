import type { MemberSummary, SummaryPoint } from "./summary";
import { addDays, shortDate, startOfWeekKey, todayKey } from "./dates";

export type Period = "week" | "month" | "total";

export const PERIOD_LABEL: Record<Period, string> = { week: "Semana", month: "Mês", total: "Total" };

/** Cores das pessoas no painel (variáveis do tema). */
export const MEMBER_COLORS = [
  "var(--royal)",
  "var(--moss)",
  "var(--saffron)",
  "var(--rose)",
  "var(--plum)",
  "var(--sky)",
];

export type Member = MemberSummary & { color: string; isMe: boolean; first: string };

export function decorate(list: MemberSummary[], order: string[], myUid: string): Member[] {
  const idx = (uid: string) => {
    const i = order.indexOf(uid);
    return i < 0 ? 999 : i;
  };
  return [...list]
    .sort((a, b) => idx(a.uid) - idx(b.uid))
    .map((m, i) => ({
      ...m,
      color: MEMBER_COLORS[i % MEMBER_COLORS.length],
      isMe: m.uid === myUid,
      first: (m.name || "Amigo").trim().split(/\s+/)[0],
    }));
}

export function periodStart(period: Period, today = todayKey()): string {
  if (period === "week") return startOfWeekKey(today);
  if (period === "month") return today.slice(0, 8) + "01";
  return "0000-00-00";
}

export type Totals = { count: number; minutes: number; volume: number; sets: number; cardio: number };

export function totalsFor(m: MemberSummary, from: string, to = "9999-99-99"): Totals {
  const t: Totals = { count: 0, minutes: 0, volume: 0, sets: 0, cardio: 0 };
  for (const s of m.sessions) {
    if (s.d < from || s.d > to) continue;
    t.count++;
    t.minutes += s.m;
    t.volume += s.v;
    t.sets += s.s;
    t.cardio += s.c;
  }
  return t;
}

export type WeekPoint = { key: string; label: string } & Totals;

/** Totais por semana nas últimas `n` semanas (a última é a semana atual). */
export function weeklySeries(m: MemberSummary, n = 12, today = todayKey()): WeekPoint[] {
  const thisWeek = startOfWeekKey(today);
  return Array.from({ length: n }, (_, k) => {
    const start = addDays(thisWeek, -7 * (n - 1 - k));
    return { key: start, label: shortDate(start), ...totalsFor(m, start, addDays(start, 6)) };
  });
}

export type ExerciseOption = { key: string; name: string; people: number };

/** Exercícios do grupo; os que mais gente treina vêm primeiro. */
export function exerciseOptions(members: MemberSummary[]): ExerciseOption[] {
  const map = new Map<string, ExerciseOption>();
  for (const m of members) {
    for (const [key, ex] of Object.entries(m.exercises)) {
      const cur = map.get(key);
      if (cur) cur.people++;
      else map.set(key, { key, name: ex.n, people: 1 });
    }
  }
  return [...map.values()].sort((a, b) => b.people - a.people || a.name.localeCompare(b.name, "pt-BR"));
}

export type LiftBest = {
  e1rm: number;
  weight: number;
  reps: number;
  date: string;
  /** ganho do 1RM estimado desde o primeiro registro, em % */
  gain: number | null;
  points: SummaryPoint[];
};

export function liftBest(m: MemberSummary, key: string): LiftBest | null {
  const p = m.exercises[key]?.p;
  if (!p || p.length === 0) return null;
  const bestE = p.reduce((a, b) => (b.e > a.e ? b : a));
  const heavy = p.reduce((a, b) => (b.w > a.w || (b.w === a.w && b.r > a.r) ? b : a));
  const first = p[0].e;
  return {
    e1rm: bestE.e,
    weight: heavy.w,
    reps: heavy.r,
    date: bestE.d,
    gain: p.length > 1 && first > 0 ? ((bestE.e - first) / first) * 100 : null,
    points: p,
  };
}

export const METRICS = {
  count: { label: "Treinos", unit: "treinos" },
  minutes: { label: "Tempo", unit: "min" },
  volume: { label: "Volume", unit: "kg" },
  streak: { label: "Sequência", unit: "seguidos" },
} as const;
export type MetricKey = keyof typeof METRICS;

export function metricValue(m: MemberSummary, metric: MetricKey, period: Period): number {
  if (metric === "streak") return m.streak;
  const t = totalsFor(m, periodStart(period));
  return metric === "count" ? t.count : metric === "minutes" ? t.minutes : t.volume;
}
