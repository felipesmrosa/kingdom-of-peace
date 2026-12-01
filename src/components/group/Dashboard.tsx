"use client";

import { useState } from "react";
import { decorate } from "@/lib/group-stats";
import { leaveGroup, MAX_MEMBERS, useGroup, type Group } from "@/lib/groups";
import type { MemberSummary } from "@/lib/summary";
import { Button, PageHeader, Sheet } from "@/components/ui";
import { Avatar, Tabs } from "./bits";
import { Board } from "./Board";
import { Compare } from "./Compare";
import { Evolution } from "./Evolution";
import { Records } from "./Records";

type Tab = "board" | "evolution" | "records" | "compare";

const TABS: { id: Tab; label: string }[] = [
  { id: "board", label: "Placar" },
  { id: "evolution", label: "Evolução" },
  { id: "records", label: "Recordes" },
  { id: "compare", label: "Comparar" },
];

export function Dashboard({
  group,
  summaries,
  myUid,
  onLeave,
}: {
  group: Group;
  summaries: MemberSummary[];
  myUid: string;
  onLeave?: () => Promise<boolean>;
}) {
  const [tab, setTab] = useState<Tab>("board");
  const [info, setInfo] = useState(false);
  const [copied, setCopied] = useState(false);
  const error = useGroup((s) => s.error);
  const members = decorate(summaries, group.memberUids, myUid);
  const waiting = group.memberUids.length - members.length;

  const invite = `Entra no meu grupo de treino no Kingdom of Peace! Código: ${group.id}\n${typeof window !== "undefined" ? window.location.origin : ""}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(invite);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };
  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ text: invite });
        return;
      } catch {}
    }
    copy();
  };

  return (
    <>
      <PageHeader
        title={group.name}
        subtitle={`${group.memberUids.length} ${group.memberUids.length === 1 ? "pessoa" : "pessoas"}`}
        right={
          <button
            onClick={() => setInfo(true)}
            aria-label="Convidar amigos e ver o grupo"
            className="flex min-h-11 items-center gap-1 rounded-2xl bg-surface px-1.5 pr-4 text-sm font-bold"
          >
            <span className="flex -space-x-2 pl-1">
              {members.slice(0, 3).map((m) => (
                <span key={m.uid} className="rounded-full ring-2 ring-surface">
                  <Avatar m={{ ...m, color: "var(--surface)" }} size={28} />
                </span>
              ))}
            </span>
            Convidar
          </button>
        }
      />

      <div className="flex flex-col gap-4 px-5">
        <div className="sticky top-0 z-10 -mx-5 bg-bg/95 px-5 pb-2 pt-1 backdrop-blur">
          <Tabs tabs={TABS} value={tab} onChange={setTab} />
        </div>

        {members.length === 0 ? (
          <p className="rounded-3xl bg-surface p-5 text-muted">
            Seu resumo está subindo. Em alguns segundos o painel aparece aqui.
          </p>
        ) : (
          <div role="tabpanel" className="flex flex-col gap-4">
            {tab === "board" && <Board members={members} />}
            {tab === "evolution" && <Evolution members={members} />}
            {tab === "records" && <Records members={members} />}
            {tab === "compare" && <Compare members={members} />}
            {waiting > 0 && (
              <p className="px-1 text-center text-sm text-muted">
                {waiting === 1 ? "1 amigo entrou" : `${waiting} amigos entraram`} no grupo mas ainda não publicou o resumo.
              </p>
            )}
          </div>
        )}
      </div>

      <Sheet open={info} onClose={() => setInfo(false)} title="Seu grupo">
        <p className="text-sm font-medium text-muted">Código de convite</p>
        <p className="num my-1 text-4xl font-extrabold tracking-[0.25em]">{group.id}</p>
        <p className="text-sm text-muted">
          Quem tiver o código entra no grupo (até {MAX_MEMBERS} pessoas). Mande só pra quem você quer no painel.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="primary" onClick={share}>
            Convidar
          </Button>
          <Button onClick={copy}>{copied ? "Copiado" : "Copiar"}</Button>
        </div>

        <h3 className="mb-2 mt-6 font-bold">Quem está no grupo</h3>
        <ul className="flex flex-col gap-3">
          {members.map((m) => (
            <li key={m.uid} className="flex items-center gap-3">
              <Avatar m={m} size={34} />
              <span className="min-w-0 flex-1 truncate font-semibold">{m.name || m.first}</span>
              {m.isMe && <span className="rounded-full bg-royal/15 px-2 py-0.5 text-xs font-bold text-royal">você</span>}
            </li>
          ))}
        </ul>
        <p className="mt-5 rounded-2xl bg-surface-2 p-3 text-sm text-muted">
          O grupo vê só números: treinos, tempo, volume e as melhores cargas. Séries, observações e nomes de
          treino não são compartilhados.
        </p>
        {error && (
          <p role="alert" className="mt-3 rounded-2xl bg-rose/15 p-3 text-sm font-semibold text-rose">
            {error}
          </p>
        )}
        <div className="mt-5">
          <Button
            variant="danger"
            className="w-full"
            onClick={async () => {
              if (!window.confirm("Sair do grupo? Seu resumo deixa de aparecer pros amigos.")) return;
              if (await (onLeave ?? leaveGroup)()) setInfo(false);
            }}
          >
            Sair do grupo
          </Button>
        </div>
      </Sheet>
    </>
  );
}
