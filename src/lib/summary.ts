import type { Routine, Session } from "./types";
import { currentStreak, exerciseHistory, sessionVolume, setsDone, trainedExercises } from "./stats";
import { normName } from "./store";

/**
 * Resumo que cada pessoa publica pro grupo. Só números: nada de séries, observações ou
 * nomes de treino. É isso que os amigos enxergam.
 */
export type SummarySession = {
  /** data AAAA-MM-DD */
  d: string;
  /** minutos de treino */
  m: number;
  /** volume em kg (carga × repetições) */
  v: number;
  /** séries de trabalho feitas */
  s: number;
  /** minutos de cardio */
  c: number;
};

export type SummaryPoint = {
  /** data */
  d: string;
  /** maior carga */
  w: number;
  /** repetições na maior carga */
  r: number;
  /** 1RM estimado */
  e: number;
  /** volume do exercício no dia */
  v: number;
};

export type MemberSummary = {
  v: 1;
  uid: string;
  name: string;
  photo: string | null;
  updatedAt: number;
  streak: number;
  sessions: SummarySession[];
  exercises: Record<string, { n: string; p: SummaryPoint[] }>;
};

const MAX_POINTS = 400;
const round1 = (n: number) => Math.round(n * 10) / 10;

export function buildSummary(
  routines: Routine[],
  sessions: Session[],
  user: { uid: string; name: string; photo: string | null }
): Omit<MemberSummary, "updatedAt"> {
  const done = sessions.filter((s) => s.status === "done");
  const exercises: MemberSummary["exercises"] = {};
  for (const name of trainedExercises(done)) {
    const p = exerciseHistory(done, name)
      .slice(-MAX_POINTS)
      .map((x) => ({ d: x.date, w: x.maxWeight, r: x.repsAtMax, e: round1(x.e1rm), v: Math.round(x.volume) }));
    if (p.length) exercises[normName(name)] = { n: name.trim(), p };
  }
  return {
    v: 1,
    uid: user.uid,
    name: user.name,
    photo: user.photo,
    streak: currentStreak(routines, sessions),
    sessions: done
      .map((s) => ({
        d: s.date,
        m: Math.max(0, Math.round(s.durationMin)),
        v: Math.round(sessionVolume(s)),
        s: setsDone(s),
        c: s.cardio?.done ? Math.max(0, Math.round(s.cardio.doneMin)) : 0,
      }))
      .sort((a, b) => a.d.localeCompare(b.d)),
    exercises,
  };
}
