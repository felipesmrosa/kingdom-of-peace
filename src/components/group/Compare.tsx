"use client";

import { useState } from "react";
import { formatDuration, formatVolume } from "@/lib/dates";
import { exerciseOptions, weeklySeries, type Member } from "@/lib/group-stats";
import { MultiLineChart, type Series } from "@/components/charts";
import { Avatar, Card, Chips } from "./bits";

type Kind = "count" | "minutes" | "volume" | "lift";

const KINDS: { id: Kind; label: string; unit: string }[] = [
  { id: "count", label: "Treinos", unit: "treinos" },
  { id: "minutes", label: "Tempo", unit: "min" },
  { id: "volume", label: "Volume", unit: "kg" },
  { id: "lift", label: "Carga", unit: "kg" },
];

/** Comparar: todo mundo no mesmo gráfico. */
export function Compare({ members }: { members: Member[] }) {
  const [kind, setKind] = useState<Kind>("count");
  const [hidden, setHidden] = useState<string[]>([]);
  const [ex, setEx] = useState<string | null>(null);
  const options = exerciseOptions(members);
  const exKey = ex && options.some((o) => o.key === ex) ? ex : options[0]?.key;
  const shown = members.filter((m) => !hidden.includes(m.uid));
  const toggle = (uid: string) =>
    setHidden((h) => (h.includes(uid) ? h.filter((x) => x !== uid) : members.length - h.length > 1 ? [...h, uid] : h));

  const weeks = 12;
  let labels: string[] = [];
  let series: Series[] = [];
  let averages: { m: Member; text: string }[] = [];

  if (kind === "lift") {
    // 1RM estimado ao longo das semanas: mantém o melhor até então
    const grid = weeklySeries(members[0], weeks);
    labels = grid.map((w) => w.label);
    series = shown.map((m) => {
      const pts = exKey ? (m.exercises[exKey]?.p ?? []) : [];
      let best: number | null = null;
      const values = grid.map((w, i) => {
        const end = i === grid.length - 1 ? "9999-99-99" : grid[i + 1].key;
        for (const p of pts) if (p.d < end && p.d >= (i === 0 ? "0000-00-00" : w.key) && (best === null || p.e > best)) best = p.e;
        return best;
      });
      return { id: m.uid, label: m.first, color: m.color, values };
    });
    averages = shown.map((m) => {
      const v = series.find((s) => s.id === m.uid)!.values.filter((x) => x !== null).slice(-1)[0];
      return { m, text: v ? `${Math.round(v)} kg` : "sem registro" };
    });
  } else {
    const data = shown.map((m) => ({ m, w: weeklySeries(m, weeks) }));
    labels = data[0]?.w.map((w) => w.label) ?? [];
    series = data.map(({ m, w }) => ({
      id: m.uid,
      label: m.first,
      color: m.color,
      values: w.map((x) => (kind === "count" ? x.count : kind === "minutes" ? x.minutes : Math.round(x.volume))),
    }));
    averages = data.map(({ m, w }) => {
      const sum = w.reduce((a, x) => a + (kind === "count" ? x.count : kind === "minutes" ? x.minutes : x.volume), 0) / weeks;
      return {
        m,
        text:
          kind === "count"
            ? `${sum.toFixed(1).replace(".", ",")} por semana`
            : kind === "minutes"
              ? `${formatDuration(Math.round(sum))} por semana`
              : `${formatVolume(sum)} por semana`,
      };
    });
  }
  const unit = KINDS.find((k) => k.id === kind)!.unit;

  return (
    <div className="flex flex-col gap-4">
      <Chips label="Medida" value={kind} onChange={setKind} items={KINDS.map((k) => ({ id: k.id, label: k.label }))} />

      {kind === "lift" && options.length > 0 && (
        <Chips label="Exercício" value={exKey ?? ""} onChange={setEx} items={options.map((o) => ({ id: o.key, label: o.name }))} />
      )}

      <Card
        title={kind === "lift" ? "1RM estimado" : `${KINDS.find((k) => k.id === kind)!.label} por semana`}
        hint={kind === "lift" ? "Melhor marca de cada um até a semana" : "Últimas 12 semanas. A última ainda está em andamento."}
      >
        <MultiLineChart title={KINDS.find((k) => k.id === kind)!.label} unit={unit} labels={labels} series={series} />
        <div role="group" aria-label="Quem aparece no gráfico" className="mt-4 flex flex-wrap gap-2">
          {members.map((m) => {
            const on = !hidden.includes(m.uid);
            return (
              <button
                key={m.uid}
                aria-pressed={on}
                onClick={() => toggle(m.uid)}
                className={`inline-flex min-h-10 items-center gap-2 rounded-full py-1 pl-1.5 pr-4 text-sm font-semibold transition ${on ? "bg-surface-2" : "bg-surface-2/50 text-muted line-through opacity-60"}`}
              >
                <Avatar m={m} size={24} />
                {m.isMe ? "Você" : m.first}
              </button>
            );
          })}
        </div>
      </Card>

      <Card title={kind === "lift" ? "Marca atual" : "Média"} hint={kind === "lift" ? undefined : "Das últimas 12 semanas"}>
        <ul className="flex flex-col gap-3">
          {averages.map(({ m, text }) => (
            <li key={m.uid} className="flex items-center gap-3">
              <Avatar m={m} size={30} />
              <span className="min-w-0 flex-1 truncate font-semibold">{m.isMe ? "Você" : m.first}</span>
              <span className="num font-bold">{text}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
