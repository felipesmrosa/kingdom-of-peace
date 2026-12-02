import type { Session } from "./types";

/** Texto do treino pra colar no WhatsApp (*negrito* e _itálico_): a melhor série de cada exercício. */
export function workoutText(s: Session): string {
  const [, m, d] = s.date.split("-");
  const lines: string[] = [`*${s.routineName.trim()} - ${d}/${m}*`, ""];
  for (const ex of s.exercises) {
    const name = ex.name.trim();
    if (ex.skipped) {
      lines.push(`*${name}* - _pulou_`);
      continue;
    }
    const work = ex.sets.filter((x) => x.done && !x.warmup);
    if (work.length === 0) continue;
    const best = work.reduce((a, b) => (b.weight > a.weight || (b.weight === a.weight && b.reps > a.reps) ? b : a));
    const kg = `${+best.weight.toFixed(2)}`.replace(".", ",");
    lines.push(`*${name}* - _${best.weight > 0 ? `${best.reps} reps de ${kg} kg` : `${best.reps} reps`}_`);
  }
  if (s.cardio) {
    if (s.cardio.skipped && !s.cardio.done) lines.push("*Cardio* - _pulou_");
    else if (s.cardio.doneMin > 0) lines.push(`*Cardio* - _${s.cardio.doneMin} min_`);
  }
  return lines.join("\n");
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const t = document.createElement("textarea");
      t.value = text;
      t.style.position = "fixed";
      t.style.opacity = "0";
      document.body.appendChild(t);
      t.select();
      const ok = document.execCommand("copy");
      t.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
