"use client";

import { useState } from "react";
import { longDate, startOfWeekKey, todayKey } from "@/lib/dates";
import { isSlip, mealsInWeek, useMealPrefs } from "@/lib/meals";
import { useStore } from "@/lib/store";
import { MealDots, MealSheet } from "@/components/MealCard";
import { IconTrash } from "@/components/icons";
import { Button, PageHeader, Stepper } from "@/components/ui";

export default function RefeicaoPage() {
  const meals = useStore((s) => s.meals);
  const deleteMeal = useStore((s) => s.deleteMeal);
  const perWeek = useMealPrefs((s) => s.perWeek);
  const setPerWeek = useMealPrefs((s) => s.setPerWeek);
  const [open, setOpen] = useState<"free" | "slip" | null>(null);
  const [viewing, setViewing] = useState<string[] | null>(null);
  const today = todayKey();

  const weekAll = mealsInWeek(meals, today);
  const week = weekAll.filter((m) => !isSlip(m));
  const weekSlips = weekAll.length - week.length;
  const totalSlips = meals.filter(isSlip).length;
  const weekKcal = weekAll.reduce((a, m) => a + (m.kcal ?? 0), 0);

  // Histórico agrupado por semana, da mais recente pra mais antiga.
  const sorted = [...meals].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const groups: { start: string; items: typeof meals }[] = [];
  for (const m of sorted) {
    const start = startOfWeekKey(m.date);
    const g = groups.find((x) => x.start === start);
    if (g) g.items.push(m);
    else groups.push({ start, items: [m] });
  }

  return (
    <>
      <PageHeader title="Refeição livre" subtitle="O que você comeu fora do plano" back="/" />
      <div className="flex flex-col gap-5 px-5">
        <section className="rounded-3xl bg-surface p-5">
          <h2 className="text-lg font-bold">Essa semana</h2>
          <p className="mb-3 text-sm text-muted">
            {week.length} de {perWeek} usadas
            {weekKcal > 0 && <> · {weekKcal} kcal anotadas</>}
          </p>
          <MealDots used={week.length} limit={perWeek} />
          <p className={`mt-3 text-sm font-semibold ${weekSlips > 0 ? "text-rose" : "text-muted"}`}>
            {weekSlips === 0 ? "Nenhum furo na dieta essa semana" : weekSlips === 1 ? "1 furo na dieta essa semana" : `${weekSlips} furos na dieta essa semana`}
            {totalSlips > 0 && <span className="font-medium text-muted"> · {totalSlips} no total</span>}
          </p>
          <Button variant="primary" className="mt-4 w-full" onClick={() => setOpen("free")}>
            Registrar refeição livre
          </Button>
          <Button className="mt-2 w-full" onClick={() => setOpen("slip")}>
            Furei a dieta
          </Button>
        </section>

        <section className="rounded-3xl bg-surface p-5">
          <h2 className="text-lg font-bold">Quantas por semana</h2>
          <p className="mt-1 text-sm text-muted">Vale pra qualquer dia da semana, de segunda a domingo.</p>
          <div className="mt-3">
            <Stepper label="Refeições livres por semana" value={perWeek} onChange={setPerWeek} min={0} max={14} tone="bg" />
          </div>
        </section>

        {groups.length === 0 ? (
          <p className="rounded-3xl bg-surface p-5 text-muted">Nada registrado ainda. Quando comer algo fora do plano, anota aqui.</p>
        ) : (
          groups.map((g) => (
            <section key={g.start} className="rounded-3xl bg-surface p-5">
              <h2 className="mb-3 text-base font-bold">
                {g.start === startOfWeekKey(today) ? "Essa semana" : `Semana de ${longDate(g.start)}`}
                <span className="ml-2 text-sm font-medium text-muted">{g.items.filter((x) => !isSlip(x)).length} livres</span>
                {g.items.some(isSlip) && <span className="ml-2 text-sm font-semibold text-rose">{g.items.filter(isSlip).length} furos</span>}
              </h2>
              <ul className="flex flex-col gap-3">
                {g.items.map((m) => (
                  <li key={m.id} className="flex items-center gap-3">
                    {m.photos?.length ? (
                      <button type="button" onClick={() => setViewing(m.photos!)} aria-label="Ver fotos" className="relative size-16 shrink-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={m.photos[0]} alt="" className="size-16 rounded-2xl object-cover" />
                        {m.photos.length > 1 && (
                          <span className="absolute -bottom-1 -right-1 rounded-full bg-ink px-1.5 text-xs font-bold text-bg">
                            {m.photos.length}
                          </span>
                        )}
                      </button>
                    ) : (
                      <div className="grid size-16 shrink-0 place-items-center rounded-2xl bg-surface-2 text-2xl" aria-hidden="true">🍽️</div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">
                        {isSlip(m) && <span className="mr-1.5 rounded-full bg-rose px-2 py-0.5 text-xs font-bold text-white">Furou</span>}
                        {m.what}
                      </p>
                      <p className="text-sm text-muted">
                        {longDate(m.date)}
                        {m.qty && <> · {m.qty}</>}
                        {m.kcal !== null && <> · {m.kcal} kcal</>}
                      </p>
                    </div>
                    <button
                      aria-label={`Apagar ${m.what}`}
                      onClick={() => window.confirm(isSlip(m) ? "Apagar esse furo?" : "Apagar essa refeição livre?") && deleteMeal(m.id)}
                      className="grid size-10 shrink-0 place-items-center rounded-full text-muted active:bg-surface-2"
                    >
                      <IconTrash />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
      <MealSheet open={open !== null} kind={open ?? "free"} onClose={() => setOpen(null)} />
      {viewing && (
        <div role="dialog" aria-label="Fotos da refeição" className="fixed inset-0 z-50 flex flex-col gap-3 overflow-y-auto bg-black/90 p-4">
          <button onClick={() => setViewing(null)} className="min-h-12 self-end rounded-2xl bg-white/15 px-5 font-semibold text-white">
            Fechar
          </button>
          {viewing.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={src} alt={`Foto ${i + 1}`} className="w-full rounded-2xl" />
          ))}
        </div>
      )}
    </>
  );
}
