"use client";

import { VAPID_PUBLIC_KEY } from "./push-config";
import { createSerialScheduler } from "./serial";

const toKey = (b64: string) => {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

/** Se o aparelho não responder (sem serviço de push), não deixa a fila presa pra sempre. */
const withTimeout = <T,>(p: Promise<T>, ms: number): Promise<T> =>
  Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);

/** Inscrição de push deste aparelho (cria na primeira vez). Null se não der. */
export async function getPushSubscription(): Promise<PushSubscriptionJSON | null> {
  try {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return null;
    if (!("Notification" in window) || Notification.permission !== "granted") return null;
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return null;
    const sub = await withTimeout(
      (async () =>
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(VAPID_PUBLIC_KEY) })))(),
      10_000
    );
    return sub.toJSON();
  } catch {
    return null;
  }
}

const ID_KEY = "kop-rest-push-id";
const readId = () => {
  try {
    return localStorage.getItem(ID_KEY);
  } catch {
    return null;
  }
};
const saveId = (id: string | null) => {
  try {
    if (id) localStorage.setItem(ID_KEY, id);
    else localStorage.removeItem(ID_KEY);
  } catch {}
};

async function schedule(end: number): Promise<boolean> {
  const seconds = (end - Date.now()) / 1000;
  if (seconds < 2) return false;
  const subscription = await getPushSubscription();
  if (!subscription) return false;
  try {
    const res = await fetch("/api/rest-push", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ subscription, seconds, previousId: readId() }),
    });
    if (!res.ok) {
      saveId(null);
      return false;
    }
    const { id } = (await res.json()) as { id: string | null };
    saveId(id);
    return !!id;
  } catch {
    return false;
  }
}

async function cancel() {
  const id = readId();
  if (!id) return;
  saveId(null);
  try {
    await fetch(`/api/rest-push?id=${encodeURIComponent(id)}`, { method: "DELETE", keepalive: true });
  } catch {}
}

let lastOk = false;
const queue = createSerialScheduler<number>(
  async (end) => {
    lastOk = await schedule(end);
  },
  async () => {
    lastOk = false;
    await cancel();
  }
);

/**
 * Agenda (ou reagenda) o aviso de fim de descanso pro horário `end` (ms). Uma chamada por vez:
 * mudar o tempo com ±15s várias vezes cancela o aviso antigo antes de marcar o novo.
 * Devolve true se o aviso ficou agendado no servidor.
 */
export async function scheduleRestPush(end: number): Promise<boolean> {
  await queue.schedule(end);
  return lastOk;
}

export function cancelRestPush() {
  return queue.cancel();
}

export type TestStep = { ok: boolean; text: string };

/** Teste do aviso de ponta a ponta. Mostra em qual etapa quebra. */
export async function testPush(seconds = 15): Promise<TestStep[]> {
  const steps: TestStep[] = [];
  const stop = (text: string) => {
    steps.push({ ok: false, text });
    return steps;
  };
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return stop("Esse navegador não suporta aviso por push. No iPhone, instale o app na tela inicial.");
  }
  let perm = Notification.permission;
  if (perm === "default") perm = await Notification.requestPermission();
  if (perm !== "granted") return stop("Notificações bloqueadas. Libere nas configurações do Android pra esse app.");
  steps.push({ ok: true, text: "Permissão de notificação: liberada" });

  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return stop("O app ainda não registrou o service worker. Feche e abra o app e tente de novo.");
  steps.push({ ok: true, text: "Service worker: ativo" });

  let sub: PushSubscriptionJSON | null = null;
  try {
    sub = await getPushSubscription();
  } catch {}
  if (!sub) return stop("Não consegui criar a inscrição de push neste aparelho.");
  steps.push({ ok: true, text: "Inscrição de push: criada" });

  try {
    const res = await fetch("/api/rest-push", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ subscription: sub, seconds, previousId: null }),
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string; detail?: string; missing?: string[] };
    if (!res.ok) {
      const why =
        data.error === "not-configured"
          ? `faltam variáveis na Vercel: ${(data.missing ?? []).join(", ") || "?"}`
          : data.error === "schedule-failed"
            ? `o QStash recusou o agendamento (${data.detail ?? "sem detalhe"})`
            : `erro ${res.status}`;
      return stop(`Servidor: ${why}`);
    }
    steps.push({ ok: true, text: `Servidor: aviso agendado pra daqui a ${seconds}s` });
  } catch {
    return stop("Servidor: não consegui falar com o app na internet.");
  }
  return steps;
}
