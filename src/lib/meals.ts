"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { addDays, startOfWeekKey } from "./dates";
import type { FreeMeal } from "./types";

/** Quantas refeições livres por semana. Fica só neste aparelho. */
export const useMealPrefs = create<{ perWeek: number; setPerWeek: (n: number) => void }>()(
  persist(
    (set) => ({
      perWeek: 1,
      setPerWeek: (n) => set({ perWeek: Math.min(14, Math.max(0, Math.round(n))) }),
    }),
    { name: "kop-meal-prefs", version: 1, partialize: (s) => ({ perWeek: s.perWeek }) }
  )
);

/** Refeições livres da semana (segunda a domingo) em que `date` cai. */
export function mealsInWeek(meals: FreeMeal[], date: string): FreeMeal[] {
  const start = startOfWeekKey(date);
  const end = addDays(start, 6);
  return meals.filter((m) => m.date >= start && m.date <= end);
}

/** Reduz a foto pra caber no banco (uns 30–60 KB): lado maior de 640 px, JPEG. */
export async function compressPhoto(file: File, max = 640, quality = 0.6): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error("imagem inválida"));
      i.src = url;
    });
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.width * k));
    c.height = Math.max(1, Math.round(img.height * k));
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const isSlip = (m: FreeMeal) => m.kind === "slip";
