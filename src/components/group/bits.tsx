"use client";

import type { ReactNode } from "react";
import type { Member } from "@/lib/group-stats";

export function Avatar({ m, size = 40 }: { m: Pick<Member, "name" | "photo" | "color" | "first">; size?: number }) {
  const ring = { boxShadow: `0 0 0 3px ${m.color}`, width: size, height: size };
  return m.photo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={m.photo} alt="" referrerPolicy="no-referrer" className="shrink-0 rounded-full object-cover" style={ring} />
  ) : (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-full bg-surface-2 font-extrabold"
      style={{ ...ring, fontSize: size * 0.42 }}
    >
      {(m.first || "?").slice(0, 1).toUpperCase()}
    </span>
  );
}

/** Abas do painel: uma de cada vez, pra tela não ficar poluída. */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div role="tablist" aria-label="Painel do grupo" className="flex rounded-2xl bg-surface-2 p-1">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={`min-h-10 flex-1 rounded-xl px-1 text-sm font-bold transition ${
            value === t.id ? "bg-surface text-ink shadow-[0_1px_0_rgb(0_0_0/0.08)]" : "text-muted"
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** Opções em linha (período, métrica...). */
export function Chips<T extends string>({
  items,
  value,
  onChange,
  label,
}: {
  items: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
      {items.map((i) => (
        <button
          key={i.id}
          aria-pressed={value === i.id}
          onClick={() => onChange(i.id)}
          className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition ${
            value === i.id ? "bg-ink text-bg" : "bg-surface text-muted"
          }`}
        >
          {i.label}
        </button>
      ))}
    </div>
  );
}

export function Card({ title, hint, children }: { title?: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl bg-surface p-5">
      {title && <h2 className="text-lg font-bold">{title}</h2>}
      {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
      <div className={title ? "mt-4" : ""}>{children}</div>
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-3xl bg-surface p-5 text-muted">{children}</p>;
}
