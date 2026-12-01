"use client";

import { useAuth } from "@/lib/auth";
import { useGroup } from "@/lib/groups";
import { Dashboard } from "@/components/group/Dashboard";
import { Setup } from "@/components/group/Setup";
import { PageHeader } from "@/components/ui";

export default function GrupoPage() {
  const uid = useAuth((s) => s.user?.uid);
  const { status, group, members } = useGroup();

  if (status === "in" && group && uid) {
    return <Dashboard group={group} summaries={members} myUid={uid} />;
  }
  return (
    <>
      <PageHeader title="Grupo" subtitle="Treinar junto" />
      {status === "loading" ? <p className="px-5 text-muted">Carregando...</p> : <Setup />}
    </>
  );
}
