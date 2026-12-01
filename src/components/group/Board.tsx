"use client";

import { useState } from "react";
import { formatDuration, formatVolume } from "@/lib/dates";
import { METRICS, PERIOD_LABEL, metricValue, totalsFor, periodStart, type Member, type MetricKey, type Period } from "@/lib/group-stats";
import { Avatar, Card, Chips, Empty } from "./bits";

const show = (metric: MetricKey, v: number) =>
  metric === "minutes" ? formatDuration(v) : metric === "volume" ? formatVolume(v) : String(v);

/** Placar: quem está na frente, no pódio e na lista. */
export function Board({ members }: { members: Member[] }) {
  const [period, setPeriod] = useState<Period>("week");
  const [metric, setMetric] = useState<MetricKey>("count");

  const rows = members
    .map((m) => ({ m, v: metricValue(m, metric, metric === "streak" ? "total" : period) }))
    .sort((a, b) => b.v - a.v || a.m.first.localeCompare(b.m.first, "pt-BR"));
  const max = Math.max(1, ...rows.map((r) => r.v));
  const anyone = rows.some((r) => r.v > 0);
  const podium = rows.length >= 2 && anyone ? rows.slice(0, 3) : [];
  // pódio: 2º à esquerda, 1º no meio, 3º à direita
  const order = podium.length === 3 ? [1, 0, 2] : podium.length === 2 ? [1, 0] : [];
  const heights = ["h-28", "h-20", "h-14"];

  return (
    <div className="flex flex-col gap-4">
      <Chips
        label="Medida"
        value={metric}
        onChange={setMetric}
        items={(Object.keys(METRICS) as MetricKey[]).map((k) => ({ id: k, label: METRICS[k].label }))}
      />
      {metric !== "streak" ? (
        <div className="flex rounded-2xl bg-surface p-1" role="group" aria-label="Período">
          {(Object.keys(PERIOD_LABEL) as Period[]).map((p) => (
            <button
              key={p}
              aria-pressed={period === p}
              onClick={() => setPeriod(p)}
              className={`min-h-10 flex-1 rounded-xl text-sm font-semibold ${period === p ? "bg-royal/15 text-royal" : "text-muted"}`}
            >
              {PERIOD_LABEL[p]}
            </button>
          ))}
        </div>
      ) : (
        <p className="px-1 text-sm text-muted">Dias de treino seguidos, sem furar nenhum dia planejado.</p>
      )}

      {podium.length > 0 && (
        <section aria-label="Pódio" className="rounded-3xl bg-surface px-4 pb-0 pt-6">
          <div className="flex items-end justify-center gap-3">
            {order.map((idx) => {
              const r = podium[idx];
              return (
                <div key={r.m.uid} className="flex w-[30%] flex-col items-center">
                  <Avatar m={r.m} size={idx === 0 ? 56 : 44} />
                  <p className="mt-2 w-full truncate text-center text-sm font-bold">{r.m.isMe ? "Você" : r.m.first}</p>
                  <p className="num text-sm font-semibold text-muted">{show(metric, r.v)}</p>
                  <div
                    className={`mt-2 grid w-full place-items-start justify-items-center rounded-t-2xl pt-2 text-2xl font-extrabold ${heights[idx]}`}
                    style={{ background: `color-mix(in srgb, ${r.m.color} 22%, transparent)` }}
                  >
                    {idx + 1}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {!anyone ? (
        <Empty>
          Ninguém treinou {metric === "streak" ? "ainda" : period === "week" ? "nessa semana" : period === "month" ? "nesse mês" : "ainda"}. O primeiro treino registrado abre o placar.
        </Empty>
      ) : (
        <Card title="Classificação">
          <ol className="flex flex-col gap-4">
            {rows.map((r, i) => (
              <li key={r.m.uid}>
                <div className="flex items-center gap-3">
                  <span className="num w-5 text-center text-sm font-extrabold text-muted">{i + 1}</span>
                  <Avatar m={r.m} size={34} />
                  <span className="min-w-0 flex-1 truncate font-semibold">
                    {r.m.first}
                    {r.m.isMe && <span className="ml-2 rounded-full bg-royal/15 px-2 py-0.5 text-xs font-bold text-royal">você</span>}
                  </span>
                  <span className="num font-extrabold">{show(metric, r.v)}</span>
                </div>
                <div className="ml-8 mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
                  <div className="h-full rounded-full" style={{ width: `${(r.v / max) * 100}%`, background: r.m.color }} />
                </div>
              </li>
            ))}
          </ol>
        </Card>
      )}

      <GroupTotals members={members} period={period} />
    </div>
  );
}

function GroupTotals({ members, period }: { members: Member[]; period: Period }) {
  const from = periodStart(period);
  const t = members.reduce(
    (a, m) => {
      const x = totalsFor(m, from);
      return { count: a.count + x.count, minutes: a.minutes + x.minutes, volume: a.volume + x.volume };
    },
    { count: 0, minutes: 0, volume: 0 }
  );
  return (
    <Card title="O grupo todo" hint={period === "week" ? "Nessa semana" : period === "month" ? "Nesse mês" : "Desde o começo"}>
      <dl className="grid grid-cols-3 divide-x divide-line text-center">
        <div>
          <dd className="num text-2xl font-extrabold">{t.count}</dd>
          <dt className="text-xs font-medium text-muted">treinos</dt>
        </div>
        <div>
          <dd className="num text-2xl font-extrabold">{formatDuration(t.minutes)}</dd>
          <dt className="text-xs font-medium text-muted">suando</dt>
        </div>
        <div>
          <dd className="num text-2xl font-extrabold">{formatVolume(t.volume)}</dd>
          <dt className="text-xs font-medium text-muted">levantados</dt>
        </div>
      </dl>
    </Card>
  );
}
