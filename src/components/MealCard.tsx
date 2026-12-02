"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { todayKey } from "@/lib/dates";
import { compressPhoto, mealsInWeek, useMealPrefs } from "@/lib/meals";
import { useStore } from "@/lib/store";
import { IconChevronRight } from "./icons";
import { Button, Sheet } from "./ui";

/** Bolinhas da semana: cheias = refeições livres já usadas, vazias = o que ainda sobra. */
export function MealDots({ used, limit }: { used: number; limit: number }) {
  const total = Math.max(limit, used);
  return (
    <div className="flex flex-wrap gap-2" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`size-7 rounded-full border-2 ${
            i >= limit ? "border-rose bg-rose" : i < used ? "border-saffron bg-saffron" : "border-line bg-transparent"
          }`}
        />
      ))}
    </div>
  );
}

/** Cartão da tela Hoje: quantas refeições livres sobram na semana e um botão pra registrar. */
export function MealCard() {
  const meals = useStore((s) => s.meals);
  const perWeek = useMealPrefs((s) => s.perWeek);
  const [open, setOpen] = useState(false);
  const today = todayKey();
  const used = mealsInWeek(meals, today).length;
  const left = perWeek - used;

  const status =
    perWeek === 0
      ? "Sem refeição livre na semana."
      : left > 0
        ? `Sobram ${left} de ${perWeek} na semana`
        : left === 0
          ? "Usou todas da semana"
          : `Passou ${-left} do combinado`;

  return (
    <section aria-label="Refeição livre" className="rounded-3xl bg-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold">Refeição livre</h2>
          <p className={`text-sm ${left < 0 ? "font-semibold text-rose" : "text-muted"}`}>{status}</p>
        </div>
        <Link href="/refeicao" className="inline-flex min-h-9 shrink-0 items-center gap-1 text-sm font-semibold text-royal">
          Histórico
          <IconChevronRight width={16} height={16} />
        </Link>
      </div>
      {(perWeek > 0 || used > 0) && (
        <div className="mt-3">
          <MealDots used={used} limit={perWeek} />
        </div>
      )}
      <Button className="mt-4 w-full" onClick={() => setOpen(true)}>
        Registrar refeição livre
      </Button>
      <MealSheet open={open} onClose={() => setOpen(false)} />
    </section>
  );
}

/** Formulário de refeição livre: o que comeu, quantidade, kcal e foto (tudo opcional menos o "o que"). */
export function MealSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const addMeal = useStore((s) => s.addMeal);
  const [what, setWhat] = useState("");
  const [qty, setQty] = useState("");
  const [kcal, setKcal] = useState("");
  const [date, setDate] = useState(todayKey());
  const [photo, setPhoto] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setWhat("");
    setQty("");
    setKcal("");
    setPhoto(undefined);
    setErr(null);
    setDate(todayKey());
  };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setErr(null);
    try {
      setPhoto(await compressPhoto(file));
    } catch {
      setErr("Não consegui ler essa foto.");
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    const k = parseInt(kcal.replace(/\D/g, ""), 10);
    addMeal({
      date,
      what: what.trim() || "Refeição livre",
      qty: qty.trim(),
      kcal: Number.isFinite(k) ? k : null,
      ...(photo ? { photo } : {}),
    });
    reset();
    onClose();
  };

  const field = "min-h-12 w-full rounded-2xl bg-bg px-4 text-base outline-none focus-visible:outline-2";

  return (
    <Sheet open={open} onClose={onClose} title="Refeição livre">
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          O que você comeu
          <input className={field} value={what} onChange={(e) => setWhat(e.target.value)} placeholder="Ex.: pizza, hambúrguer, sorvete" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-sm font-medium text-muted">
            Quantidade (se souber)
            <input className={field} value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Ex.: 3 fatias" />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-muted">
            Kcal (se souber)
            <input className={field} inputMode="numeric" value={kcal} onChange={(e) => setKcal(e.target.value)} placeholder="Ex.: 900" />
          </label>
        </div>
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          Dia
          <input type="date" className={field} value={date} max={todayKey()} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </label>

        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
        {photo ? (
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo} alt="Foto da refeição" className="size-20 rounded-2xl object-cover" />
            <Button size="sm" onClick={() => setPhoto(undefined)}>
              Tirar foto
            </Button>
          </div>
        ) : (
          <Button onClick={() => fileRef.current?.click()} disabled={busy}>
            {busy ? "Carregando…" : "Tirar ou escolher foto"}
          </Button>
        )}
        {err && <p role="alert" className="text-sm font-semibold text-rose">{err}</p>}

        <Button variant="primary" onClick={save} disabled={busy}>
          Salvar
        </Button>
      </div>
    </Sheet>
  );
}
