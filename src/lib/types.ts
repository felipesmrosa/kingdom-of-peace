/** Exercício planejado dentro de um treino (ex.: Supino reto, 4 séries de 8-10). */
export type PlannedExercise = {
  id: string;
  name: string;
  /** total de séries, contando as de aquecimento */
  sets: number;
  reps: string;
  /** quantas das séries (as primeiras) são de aquecimento. Treinos antigos não têm esse campo. */
  warmup?: number;
};

/** Cardio planejado no fim do treino (ex.: 30 min). */
export type PlannedCardio = {
  minutes: number;
};

/** Treino do plano (ex.: "Peito e tríceps"), repetido nos dias da semana escolhidos. */
export type Routine = {
  id: string;
  name: string;
  /** 0 = domingo ... 6 = sábado */
  weekdays: number[];
  exercises: PlannedExercise[];
  /** Quando existe, o treino termina com cardio. Treinos antigos não têm esse campo. */
  cardio?: PlannedCardio | null;
};

/** Cardio de um treino registrado. */
export type CardioLog = {
  /** meta em minutos */
  targetMin: number;
  /** minutos que você realmente fez */
  doneMin: number;
  done: boolean;
  /** marcou "não vou fazer hoje": o cardio não conta e o treino fecha sem aviso */
  skipped?: boolean;
  /** quando o temporizador foi iniciado; `null` se não está rodando */
  startedAt?: number | null;
};

export type SetLog = {
  id: string;
  /** carga em kg */
  weight: number;
  reps: number;
  done: boolean;
  /** série de aquecimento: não entra em volume, recordes nem na contagem de séries */
  warmup?: boolean;
};

export type ExerciseLog = {
  id: string;
  name: string;
  sets: SetLog[];
  /** "não vou fazer hoje": as séries ficam guardadas, mas não contam em nada */
  skipped?: boolean;
};

export type SessionStatus = "active" | "done" | "skipped";

/** Um dia de treino registrado: em andamento, feito ou marcado como "não fui". */
export type Session = {
  id: string;
  /** AAAA-MM-DD, no fuso do aparelho */
  date: string;
  routineId: string | null;
  routineName: string;
  status: SessionStatus;
  startedAt: number | null;
  endedAt: number | null;
  durationMin: number;
  exercises: ExerciseLog[];
  /** Presente só se o treino tem cardio. Registros antigos não têm esse campo. */
  cardio?: CardioLog | null;
  notes: string;
};

/** Água bebida em um dia. O id é a própria data. */
export type WaterDay = {
  id: string;
  /** AAAA-MM-DD */
  date: string;
  /** ml bebidos no dia */
  ml: number;
  /** meta do dia em ml (a meta de um dia vale até alguém mudar) */
  goal: number;
};

/** Uma refeição livre: o que foi comido, quanto (se souber), kcal (se souber) e uma foto opcional. */
export type FreeMeal = {
  id: string;
  /** AAAA-MM-DD */
  date: string;
  /** "slip" = furou a dieta (ponto negativo). Ausente = refeição livre combinada. */
  kind?: "free" | "slip";
  what: string;
  /** quantidade em texto livre (ex.: "2 fatias", "300 g"). Vazio se não souber. */
  qty: string;
  /** null quando não sabe */
  kcal: number | null;
  /** fotos pequenas já comprimidas (data URL JPEG), opcionais */
  photos?: string[];
  createdAt: number;
};

/** Medidas do corpo em cm. Cada chave é opcional: só entra o que foi medido. */
export const MEASURE_KEYS = ["calfL", "calfR", "armL", "armR", "thighL", "thighR", "chest", "waist"] as const;
export type MeasureKey = (typeof MEASURE_KEYS)[number];
export type BodyMeasure = {
  id: string;
  /** AAAA-MM-DD */
  date: string;
  values: Partial<Record<MeasureKey, number>>;
  createdAt: number;
};

export type BackupFile = {
  app: "kingdom-of-peace";
  version: 1;
  exportedAt: string;
  routines: Routine[];
  sessions: Session[];
  water?: WaterDay[];
  meals?: FreeMeal[];
  measures?: BodyMeasure[];
};
