"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { MEASURE_KEYS } from "./types";
import type {
  BackupFile,
  CardioLog,
  ExerciseLog,
  BodyMeasure,
  FreeMeal,
  MeasureKey,
  Routine,
  Session,
  SessionStatus,
  SetLog,
  WaterDay,
} from "./types";
import { todayKey } from "./dates";
import { uid } from "./id";

export const DEFAULT_WATER_GOAL = 2500;

/** Meta de água que vale numa data: a do dia, ou a do dia anterior mais recente. */
export function waterGoalFor(water: WaterDay[], date: string): number {
  let best: WaterDay | null = null;
  for (const d of water) if (d.date <= date && (!best || d.date > best.date)) best = d;
  return best?.goal ?? DEFAULT_WATER_GOAL;
}

export const waterMlOn = (water: WaterDay[], date: string) => water.find((d) => d.date === date)?.ml ?? 0;

export const normName = (s: string) => s.trim().toLowerCase();

/** Séries feitas da última vez que o exercício foi treinado. */
export function lastSets(sessions: Session[], name: string, excludeId?: string): SetLog[] | null {
  const n = normName(name);
  const sorted = sessions
    .filter((s) => s.status === "done" && s.id !== excludeId)
    .sort((a, b) => b.date.localeCompare(a.date) || (b.endedAt ?? 0) - (a.endedAt ?? 0));
  for (const s of sorted) {
    const ex = s.exercises.find((e) => normName(e.name) === n);
    const done = ex && !ex.skipped ? ex.sets.filter((x) => x.done) : [];
    if (done.length > 0) return done;
  }
  return null;
}

function firstNumber(reps: string): number {
  const m = reps.match(/\d+/);
  return m ? parseInt(m[0], 10) : 10;
}

/** Quantas séries de aquecimento valem de verdade: nunca todas, sempre sobra ao menos uma de trabalho. */
export function warmupCount(sets: number, warmup: number | undefined): number {
  return Math.min(Math.max(0, Math.round(warmup ?? 0)), Math.max(0, Math.round(sets) - 1));
}

/** Monta os exercícios de um treino já com a carga e as reps da última vez. */
export function buildExercises(routine: Routine | null, sessions: Session[]): ExerciseLog[] {
  if (!routine) return [];
  return routine.exercises
    .filter((pe) => pe.name.trim())
    .map((pe) => {
      const prev = lastSets(sessions, pe.name) ?? [];
      // Aquecimento puxa do aquecimento da última vez; as séries de trabalho, das de trabalho.
      const prevWarm = prev.filter((x) => x.warmup);
      const prevWork = prev.filter((x) => !x.warmup);
      const count = Math.max(1, pe.sets);
      const warm = warmupCount(count, pe.warmup);
      const sets: SetLog[] = Array.from({ length: count }, (_, i) => {
        const isWarm = i < warm;
        const p = isWarm
          ? (prevWarm[i] ?? null)
          : (prevWork[i - warm] ?? prevWork[prevWork.length - 1] ?? null);
        return {
          id: uid(),
          weight: p?.weight ?? 0,
          reps: p?.reps ?? firstNumber(pe.reps),
          done: false,
          ...(isWarm ? { warmup: true } : {}),
        };
      });
      return { id: uid(), name: pe.name, sets };
    });
}

/** Cardio do treino, ainda por fazer. `null` quando o treino não tem cardio. */
export function buildCardio(routine: Routine | null): CardioLog | null {
  if (!routine?.cardio) return null;
  return { targetMin: routine.cardio.minutes, doneMin: 0, done: false, startedAt: null };
}

type State = {
  routines: Routine[];
  sessions: Session[];
  water: WaterDay[];
  meals: FreeMeal[];
  measures: BodyMeasure[];

  addMeal: (m: Omit<FreeMeal, "id" | "createdAt">) => void;
  deleteMeal: (id: string) => void;
  addMeasure: (m: Omit<BodyMeasure, "id" | "createdAt">) => void;
  deleteMeasure: (id: string) => void;
  addWater: (date: string, deltaMl: number) => void;
  setWaterGoal: (goalMl: number, date?: string) => void;

  addRoutine: (init?: Partial<Omit<Routine, "id">>) => string;
  updateRoutine: (id: string, fn: (r: Routine) => Routine) => void;
  deleteRoutine: (id: string) => void;

  startSession: (routineId: string | null, date?: string) => string;
  updateSession: (id: string, fn: (s: Session) => Session) => void;
  finishSession: (id: string, durationMin: number, notes: string) => void;
  discardSession: (id: string) => void;
  quickCheckin: (routineId: string | null, date: string, durationMin: number) => string;
  skipDay: (routineId: string, date: string) => void;
  deleteSession: (id: string) => void;

  importData: (raw: unknown) => boolean;
  resetAll: () => void;
};

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      routines: [],
      sessions: [],
      water: [],
      meals: [],
      measures: [],

      addMeal: (m) =>
        set((s) => ({ meals: [...s.meals, { ...m, id: uid(), createdAt: Date.now() }] })),
      addMeasure: (m) =>
        set((s) => ({ measures: [...s.measures, { ...m, id: uid(), createdAt: Date.now() }] })),
      deleteMeasure: (id) => set((s) => ({ measures: s.measures.filter((x) => x.id !== id) })),
      deleteMeal: (id) => set((s) => ({ meals: s.meals.filter((x) => x.id !== id) })),

      addRoutine: (init) => {
        const id = uid();
        const routine: Routine = {
          id,
          name: init?.name ?? "Novo treino",
          weekdays: init?.weekdays ?? [],
          exercises: init?.exercises ?? [],
          cardio: init?.cardio ?? null,
        };
        set((s) => ({ routines: [...s.routines, routine] }));
        return id;
      },

      updateRoutine: (id, fn) =>
        set((s) => ({ routines: s.routines.map((r) => (r.id === id ? fn(r) : r)) })),

      deleteRoutine: (id) => set((s) => ({ routines: s.routines.filter((r) => r.id !== id) })),

      startSession: (routineId, date = todayKey()) => {
        const existing = get().sessions.find((s) => s.status === "active");
        if (existing) return existing.id;
        const routine = get().routines.find((r) => r.id === routineId) ?? null;
        const session: Session = {
          id: uid(),
          date,
          routineId: routine?.id ?? null,
          routineName: routine?.name ?? "Treino livre",
          status: "active",
          startedAt: Date.now(),
          endedAt: null,
          durationMin: 0,
          exercises: buildExercises(routine, get().sessions),
          cardio: buildCardio(routine),
          notes: "",
        };
        set((s) => ({ sessions: [...s.sessions, session] }));
        return session.id;
      },

      updateSession: (id, fn) =>
        set((s) => ({ sessions: s.sessions.map((x) => (x.id === id ? fn(x) : x)) })),

      finishSession: (id, durationMin, notes) =>
        set((s) => ({
          sessions: s.sessions.map((x) =>
            x.id === id
              ? { ...x, status: "done", endedAt: Date.now(), durationMin: Math.max(1, Math.round(durationMin)), notes }
              : x
          ),
        })),

      discardSession: (id) => set((s) => ({ sessions: s.sessions.filter((x) => x.id !== id) })),

      quickCheckin: (routineId, date, durationMin) => {
        const routine = get().routines.find((r) => r.id === routineId) ?? null;
        const session: Session = {
          id: uid(),
          date,
          routineId: routine?.id ?? null,
          routineName: routine?.name ?? "Treino livre",
          status: "done",
          startedAt: null,
          endedAt: Date.now(),
          durationMin: Math.max(1, Math.round(durationMin)),
          exercises: buildExercises(routine, get().sessions),
          cardio: buildCardio(routine),
          notes: "",
        };
        set((s) => ({ sessions: [...s.sessions, session] }));
        return session.id;
      },

      skipDay: (routineId, date) => {
        const routine = get().routines.find((r) => r.id === routineId);
        if (!routine) return;
        const session: Session = {
          id: uid(),
          date,
          routineId: routine.id,
          routineName: routine.name,
          status: "skipped",
          startedAt: null,
          endedAt: null,
          durationMin: 0,
          exercises: [],
          notes: "",
        };
        set((s) => ({ sessions: [...s.sessions, session] }));
      },

      deleteSession: (id) => set((s) => ({ sessions: s.sessions.filter((x) => x.id !== id) })),

      addWater: (date, deltaMl) =>
        set((s) => {
          const cur = s.water.find((d) => d.id === date);
          const ml = Math.max(0, Math.round((cur?.ml ?? 0) + deltaMl));
          const next: WaterDay = { id: date, date, ml, goal: cur?.goal ?? waterGoalFor(s.water, date) };
          return { water: cur ? s.water.map((d) => (d.id === date ? next : d)) : [...s.water, next] };
        }),

      setWaterGoal: (goalMl, date = todayKey()) =>
        set((s) => {
          const goal = Math.min(10000, Math.max(250, Math.round(goalMl)));
          const cur = s.water.find((d) => d.id === date);
          const next: WaterDay = { id: date, date, ml: cur?.ml ?? 0, goal };
          return { water: cur ? s.water.map((d) => (d.id === date ? next : d)) : [...s.water, next] };
        }),

      importData: (raw) => {
        if (!raw || typeof raw !== "object") return false;
        const o = raw as Partial<BackupFile>;
        if (!Array.isArray(o.routines) || !Array.isArray(o.sessions)) return false;
        const routines = o.routines.map(sanitizeRoutine).filter((r): r is Routine => r !== null);
        const sessions = o.sessions.map(sanitizeSession).filter((x): x is Session => x !== null);
        const water = Array.isArray(o.water)
          ? o.water.map(sanitizeWater).filter((x): x is WaterDay => x !== null)
          : [];
        const meals = Array.isArray(o.meals)
          ? o.meals.map(sanitizeMeal).filter((x): x is FreeMeal => x !== null)
          : [];
        const measures = Array.isArray(o.measures)
          ? o.measures.map(sanitizeMeasure).filter((x): x is BodyMeasure => x !== null)
          : [];
        set({ routines, sessions, water, meals, measures });
        return true;
      },

      resetAll: () => set({ routines: [], sessions: [], water: [], meals: [], measures: [] }),
    }),
    {
      name: "kop-v1",
      version: 1,
      partialize: (s) => ({ routines: s.routines, sessions: s.sessions, water: s.water, meals: s.meals, measures: s.measures }),
    }
  )
);

/* ---------- validação do backup importado ---------- */

const STATUSES: SessionStatus[] = ["active", "done", "skipped"];
const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object";
const str = (x: unknown, fallback = "") => (typeof x === "string" ? x : fallback);
const num = (x: unknown, fallback = 0) => (typeof x === "number" && Number.isFinite(x) ? x : fallback);

export function sanitizeRoutine(x: unknown): Routine | null {
  if (!isObj(x) || typeof x.id !== "string") return null;
  return {
    id: x.id,
    name: str(x.name, "Treino"),
    weekdays: Array.isArray(x.weekdays)
      ? x.weekdays.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6)
      : [],
    exercises: Array.isArray(x.exercises)
      ? x.exercises.filter(isObj).map((e) => ({
          id: str(e.id, uid()),
          name: str(e.name, "Exercício"),
          sets: Math.max(1, num(e.sets, 3)),
          reps: str(e.reps, "10"),
          warmup: warmupCount(Math.max(1, num(e.sets, 3)), num(e.warmup)),
        }))
      : [],
    cardio: isObj(x.cardio) ? { minutes: Math.max(1, Math.round(num(x.cardio.minutes, 30))) } : null,
  };
}

export function sanitizeSession(x: unknown): Session | null {
  if (!isObj(x) || typeof x.id !== "string") return null;
  if (typeof x.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(x.date)) return null;
  if (!STATUSES.includes(x.status as SessionStatus)) return null;
  return {
    id: x.id,
    date: x.date,
    routineId: typeof x.routineId === "string" ? x.routineId : null,
    routineName: str(x.routineName, "Treino"),
    status: x.status as SessionStatus,
    startedAt: typeof x.startedAt === "number" ? x.startedAt : null,
    endedAt: typeof x.endedAt === "number" ? x.endedAt : null,
    durationMin: num(x.durationMin),
    cardio: isObj(x.cardio)
      ? {
          targetMin: Math.max(1, Math.round(num(x.cardio.targetMin, 30))),
          doneMin: Math.max(0, Math.round(num(x.cardio.doneMin))),
          done: x.cardio.done === true,
          ...(x.cardio.skipped === true && x.cardio.done !== true ? { skipped: true } : {}),
          startedAt: typeof x.cardio.startedAt === "number" ? x.cardio.startedAt : null,
        }
      : null,
    notes: str(x.notes),
    exercises: Array.isArray(x.exercises)
      ? x.exercises.filter(isObj).map((e) => ({
          id: str(e.id, uid()),
          name: str(e.name, "Exercício"),
          ...(e.skipped === true ? { skipped: true } : {}),
          sets: Array.isArray(e.sets)
            ? e.sets.filter(isObj).map((st) => ({
                id: str(st.id, uid()),
                weight: Math.max(0, num(st.weight)),
                reps: Math.max(0, num(st.reps)),
                done: st.done === true,
                ...(st.warmup === true ? { warmup: true } : {}),
              }))
            : [],
        }))
      : [],
  };
}

export function sanitizeWater(x: unknown): WaterDay | null {
  if (!isObj(x) || typeof x.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(x.date)) return null;
  return {
    id: x.date,
    date: x.date,
    ml: Math.max(0, Math.round(num(x.ml))),
    goal: Math.min(10000, Math.max(250, Math.round(num(x.goal, DEFAULT_WATER_GOAL)))),
  };
}

export function sanitizeMeal(x: unknown): FreeMeal | null {
  if (!isObj(x) || typeof x.id !== "string") return null;
  if (typeof x.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(x.date)) return null;
  const kcal = typeof x.kcal === "number" && Number.isFinite(x.kcal) && x.kcal >= 0 ? Math.round(x.kcal) : null;
  // `photo` (uma só) é o formato antigo; hoje são várias em `photos`.
  const rawPhotos = Array.isArray(x.photos) ? x.photos : typeof x.photo === "string" ? [x.photo] : [];
  const photos = rawPhotos
    .filter((p): p is string => typeof p === "string" && p.startsWith("data:image/"))
    .slice(0, 6);
  return {
    id: x.id,
    date: x.date,
    ...(x.kind === "slip" ? { kind: "slip" as const } : {}),
    what: str(x.what, x.kind === "slip" ? "Furei a dieta" : "Refeição livre"),
    qty: str(x.qty),
    kcal,
    ...(photos.length ? { photos } : {}),
    createdAt: num(x.createdAt),
  };
}

export function sanitizeMeasure(x: unknown): BodyMeasure | null {
  if (!isObj(x) || typeof x.id !== "string") return null;
  if (typeof x.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(x.date)) return null;
  const raw = isObj(x.values) ? x.values : {};
  const values: Partial<Record<MeasureKey, number>> = {};
  for (const k of MEASURE_KEYS) {
    const v = raw[k];
    if (typeof v === "number" && Number.isFinite(v) && v > 0 && v < 400) values[k] = Math.round(v * 10) / 10;
  }
  return { id: x.id, date: x.date, values, createdAt: num(x.createdAt) };
}
