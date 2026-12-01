"use client";

import { useState } from "react";
import { formatDuration, formatVolume, formatWeight, shortDate } from "@/lib/dates";
import { exerciseOptions, liftBest, periodStart, totalsFor, weeklySeries, type Member } from "@/lib/group-stats";
import { BarChart, LineChart } from "@/components/charts";
import { Avatar, Card, Chips, Empty } from "./bits";

/** Evolução de uma pessoa por vez. */
export function Evolution({ members }: { members: Member[] }) {
  const mine = members.find((m) => m.isMe);
  const [uid, setUid] = useState<string>(mine?.uid ?? members[0]?.uid ?? "");
  const m = members.find((x) => x.uid === uid) ?? members[0];
  const [ex, setEx] = useState<string | null>(null);
  if (!m) return null;

  const weeks = weeklySeries(m, 12);
  const month = totalsFor(m, periodStart("month"));
  const total = totalsFor(m, periodStart("total"));
  const exercises = exerciseOptions([m]);
  const exKey = ex && m.exercises[ex] ? ex : exercises[0]?.key;
  const lift = exKey ? liftBest(m, exKey) : null;

  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="Pessoa" className="-mx-5 flex gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        {members.map((x) => (
          <button
            key={x.uid}
            aria-pressed={x.uid === m.uid}
            onClick={() => {
              setUid(x.uid);
              setEx(null);
            }}
            className={`flex w-16 shrink-0 flex-col items-center gap-1.5 rounded-2xl py-2 transition ${x.uid === m.uid ? "bg-surface" : "opacity-60"}`}
          >
            <Avatar m={x} size={40} />
            <span className="w-full truncate text-center text-xs font-bold">{x.isMe ? "Você" : x.first}</span>
          </button>
        ))}
      </div>

      <section className="rounded-3xl p-5" style={{ background: `color-mix(in srgb, ${m.color} 16%, var(--surface))` }}>
        <div className="flex items-center gap-3">
          <Avatar m={m} size={48} />
          <div className="min-w-0">
            <h2 className="truncate text-xl font-extrabold">{m.isMe ? "Sua evolução" : m.name}</h2>
            <p className="text-sm text-muted">
              {total.count} {total.count === 1 ? "treino registrado" : "treinos registrados"}
            </p>
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-3">
          <Stat label="treinos no mês" value={String(month.count)} />
          <Stat label="sequência" value={`${m.streak}`} />
          <Stat label="tempo no mês" value={formatDuration(month.minutes)} />
          <Stat label="volume no mês" value={formatVolume(month.volume)} />
        </dl>
      </section>

      {total.count === 0 ? (
        <Empty>{m.isMe ? "Você ainda" : `${m.first} ainda`} não registrou treinos. As curvas aparecem depois do primeiro.</Empty>
      ) : (
        <>
          <Card title="Treinos por semana" hint="Últimas 12 semanas. A última ainda está em andamento.">
            <BarChart
              title="Treinos por semana"
              bars={weeks.map((w, i) => ({ label: i % 2 === 1 || i === weeks.length - 1 ? w.label : "", value: w.count, highlight: i === weeks.length - 1 }))}
            />
          </Card>
          <Card title="Volume por semana" hint="Carga × repetições, sem aquecimento. A última semana ainda está em andamento.">
            <LineChart
              title="Volume por semana"
              unit="kg"
              points={weeks.map((w) => ({ label: w.label, value: Math.round(w.volume) }))}
            />
          </Card>
          <Card title="Carga por exercício">
            {exercises.length === 0 ? (
              <p className="text-muted">Nenhuma série de trabalho registrada ainda.</p>
            ) : (
              <>
                <Chips label="Exercício" value={exKey ?? ""} onChange={setEx} items={exercises.map((e) => ({ id: e.key, label: e.name }))} />
                {lift && (
                  <>
                    <div className="mb-3 mt-4 flex items-baseline justify-between gap-3">
                      <p className="num text-3xl font-extrabold">{formatWeight(lift.weight)}</p>
                      <p className="text-right text-sm text-muted">
                        melhor série · {lift.reps} rep.
                        {lift.gain !== null && (
                          <span className={`ml-2 font-bold ${lift.gain >= 0 ? "text-moss" : "text-rose"}`}>
                            {lift.gain >= 0 ? "+" : ""}
                            {Math.round(lift.gain)}% de 1RM
                          </span>
                        )}
                      </p>
                    </div>
                    <LineChart
                      title={`Carga no ${m.exercises[exKey!].n}`}
                      unit="kg"
                      points={lift.points.slice(-12).map((p) => ({ label: shortDate(p.d), value: p.w }))}
                    />
                  </>
                )}
              </>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-surface/70 p-3">
      <dd className="num text-2xl font-extrabold">{value}</dd>
      <dt className="text-xs font-medium text-muted">{label}</dt>
    </div>
  );
}
