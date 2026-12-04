"use client";

import { useEffect, useState } from "react";
import { addDays, longDate, shortDate, startOfWeekKey, todayKey, WEEKDAY_SHORT, weekdayOf } from "@/lib/dates";
import { useStore, waterGoalFor, waterMlOn } from "@/lib/store";
import {
  markReminderNow,
  notificationsSupported,
  showWaterNotification,
  useReminderPrefs,
} from "@/lib/water-reminders";
import { BarChart } from "@/components/charts";
import { Button, PageHeader, Stepper, Switch } from "@/components/ui";
import { WaterRing } from "@/components/WaterRing";
import { WATER_QUICK } from "@/components/WaterCard";

// 10 segundos é só pra testar (o valor fica em minutos, por isso 10/60).
const EVERY = [
  { v: 10 / 60, label: "10 seg (teste)" },
  { v: 10, label: "10 min" },
  { v: 20, label: "20 min" },
  { v: 30, label: "30 min" },
  { v: 60, label: "1h" },
  { v: 90, label: "1h30" },
  { v: 120, label: "2h" },
  { v: 180, label: "3h" },
];

export default function AguaPage() {
  const water = useStore((s) => s.water);
  const addWater = useStore((s) => s.addWater);
  const setWaterGoal = useStore((s) => s.setWaterGoal);
  const prefs = useReminderPrefs();
  const today = todayKey();
  // Dia que está sendo editado (hoje por padrão; dá pra voltar e lançar o que esqueceu).
  const [day, setDay] = useState(today);
  const ml = waterMlOn(water, day);
  const goal = waterGoalFor(water, day);
  const goalToday = waterGoalFor(water, today);
  const dayLabel = day === today ? "Hoje" : day === addDays(today, -1) ? "Ontem" : longDate(day);
  const [custom, setCustom] = useState(250);
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">("default");
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    setPerm(notificationsSupported() ? Notification.permission : "unsupported");
  }, []);

  const days = Array.from({ length: 7 }, (_, i) => addDays(startOfWeekKey(day), i));
  const hit = days.filter((d) => d <= today && waterMlOn(water, d) >= waterGoalFor(water, d) && waterMlOn(water, d) > 0).length;
  const bars = days.map((d) => ({
    label: WEEKDAY_SHORT[weekdayOf(d)],
    value: Math.round((waterMlOn(water, d) / 1000) * 10) / 10,
    highlight: d === day,
  }));

  const toggleReminders = async (on: boolean) => {
    setNote(null);
    if (!on) return prefs.setPrefs({ enabled: false });
    if (!notificationsSupported()) {
      setNote("Esse navegador não permite notificações. No iPhone, instale o app na tela inicial primeiro.");
      return;
    }
    let p = Notification.permission;
    if (p === "default") p = await Notification.requestPermission();
    setPerm(p);
    if (p !== "granted") {
      setNote("As notificações estão bloqueadas. Libere nas configurações do navegador ou do celular pra esse app.");
      return;
    }
    markReminderNow();
    prefs.setPrefs({ enabled: true });
  };

  return (
    <>
      <PageHeader title="Água" subtitle={day === today ? "Meta de hoje" : `Meta de ${dayLabel.toLowerCase()}`} back="/" />
      <div className="flex flex-col gap-5 px-5">
        <div className="flex items-center justify-between rounded-3xl bg-surface p-2">
          <button
            aria-label="Dia anterior"
            onClick={() => setDay((d) => addDays(d, -1))}
            className="grid size-12 place-items-center rounded-2xl text-2xl font-bold active:bg-surface-2"
          >
            ‹
          </button>
          <div className="text-center">
            <p className="font-bold">{dayLabel}</p>
            {day !== today && (
              <button onClick={() => setDay(today)} className="min-h-8 text-sm font-semibold text-royal">
                Voltar pra hoje
              </button>
            )}
          </div>
          <button
            aria-label="Próximo dia"
            onClick={() => setDay((d) => (d < today ? addDays(d, 1) : d))}
            disabled={day >= today}
            className="grid size-12 place-items-center rounded-2xl text-2xl font-bold active:bg-surface-2 disabled:opacity-30"
          >
            ›
          </button>
        </div>

        <section className="rounded-3xl bg-surface p-5">
          <div className="flex items-center gap-5">
            <WaterRing ml={ml} goal={goal} />
            <div className="min-w-0 flex-1">
              <p className="num text-3xl font-extrabold">{ml} ml</p>
              <p className="text-sm text-muted">{ml >= goal ? "Meta batida" : `Faltam ${goal - ml} ml`}</p>
              <p className="mt-2 text-sm text-muted">
                <span className="num font-bold text-ink">{hit}</span> de 7 dias com a meta nessa semana
              </p>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-2">
            {WATER_QUICK.map((v) => (
              <button
                key={v}
                onClick={() => addWater(day, v)}
                aria-label={`Beber ${v} ml`}
                className="min-h-12 rounded-2xl bg-sky/15 text-base font-bold active:scale-[0.97]"
              >
                +{v}
              </button>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <div className="flex-1">
              <Stepper label="Outra quantidade (ml)" value={custom} onChange={setCustom} step={50} min={50} max={2000} tone="bg" />
            </div>
            <Button size="sm" onClick={() => addWater(day, custom)}>
              Adicionar
            </Button>
          </div>
          <button
            onClick={() => addWater(day, -WATER_QUICK[0])}
            disabled={ml === 0}
            className="mt-3 min-h-10 w-full rounded-2xl text-sm font-semibold text-muted disabled:opacity-40"
          >
            Desfazer {WATER_QUICK[0]} ml
          </button>
        </section>

        <section className="rounded-3xl bg-surface p-5">
          <h2 className="text-lg font-bold">Sua meta diária</h2>
          <p className="mt-1 text-sm text-muted">Vale de hoje em diante. O histórico mantém a meta de cada dia.</p>
          <div className="mt-3">
            <Stepper label="Meta de água (ml)" value={goalToday} onChange={(v) => setWaterGoal(v)} step={250} min={250} max={10000} tone="bg" />
          </div>
        </section>

        <section className="rounded-3xl bg-surface p-5">
          <h2 className="text-lg font-bold">Essa semana</h2>
          <p className="mb-2 text-sm text-muted">Litros por dia</p>
          <BarChart title="Água por dia" bars={bars} />
        </section>

        <section className="rounded-3xl bg-surface p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold">Lembretes</h2>
              <p className="mt-1 text-sm text-muted">Um aviso no celular pra lembrar de beber água, até bater a meta do dia.</p>
            </div>
            <Switch checked={prefs.enabled && perm === "granted"} onChange={toggleReminders} label="Lembretes de água" />
          </div>

          {prefs.enabled && perm === "granted" && (
            <div className="mt-4 flex flex-col gap-4">
              <div>
                <p className="mb-2 text-sm font-medium text-muted">Avisar a cada</p>
                <div className="grid grid-cols-4 gap-2">
                  {EVERY.map((e) => (
                    <button
                      key={e.v}
                      aria-pressed={prefs.everyMin === e.v}
                      onClick={() => prefs.setPrefs({ everyMin: e.v })}
                      className={`min-h-10 rounded-full px-1 text-sm font-semibold ${prefs.everyMin === e.v ? "bg-ink text-bg" : "bg-surface-2 text-muted"}`}
                    >
                      {e.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="mb-2 text-sm font-medium text-muted">Das</p>
                  <Stepper label="Hora de início" value={prefs.from} onChange={(v) => prefs.setPrefs({ from: Math.min(v, prefs.to - 1) })} min={0} max={22} tone="bg" />
                </div>
                <div>
                  <p className="mb-2 text-sm font-medium text-muted">Até as</p>
                  <Stepper label="Hora de fim" value={prefs.to} onChange={(v) => prefs.setPrefs({ to: Math.max(v, prefs.from + 1) })} min={1} max={24} tone="bg" />
                </div>
              </div>
              <Button
                size="sm"
                onClick={() => showWaterNotification("Hora de beber água", "Assim vai chegar o aviso no seu celular.")}
              >
                Mandar um aviso de teste
              </Button>
              <p className="rounded-2xl bg-surface-2 p-3 text-sm text-muted">
                Por enquanto os avisos chegam enquanto o app estiver aberto ou rodando em segundo plano. Com o app
                totalmente fechado o celular não deixa o site avisar sozinho.
              </p>
            </div>
          )}
          {note && (
            <p role="alert" className="mt-3 rounded-2xl bg-rose/15 p-3 text-sm font-semibold text-rose">
              {note}
            </p>
          )}
          {perm === "denied" && !note && (
            <p className="mt-3 rounded-2xl bg-rose/15 p-3 text-sm font-semibold text-rose">
              As notificações estão bloqueadas pra esse app. Libere nas configurações do navegador ou do celular.
            </p>
          )}
        </section>
      </div>
    </>
  );
}
