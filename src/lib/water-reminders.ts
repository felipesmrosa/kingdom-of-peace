"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { todayKey } from "./dates";
import { useStore, waterGoalFor, waterMlOn } from "./store";

export type ReminderPrefs = {
  enabled: boolean;
  /** de quanto em quanto tempo avisar, em minutos */
  everyMin: number;
  /** horário (hora cheia) em que os lembretes começam e terminam */
  from: number;
  to: number;
  setPrefs: (p: Partial<Omit<ReminderPrefs, "setPrefs">>) => void;
};

/** Preferências de lembrete: ficam só neste aparelho (cada aparelho decide se quer avisos). */
export const useReminderPrefs = create<ReminderPrefs>()(
  persist(
    (set) => ({
      enabled: false,
      everyMin: 90,
      from: 8,
      to: 22,
      setPrefs: (p) => set(p),
    }),
    { name: "kop-water-prefs", version: 1, partialize: ({ enabled, everyMin, from, to }) => ({ enabled, everyMin, from, to }) }
  )
);

export const notificationsSupported = () => typeof window !== "undefined" && "Notification" in window;

const LAST_KEY = "kop-water-last";
const readLast = () => {
  try {
    return Number(localStorage.getItem(LAST_KEY)) || 0;
  } catch {
    return 0;
  }
};
export const markReminderNow = () => {
  try {
    localStorage.setItem(LAST_KEY, String(Date.now()));
  } catch {}
};

/** Notificação com vibração. Tocar nela abre o app em `url`. */
export async function notify(title: string, body: string, opts: { tag?: string; url?: string } = {}) {
  const options: NotificationOptions & { vibrate?: number[]; renotify?: boolean; silent?: boolean } = {
    body,
    icon: "/icons/icon-192.png",
    badge: "/icons/badge-96.png",
    tag: opts.tag ?? "agua",
    renotify: true,
    vibrate: [1500, 150, 1500, 150, 1500, 150, 1500, 150, 1500, 150, 2500],
    silent: false,
    data: { url: opts.url ?? "/agua" },
  };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) return void (await reg.showNotification(title, options));
  } catch {}
  try {
    new Notification(title, options);
  } catch {}
}

export const showWaterNotification = (title: string, body: string) => notify(title, body);

/** Pede permissão de notificação uma vez só (precisa ser chamado num toque do usuário). */
export function askNotificationOnce() {
  if (!notificationsSupported() || Notification.permission !== "default") return;
  try {
    if (localStorage.getItem("kop-asked-notif")) return;
    localStorage.setItem("kop-asked-notif", "1");
  } catch {}
  Notification.requestPermission().catch(() => {});
}

/**
 * Lembretes de água enquanto o app está aberto (ou em segundo plano no navegador).
 * Com o app totalmente fechado o celular não deixa o site avisar sozinho: isso exigiria um servidor.
 */
export function useWaterReminders() {
  useEffect(() => {
    if (!notificationsSupported()) return;
    const tick = () => {
      const prefs = useReminderPrefs.getState();
      if (!prefs.enabled || Notification.permission !== "granted") return;
      const now = new Date();
      const h = now.getHours() + now.getMinutes() / 60;
      if (h < prefs.from || h >= prefs.to) return;
      if (Date.now() - readLast() < prefs.everyMin * 60_000) return;
      const { water } = useStore.getState();
      const today = todayKey();
      const goal = waterGoalFor(water, today);
      const ml = waterMlOn(water, today);
      if (ml >= goal) return;
      markReminderNow();
      const left = goal - ml;
      showWaterNotification(
        "Hora de beber água",
        `Faltam ${left >= 1000 ? `${(left / 1000).toFixed(1).replace(".", ",")} L` : `${left} ml`} pra sua meta de hoje.`
      );
    };
    tick();
    const id = setInterval(tick, 5_000);
    // Outra janela/aba do app mudou os ajustes: relê, pra não continuar avisando com a regra antiga.
    const onStorage = (e: StorageEvent) => {
      if (e.key === "kop-water-prefs") void useReminderPrefs.persist.rehydrate();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      clearInterval(id);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
}
