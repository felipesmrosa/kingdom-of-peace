"use client";

import { useState } from "react";
import { signInWithGoogle, useAuth } from "@/lib/auth";
import { Button } from "./ui";

/** Tela inicial: o app só abre depois do login. */
export function LoginScreen() {
  const error = useAuth((s) => s.error);
  const [busy, setBusy] = useState(false);

  return (
    <div className="flex min-h-dvh flex-col justify-between px-6 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-16">
      <div>
        <div className="grid size-16 place-items-center rounded-3xl bg-royal text-3xl font-extrabold text-on-royal">
          K
        </div>
        <h1 className="mt-8 text-4xl font-extrabold leading-tight">Kingdom of Peace</h1>
        <p className="mt-3 max-w-xs text-lg text-muted">
          Seu calendário de treinos, com carga, séries e repetições. Entre pra abrir os seus.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <Button
          variant="primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await signInWithGoogle();
            setBusy(false);
          }}
        >
          {busy ? "Abrindo o Google..." : "Entrar com Google"}
        </Button>
        {error && (
          <p role="alert" className="rounded-2xl bg-rose/15 p-3 text-sm font-semibold text-rose">
            {error}
          </p>
        )}
        <p className="text-center text-sm text-muted">
          Seus treinos ficam salvos na sua conta e aparecem em qualquer aparelho.
        </p>
      </div>
    </div>
  );
}
