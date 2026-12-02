"use client";

import { useState } from "react";
import { longDate, todayKey } from "@/lib/dates";
import { useStore } from "@/lib/store";
import { IconTrash } from "@/components/icons";
import { Button, PageHeader } from "@/components/ui";
import type { MeasureKey } from "@/lib/types";

type Row = { label: string; keys: { key: MeasureKey; side?: string }[] };
const ROWS: Row[] = [
  { label: "Panturrilha", keys: [{ key: "calfL", side: "Esquerda" }, { key: "calfR", side: "Direita" }] },
  { label: "Braço", keys: [{ key: "armL", side: "Esquerdo" }, { key: "armR", side: "Direito" }] },
  { label: "Coxa", keys: [{ key: "thighL", side: "Esquerda" }, { key: "thighR", side: "Direita" }] },
  { label: "Peito", keys: [{ key: "chest" }] },
  { label: "Barriga", keys: [{ key: "waist" }] },
];
const NAMES: Record<MeasureKey, string> = {
  calfL: "Panturrilha esq.",
  calfR: "Panturrilha dir.",
  armL: "Braço esq.",
  armR: "Braço dir.",
  thighL: "Coxa esq.",
  thighR: "Coxa dir.",
  chest: "Peito",
  waist: "Barriga",
};
const ORDER = ROWS.flatMap((r) => r.keys.map((k) => k.key));
const fmt = (n: number) => String(n).replace(".", ",");

export default function MedidasPage() {
  const measures = useStore((s) => s.measures);
  const addMeasure = useStore((s) => s.addMeasure);
  const deleteMeasure = useStore((s) => s.deleteMeasure);

  const sorted = [...measures].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];

  // Já começa com as últimas medidas: no mês seguinte é só ajustar o que mudou.
  const [vals, setVals] = useState<Partial<Record<MeasureKey, string>>>(() => {
    const o: Partial<Record<MeasureKey, string>> = {};
    for (const k of ORDER) if (last?.values[k] !== undefined) o[k] = fmt(last.values[k]!);
    return o;
  });
  const [date, setDate] = useState(todayKey());

  const parsed = () => {
    const out: Partial<Record<MeasureKey, number>> = {};
    for (const k of ORDER) {
      const n = parseFloat((vals[k] ?? "").replace(",", "."));
      if (Number.isFinite(n) && n > 0 && n < 400) out[k] = Math.round(n * 10) / 10;
    }
    return out;
  };
  const filled = Object.keys(parsed()).length;

  const save = () => {
    if (filled === 0) return;
    addMeasure({ date, values: parsed() });
  };

  const field = "min-h-12 w-full rounded-2xl bg-bg px-4 text-base outline-none focus-visible:outline-2";

  return (
    <>
      <PageHeader title="Medidas do corpo" subtitle="Tudo em cm" back="/config" />
      <div className="flex flex-col gap-5 px-5">
        <section className="rounded-3xl bg-surface p-5">
          <h2 className="mb-3 text-lg font-bold">Anotar medidas</h2>
          <div className="flex flex-col gap-4">
            {ROWS.map((r) => (
              <div key={r.label}>
                <p className="mb-1 text-sm font-semibold">{r.label}</p>
                <div className="grid grid-cols-2 gap-3">
                  {r.keys.map(({ key, side }) => (
                    <label key={key} className={`flex flex-col gap-1 text-xs text-muted ${r.keys.length === 1 ? "col-span-1" : ""}`}>
                      {side ?? "cm"}
                      <input
                        className={field}
                        inputMode="decimal"
                        value={vals[key] ?? ""}
                        onChange={(e) => setVals((v) => ({ ...v, [key]: e.target.value }))}
                        placeholder="cm"
                        aria-label={`${NAMES[key]} em cm`}
                      />
                    </label>
                  ))}
                </div>
              </div>
            ))}
            <label className="flex flex-col gap-1 text-sm font-medium text-muted">
              Dia
              <input type="date" className={field} value={date} max={todayKey()} onChange={(e) => e.target.value && setDate(e.target.value)} />
            </label>
            <Button variant="primary" disabled={filled === 0} onClick={save}>
              Salvar medidas
            </Button>
          </div>
        </section>

        {first && last && first.id !== last.id && (
          <section className="rounded-3xl bg-surface p-5">
            <h2 className="text-lg font-bold">Evolução</h2>
            <p className="mb-3 text-sm text-muted">
              {longDate(first.date)} até {longDate(last.date)}
            </p>
            <ul className="flex flex-col divide-y divide-line">
              {ORDER.filter((k) => first.values[k] !== undefined && last.values[k] !== undefined).map((k) => {
                const d = Math.round((last.values[k]! - first.values[k]!) * 10) / 10;
                return (
                  <li key={k} className="flex items-center justify-between py-2.5">
                    <span className="font-medium">{NAMES[k]}</span>
                    <span className="num text-sm text-muted">
                      {fmt(first.values[k]!)} → {fmt(last.values[k]!)}{" "}
                      <b className={d > 0 ? "text-moss" : d < 0 ? "text-rose" : ""}>
                        ({d > 0 ? "+" : ""}
                        {fmt(d)})
                      </b>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <section className="rounded-3xl bg-surface p-5">
          <h2 className="mb-3 text-lg font-bold">Histórico</h2>
          {sorted.length === 0 ? (
            <p className="text-muted">Nada anotado ainda. Anota agora e repete uma vez por mês.</p>
          ) : (
            <ul className="flex flex-col gap-4">
              {[...sorted].reverse().map((m) => (
                <li key={m.id} className="rounded-2xl bg-bg p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="font-semibold">{longDate(m.date)}</p>
                    <button
                      aria-label={`Apagar medidas de ${longDate(m.date)}`}
                      onClick={() => window.confirm("Apagar essas medidas?") && deleteMeasure(m.id)}
                      className="grid size-10 place-items-center rounded-full text-muted active:bg-surface-2"
                    >
                      <IconTrash />
                    </button>
                  </div>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                    {ORDER.filter((k) => m.values[k] !== undefined).map((k) => (
                      <div key={k} className="flex justify-between gap-2">
                        <dt className="text-muted">{NAMES[k]}</dt>
                        <dd className="num font-semibold">{fmt(m.values[k]!)}</dd>
                      </div>
                    ))}
                  </dl>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
