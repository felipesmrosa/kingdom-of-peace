"use client";

import { VAPID_PUBLIC_KEY } from "./push-config";

const toKey = (b64: string) => {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

/** Inscrição de push deste aparelho (cria na primeira vez). Null se não der. */
export async function getPushSubscription(): Promise<PushSubscriptionJSON | null> {
  try {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return null;
    if (!("Notification" in window) || Notification.permission !== "granted") return null;
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return null;
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(VAPID_PUBLIC_KEY) }));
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

/** Agenda o aviso de fim de descanso no servidor. Devolve true se agendou. */
export async function scheduleRestPush(seconds: number): Promise<boolean> {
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

export async function cancelRestPush() {
  const id = readId();
  if (!id) return;
  saveId(null);
  fetch(`/api/rest-push?id=${encodeURIComponent(id)}`, { method: "DELETE", keepalive: true }).catch(() => {});
}
