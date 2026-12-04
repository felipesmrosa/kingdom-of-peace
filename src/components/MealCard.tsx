"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { todayKey } from "@/lib/dates";
import { compressPhoto, isSlip, mealsInWeek, useMealPrefs } from "@/lib/meals";
import { useStore } from "@/lib/store";
import { IconChevronRight } from "./icons";
import { Button, Sheet } from "./ui";

const MAX_PHOTOS = 6;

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
  const [open, setOpen] = useState<"free" | "slip" | null>(null);
  const today = todayKey();
  const week = mealsInWeek(meals, today);
  const used = week.filter((m) => !isSlip(m)).length;
  const slips = week.filter(isSlip).length;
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
      {slips > 0 && (
        <p className="mt-3 text-sm font-semibold text-rose">
          {slips === 1 ? "1 furo na dieta essa semana" : `${slips} furos na dieta essa semana`}
        </p>
      )}
      <Button className="mt-4 w-full" onClick={() => setOpen("free")}>
        Registrar refeição livre
      </Button>
      <Button className="mt-2 w-full" onClick={() => setOpen("slip")}>
        Furei a dieta
      </Button>
      <MealSheet open={open !== null} kind={open ?? "free"} onClose={() => setOpen(null)} />
    </section>
  );
}

/** Formulário de refeição livre: o que comeu, quantidade, kcal e foto (tudo opcional menos o "o que"). */
export function MealSheet({ open, onClose, kind = "free" }: { open: boolean; onClose: () => void; kind?: "free" | "slip" }) {
  const addMeal = useStore((s) => s.addMeal);
  const [what, setWhat] = useState("");
  const [qty, setQty] = useState("");
  const [kcal, setKcal] = useState("");
  const [date, setDate] = useState(todayKey());
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setWhat("");
    setQty("");
    setKcal("");
    setPhotos([]);
    setErr(null);
    setDate(todayKey());
  };

  const pick = async (files: FileList | null) => {
    const list = Array.from(files ?? []).slice(0, MAX_PHOTOS - photos.length);
    if (list.length === 0) return;
    setBusy(true);
    setErr(null);
    try {
      const done: string[] = [];
      for (const f of list) done.push(await compressPhoto(f));
      setPhotos((p) => [...p, ...done].slice(0, MAX_PHOTOS));
    } catch {
      setErr("Não consegui ler uma das fotos.");
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    const k = parseInt(kcal.replace(/\D/g, ""), 10);
    addMeal({
      date,
      ...(kind === "slip" ? { kind: "slip" as const } : {}),
      what: what.trim() || (kind === "slip" ? "Furei a dieta" : "Refeição livre"),
      qty: qty.trim(),
      kcal: Number.isFinite(k) ? k : null,
      ...(photos.length ? { photos } : {}),
    });
    reset();
    onClose();
  };

  const field = "min-h-12 w-full rounded-2xl bg-bg px-4 text-base outline-none focus-visible:outline-2";

  return (
    <Sheet open={open} onClose={onClose} title={kind === "slip" ? "Furei a dieta" : "Refeição livre"}>
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          O que você comeu
          <input className={field} value={what} onChange={(e) => setWhat(e.target.value)} placeholder={kind === "slip" ? "Ex.: bolo, refrigerante, lanche" : "Ex.: pizza, hambúrguer, sorvete"} />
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

        {/* Câmera (tira na hora) e galeria (várias de uma vez) */}
        <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { void pick(e.target.files); e.target.value = ""; }} />
        <input ref={galRef} type="file" accept="image/*" multiple hidden onChange={(e) => { void pick(e.target.files); e.target.value = ""; }} />
        {photos.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {photos.map((src, i) => (
              <li key={i} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={`Foto ${i + 1}`} className="size-20 rounded-2xl object-cover" />
                <button
                  type="button"
                  aria-label={`Remover foto ${i + 1}`}
                  onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))}
                  className="absolute -right-1.5 -top-1.5 grid size-7 place-items-center rounded-full bg-ink text-sm font-bold text-bg"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={() => camRef.current?.click()} disabled={busy || photos.length >= MAX_PHOTOS}>
            {busy ? "Carregando…" : "Tirar foto"}
          </Button>
          <Button onClick={() => galRef.current?.click()} disabled={busy || photos.length >= MAX_PHOTOS}>
            Da galeria
          </Button>
        </div>
        {photos.length >= MAX_PHOTOS && <p className="text-sm text-muted">Máximo de {MAX_PHOTOS} fotos.</p>}
        {err && <p role="alert" className="text-sm font-semibold text-rose">{err}</p>}

        <Button variant="primary" onClick={save} disabled={busy}>
          Salvar
        </Button>
      </div>
    </Sheet>
  );
}
