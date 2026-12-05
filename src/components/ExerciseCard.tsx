"use client";

import { useState } from "react";
import type { ExerciseLog, SetLog } from "@/lib/types";
import { uid } from "@/lib/id";
import { formatWeight } from "@/lib/dates";
import { IconCheck, IconTrash } from "./icons";
import { Stepper } from "./ui";

export function ExerciseCard({
  exercise,
  previous,
  onChange,
  onRemove,
  onSetDone,
}: {
  exercise: ExerciseLog;
  /** séries feitas na última vez que esse exercício foi treinado */
  previous: SetLog[] | null;
  onChange: (ex: ExerciseLog) => void;
  onRemove: () => void;
  onSetDone?: () => void;
}) {
  const [editing, setEditing] = useState(false);

  const patchSet = (id: string, patch: Partial<SetLog>) =>
    onChange({
      ...exercise,
      sets: exercise.sets.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });

  // Aquecimento fica separado: não entra na contagem de séries nem no "melhor da última vez".
  const workSets = exercise.sets.filter((s) => !s.warmup);
  const hasWarmup = exercise.sets.some((s) => s.warmup);

  const addSet = () => {
    const last = workSets[workSets.length - 1] ?? exercise.sets[exercise.sets.length - 1];
    onChange({
      ...exercise,
      sets: [
        ...exercise.sets,
        { id: uid(), weight: last?.weight ?? 0, reps: last?.reps ?? 10, done: false },
      ],
    });
  };

  /** Aquecimento sempre vem antes das séries de trabalho. */
  const addWarmup = () => {
    const warmCount = exercise.sets.filter((x) => x.warmup).length;
    const firstWork = workSets[0];
    // sugestão: metade da carga da primeira série de trabalho, em passos de 2,5 kg
    const weight = firstWork ? Math.round((firstWork.weight * 0.5) / 2.5) * 2.5 : 0;
    const sets = [...exercise.sets];
    sets.splice(warmCount, 0, { id: uid(), weight, reps: 10, done: false, warmup: true });
    onChange({ ...exercise, sets });
  };

  const removeSet = (id: string) => {
    const sets = exercise.sets.filter((x) => x.id !== id);
    onChange({ ...exercise, sets });
    if (sets.length === 0) setEditing(false);
  };

  const doneCount = workSets.filter((s) => s.done).length;
  const prevWork = previous?.filter((x) => !x.warmup) ?? [];
  const prevWarm = previous?.filter((x) => x.warmup) ?? [];
  const best =
    prevWork.length > 0
      ? prevWork.reduce((a, b) =>
          b.weight > a.weight || (b.weight === a.weight && b.reps > a.reps) ? b : a
        )
      : null;

  if (exercise.skipped) {
    return (
      <section className="rounded-3xl bg-surface p-4 opacity-80">
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-lg font-bold leading-snug">{exercise.name}</h3>
            <p className="text-sm text-muted">Você marcou que não vai fazer hoje. Não conta no treino.</p>
          </div>
          <span className="shrink-0 rounded-full bg-surface-2 px-3 py-1 text-sm font-bold text-muted">Pulado hoje</span>
        </header>
        <button
          type="button"
          onClick={() => onChange({ ...exercise, skipped: false })}
          className="mt-3 min-h-11 w-full rounded-2xl text-sm font-semibold text-muted"
        >
          Desfazer, vou fazer
        </button>
      </section>
    );
  }

  return (
    <section className="rounded-3xl bg-surface p-4">
      <header className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-bold leading-snug">{exercise.name}</h3>
          <p className="text-sm text-muted">
            {best
              ? `Última vez: ${prevWork.length} séries, melhor ${formatWeight(best.weight)} × ${best.reps}`
              : "Primeira vez que você registra esse"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="num rounded-full bg-surface-2 px-2.5 py-1 text-sm font-semibold">
            {doneCount}/{workSets.length}
          </span>
          <button
            type="button"
            aria-label={`Remover ${exercise.name}`}
            onClick={onRemove}
            className="grid size-9 place-items-center rounded-full text-muted active:bg-surface-2"
          >
            <IconTrash width={20} height={20} />
          </button>
        </div>
      </header>

      <div className="grid grid-cols-[1.5rem_1fr_1fr_2.75rem] gap-2 px-2 pb-1 text-xs font-medium text-muted">
        <span />
        <span className="text-center">Carga (kg)</span>
        <span className="text-center">Repetições</span>
        <span />
      </div>

      <div className="flex flex-col gap-2">
        {exercise.sets.map((s, i) => {
          const prevSet = exercise.sets[i - 1];
          // Numeração separada: aquecimento 1, 2... e séries de trabalho 1, 2...
          const n = exercise.sets.slice(0, i + 1).filter((x) => !!x.warmup === !!s.warmup).length;
          const labels = s.warmup
            ? { load: `Carga do aquecimento ${n}`, reps: `Repetições do aquecimento ${n}`, done: `Aquecimento ${n} feito` }
            : { load: `Carga da série ${n}`, reps: `Repetições da série ${n}`, done: `Série ${n} feita` };
          // Peso da mesma série na última vez (se não teve tantas séries, vale a última que teve).
          const pool = s.warmup ? prevWarm : prevWork;
          const prevOfSet = pool.length > 0 ? pool[Math.min(n, pool.length) - 1] : null;
          const showGroup = hasWarmup && (i === 0 || !!prevSet?.warmup !== !!s.warmup);
          return (
            <div key={s.id} className="flex flex-col gap-2">
              {showGroup && (
                <p className="px-2 pt-1 text-sm font-bold">{s.warmup ? "Aquecimento" : "Séries de trabalho"}</p>
              )}
              <div
                className={`grid grid-cols-[1.5rem_1fr_1fr_2.75rem] items-center gap-2 rounded-2xl p-2 transition-colors ${
                  editing ? "bg-rose/10" : s.done ? "bg-moss/15" : s.warmup ? "bg-saffron/20" : "bg-bg"
                }`}
              >
                <span className="num text-center text-sm font-bold text-muted">{n}</span>
                <Stepper
                  label={labels.load}
                  value={s.weight}
                  step={2.5}
                  onChange={(v) => patchSet(s.id, { weight: v })}
                />
                <Stepper
                  label={labels.reps}
                  value={s.reps}
                  step={1}
                  max={200}
                  onChange={(v) => patchSet(s.id, { reps: v })}
                />
                {editing ? (
                  <button
                    type="button"
                    aria-label={s.warmup ? `Excluir aquecimento ${n}` : `Excluir série ${n}`}
                    onClick={() => removeSet(s.id)}
                    className="grid size-11 place-items-center rounded-full bg-rose/15 text-rose active:scale-95"
                  >
                    <IconTrash width={22} height={22} />
                  </button>
                ) : (
                  <button
                    type="button"
                    aria-pressed={s.done}
                    aria-label={labels.done}
                    onClick={() => {
                      patchSet(s.id, { done: !s.done });
                      // Aquecimento também conta o descanso.
                      if (!s.done) onSetDone?.();
                    }}
                    className={`grid size-11 place-items-center rounded-full ${
                      s.done ? "pop bg-moss text-on-moss" : "bg-surface-2 text-muted"
                    }`}
                  >
                    <IconCheck width={22} height={22} />
                  </button>
                )}
              </div>
              {prevOfSet && (
                <p className="px-2 text-xs text-muted">Seu último peso foi: {formatWeight(prevOfSet.weight)}</p>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={addSet} className="min-h-11 rounded-2xl bg-surface-2 text-sm font-semibold">
          + Série
        </button>
        <button
          type="button"
          onClick={addWarmup}
          className="min-h-11 rounded-2xl bg-saffron/25 text-sm font-semibold"
        >
          + Aquecimento
        </button>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {exercise.sets.length > 0 ? (
          <button
            type="button"
            aria-pressed={editing}
            onClick={() => setEditing((v) => !v)}
            className={`min-h-11 rounded-2xl text-sm font-semibold ${editing ? "bg-rose/15 text-rose" : "text-muted"}`}
          >
            {editing ? "Pronto" : "Excluir séries"}
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={() => {
            setEditing(false);
            onChange({ ...exercise, skipped: true });
          }}
          className="min-h-11 rounded-2xl text-sm font-semibold text-muted"
        >
          Não vou fazer hoje
        </button>
      </div>
    </section>
  );
}
