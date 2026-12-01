"use client";

import { useState } from "react";
import { createGroup, joinGroup, normalizeCode, useGroup } from "@/lib/groups";
import { Button } from "@/components/ui";
import { Card } from "./bits";

/** Quem ainda não está num grupo: cria um ou entra com o código de um amigo. */
export function Setup() {
  const error = useGroup((s) => s.error);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"create" | "join" | null>(null);

  return (
    <div className="flex flex-col gap-4 px-5">
      <p className="text-muted">
        Crie um grupo com seus amigos pra ver o placar, a evolução e os recordes de todo mundo. Cada um
        compartilha só números: treinos, tempo, volume e cargas. Os detalhes dos treinos continuam só seus.
      </p>

      <Card title="Entrar com um código">
        <label htmlFor="group-code" className="mb-1 block text-sm font-medium text-muted">
          Código do grupo
        </label>
        <input
          id="group-code"
          value={code}
          onChange={(e) => setCode(normalizeCode(e.target.value).slice(0, 6))}
          placeholder="ABC123"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          className="num w-full rounded-2xl bg-bg p-4 text-center text-2xl font-extrabold tracking-[0.3em] outline-none placeholder:text-line"
        />
        <div className="mt-3">
          <Button
            variant="primary"
            className="w-full"
            disabled={code.length !== 6 || busy !== null}
            onClick={async () => {
              setBusy("join");
              await joinGroup(code);
              setBusy(null);
            }}
          >
            {busy === "join" ? "Entrando..." : "Entrar no grupo"}
          </Button>
        </div>
      </Card>

      <Card title="Criar um grupo novo">
        <label htmlFor="group-name" className="mb-1 block text-sm font-medium text-muted">
          Nome do grupo
        </label>
        <input
          id="group-name"
          value={name}
          maxLength={40}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ex.: Galera da academia"
          className="w-full rounded-2xl bg-bg p-4 text-base outline-none"
        />
        <div className="mt-3">
          <Button
            className="w-full"
            disabled={busy !== null}
            onClick={async () => {
              setBusy("create");
              await createGroup(name);
              setBusy(null);
            }}
          >
            {busy === "create" ? "Criando..." : "Criar grupo"}
          </Button>
        </div>
        <p className="mt-3 text-sm text-muted">Você recebe um código pra mandar pros amigos.</p>
      </Card>

      {error && (
        <p role="alert" className="rounded-2xl bg-rose/15 p-3 text-sm font-semibold text-rose">
          {error}
        </p>
      )}
    </div>
  );
}
