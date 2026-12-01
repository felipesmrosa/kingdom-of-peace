"use client";

import { useState } from "react";
import { formatWeight } from "@/lib/dates";
import { exerciseOptions, liftBest, type Member } from "@/lib/group-stats";
import { Avatar, Card, Chips, Empty } from "./bits";

type By = "e1rm" | "weight";

/** Recordes: quem levanta mais em cada exercício. */
export function Records({ members }: { members: Member[] }) {
  const options = exerciseOptions(members);
  const [ex, setEx] = useState<string | null>(null);
  const [by, setBy] = useState<By>("e1rm");

  if (options.length === 0) {
    return <Empty>Ainda não há séries de trabalho registradas. Quando o grupo treinar, os recordes aparecem aqui.</Empty>;
  }
  const key = ex && options.some((o) => o.key === ex) ? ex : options[0].key;
  const name = options.find((o) => o.key === key)!.name;

  const rows = members
    .map((m) => ({ m, b: liftBest(m, key) }))
    .filter((r): r is { m: Member; b: NonNullable<ReturnType<typeof liftBest>> } => r.b !== null)
    .sort((a, b) => (by === "e1rm" ? b.b.e1rm - a.b.e1rm : b.b.weight - a.b.weight || b.b.reps - a.b.reps));
  const val = (b: (typeof rows)[number]["b"]) => (by === "e1rm" ? b.e1rm : b.weight);
  const max = Math.max(1, ...rows.map((r) => val(r.b)));
  const evolved = rows
    .filter((r) => r.b.gain !== null)
    .sort((a, b) => (b.b.gain ?? 0) - (a.b.gain ?? 0));
  const medals = ["🥇", "🥈", "🥉"];

  return (
    <div className="flex flex-col gap-4">
      <Chips
        label="Exercício"
        value={key}
        onChange={setEx}
        items={options.map((o) => ({ id: o.key, label: o.name }))}
      />

      <div className="flex rounded-2xl bg-surface p-1" role="group" aria-label="Critério">
        {(
          [
            ["e1rm", "1RM estimado"],
            ["weight", "Maior carga"],
          ] as [By, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            aria-pressed={by === id}
            onClick={() => setBy(id)}
            className={`min-h-10 flex-1 rounded-xl text-sm font-semibold ${by === id ? "bg-royal/15 text-royal" : "text-muted"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <Card title={name} hint={by === "e1rm" ? "Quanto cada um levantaria em 1 repetição, estimado pelas melhores séries" : "A série mais pesada de cada um"}>
        <ol className="flex flex-col gap-5">
          {rows.map((r, i) => (
            <li key={r.m.uid}>
              <div className="flex items-center gap-3">
                <span className="w-7 text-center text-xl" aria-label={`${i + 1}º lugar`}>
                  {medals[i] ?? <span className="num text-sm font-extrabold text-muted">{i + 1}</span>}
                </span>
                <Avatar m={r.m} size={34} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{r.m.isMe ? "Você" : r.m.first}</p>
                  <p className="text-xs text-muted">
                    {by === "e1rm" ? `melhor série ${formatWeight(r.b.weight)} × ${r.b.reps}` : `${r.b.reps} ${r.b.reps === 1 ? "repetição" : "repetições"}`}
                  </p>
                </div>
                <p className="num text-xl font-extrabold">{formatWeight(+val(r.b).toFixed(1))}</p>
              </div>
              <div className="ml-10 mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
                <div className="h-full rounded-full" style={{ width: `${(val(r.b) / max) * 100}%`, background: r.m.color }} />
              </div>
            </li>
          ))}
        </ol>
      </Card>

      {evolved.length > 1 && (
        <Card title="Quem mais evoluiu" hint="Ganho de 1RM desde o primeiro registro do exercício">
          <ol className="flex flex-col gap-3">
            {evolved.map((r) => (
              <li key={r.m.uid} className="flex items-center gap-3">
                <Avatar m={r.m} size={30} />
                <span className="min-w-0 flex-1 truncate font-semibold">{r.m.isMe ? "Você" : r.m.first}</span>
                <span className={`num rounded-full px-3 py-1 text-sm font-extrabold ${(r.b.gain ?? 0) >= 0 ? "bg-moss/15 text-moss" : "bg-rose/15 text-rose"}`}>
                  {(r.b.gain ?? 0) >= 0 ? "+" : ""}
                  {Math.round(r.b.gain ?? 0)}%
                </span>
              </li>
            ))}
          </ol>
        </Card>
      )}
    </div>
  );
}
