"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { signInWithGoogle, signOutUser, useAuth } from "@/lib/auth";
import { testPush, type TestStep } from "@/lib/push";
import { useTheme, type ThemeChoice } from "@/lib/theme";
import { todayKey } from "@/lib/dates";
import type { BackupFile } from "@/lib/types";
import { Button, PageHeader } from "@/components/ui";

export default function ConfigPage() {
  const routines = useStore((s) => s.routines);
  const sessions = useStore((s) => s.sessions);
  const water = useStore((s) => s.water);
  const meals = useStore((s) => s.meals);
  const measures = useStore((s) => s.measures);
  const importData = useStore((s) => s.importData);
  const resetAll = useStore((s) => s.resetAll);
  const fileRef = useRef<HTMLInputElement>(null);
  const auth = useAuth();
  const [theme, setTheme] = useTheme();
  const [signing, setSigning] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testSteps, setTestSteps] = useState<TestStep[] | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const exportBackup = () => {
    const data: BackupFile = {
      app: "kingdom-of-peace",
      version: 1,
      exportedAt: new Date().toISOString(),
      routines,
      sessions,
      water,
      meals,
      measures,
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `kingdom-of-peace-backup-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage({ ok: true, text: "Backup baixado. Guarde o arquivo num lugar seguro." });
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const raw = JSON.parse(await file.text());
      if (!window.confirm("Importar esse backup? Ele substitui tudo o que está salvo agora neste aparelho.")) return;
      if (importData(raw)) {
        setMessage({ ok: true, text: "Backup importado. Seus treinos e registros voltaram." });
      } else {
        setMessage({ ok: false, text: "Esse arquivo não parece um backup do Kingdom of Peace." });
      }
    } catch {
      setMessage({ ok: false, text: "Não consegui ler esse arquivo. Escolha um backup .json baixado pelo app." });
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const reset = () => {
    const where = auth.status === "in" ? "deste aparelho e da nuvem" : "deste aparelho";
    if (!window.confirm(`Apagar todos os treinos e registros ${where}? Isso não dá pra desfazer.`)) return;
    resetAll();
    setMessage({ ok: true, text: "Tudo apagado." });
  };

  return (
    <>
      <PageHeader title="Ajustes" back="/" />

      <div className="flex flex-col gap-5 px-5">
        <section className="rounded-3xl bg-surface p-5">
          <h2 className="text-lg font-bold">Conta e nuvem</h2>
          {auth.status === "in" && auth.user ? (
            <>
              <div className="mt-3 flex items-center gap-3">
                {auth.user.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={auth.user.photo} alt="" referrerPolicy="no-referrer" className="size-11 rounded-full" />
                ) : (
                  <span className="grid size-11 place-items-center rounded-full bg-royal text-lg font-bold text-on-royal">
                    {(auth.user.name || auth.user.email || "?").slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate font-bold">{auth.user.name || "Conta Google"}</p>
                  <p className="truncate text-sm text-muted">{auth.user.email}</p>
                </div>
              </div>
              <p
                role="status"
                className={`mt-3 rounded-2xl p-3 text-sm font-semibold ${
                  auth.sync === "error" ? "bg-rose/15 text-rose" : "bg-moss/15 text-ink"
                }`}
              >
                {auth.sync === "ok" && "Salvo na nuvem. Seus treinos aparecem em qualquer aparelho em que você entrar."}
                {auth.sync === "syncing" && "Sincronizando com a nuvem..."}
                {auth.sync === "error" &&
                  "Não consegui sincronizar. Seus dados continuam salvos neste aparelho e sobem quando der."}
                {auth.sync === "off" && "Conectando..."}
              </p>
              <div className="mt-4">
                <Button onClick={() => signOutUser()}>Sair da conta</Button>
              </div>
            </>
          ) : (
            <>
              <p className="mt-1 text-sm text-muted">
                Entre com o Google pra guardar seus treinos na nuvem. Assim você não perde nada ao trocar de
                celular, e o que já está neste aparelho sobe junto. Sem entrar, o app continua funcionando
                normalmente, só neste aparelho.
              </p>
              <div className="mt-4">
                <Button
                  variant="primary"
                  disabled={signing || auth.status === "loading"}
                  onClick={async () => {
                    setSigning(true);
                    await signInWithGoogle();
                    setSigning(false);
                  }}
                >
                  {signing ? "Abrindo o Google..." : "Entrar com Google"}
                </Button>
              </div>
              {auth.error && (
                <p role="alert" className="mt-3 rounded-2xl bg-rose/15 p-3 text-sm font-semibold text-rose">
                  {auth.error}
                </p>
              )}
            </>
          )}
        </section>

        <Link href="/medidas" className="flex min-h-14 items-center justify-between rounded-3xl bg-surface p-5 text-lg font-bold">
          Medidas do corpo
          <span aria-hidden="true" className="text-muted">›</span>
        </Link>

        <section className="rounded-3xl bg-surface p-5">
          <h2 className="text-lg font-bold">Aparência</h2>
          <p className="mt-1 text-sm text-muted">Automático segue o tema do celular. A escolha vale só neste aparelho.</p>
          <div role="radiogroup" aria-label="Tema" className="mt-3 flex rounded-2xl bg-surface-2 p-1">
            {(
              [
                ["auto", "Automático"],
                ["light", "Claro"],
                ["dark", "Escuro"],
              ] as [ThemeChoice, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                role="radio"
                aria-checked={theme === id}
                onClick={() => setTheme(id)}
                className={`min-h-11 flex-1 rounded-xl text-sm font-bold ${
                  theme === id ? "bg-surface text-ink shadow-[0_1px_0_rgb(0_0_0/0.08)]" : "text-muted"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-3xl bg-surface p-5">
          <h2 className="text-lg font-bold">Avisos no celular</h2>
          <p className="mt-1 text-sm text-muted">
            Testa o aviso que chega com o app em segundo plano (fim do descanso). Toque no botão e, em seguida,
            saia do app ou bloqueie a tela. Em 15 segundos deve chegar uma notificação com vibração.
          </p>
          <div className="mt-4">
            <Button
              disabled={testing}
              onClick={async () => {
                setTesting(true);
                setTestSteps(await testPush(15));
                setTesting(false);
              }}
            >
              {testing ? "Testando..." : "Testar aviso em 15 segundos"}
            </Button>
          </div>
          {testSteps && (
            <ul className="mt-3 flex flex-col gap-2" role="status">
              {testSteps.map((st, i) => (
                <li
                  key={i}
                  className={`rounded-2xl p-3 text-sm font-semibold ${st.ok ? "bg-moss/15" : "bg-rose/15 text-rose"}`}
                >
                  {st.ok ? "Ok. " : "Falhou. "}
                  {st.text}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-3xl bg-surface p-5">
          <h2 className="text-lg font-bold">Seus dados</h2>
          <p className="mt-1 text-sm text-muted">
            {auth.status === "in"
              ? "Seus dados ficam neste aparelho e na nuvem. Mesmo assim, vale baixar um backup de vez em quando."
              : "Sem conta, tudo fica salvo só neste aparelho. Se trocar de celular ou limpar os dados do navegador, você perde tudo. Entre na conta acima ou baixe um backup de vez em quando."}
          </p>
          <p className="num mt-3 text-sm">
            <span className="font-bold">{routines.length}</span> treinos no plano,{" "}
            <span className="font-bold">{sessions.filter((s) => s.status === "done").length}</span> treinos registrados.
          </p>
          <div className="mt-4 flex flex-col gap-2">
            <Button variant="primary" onClick={exportBackup}>
              Baixar backup
            </Button>
            <Button onClick={() => fileRef.current?.click()}>Importar backup</Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              aria-label="Escolher arquivo de backup"
              onChange={(e) => onFile(e.target.files?.[0])}
            />
          </div>
          {message && (
            <p
              role="status"
              className={`mt-3 rounded-2xl p-3 text-sm font-semibold ${
                message.ok ? "bg-moss/15 text-ink" : "bg-rose/15 text-rose"
              }`}
            >
              {message.text}
            </p>
          )}
        </section>

        <section className="rounded-3xl bg-surface p-5">
          <h2 className="text-lg font-bold">Instalar no celular</h2>
          <ul className="mt-2 flex flex-col gap-2 text-sm text-muted">
            <li>
              <span className="font-bold text-ink">iPhone:</span> abra no Safari, toque em Compartilhar e
              escolha Adicionar à Tela de Início.
            </li>
            <li>
              <span className="font-bold text-ink">Android:</span> abra no Chrome, toque no menu (três
              pontinhos) e escolha Instalar app.
            </li>
          </ul>
        </section>

        <Button variant="danger" onClick={reset}>
          Apagar todos os dados
        </Button>
      </div>
    </>
  );
}
