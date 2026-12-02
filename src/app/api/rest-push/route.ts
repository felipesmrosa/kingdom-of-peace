import { Client } from "@upstash/qstash";

export const runtime = "nodejs";

/** Só aceita endereços de push dos serviços de verdade (evita mandar requisições pra qualquer lugar). */
const PUSH_HOSTS = ["fcm.googleapis.com", "push.services.mozilla.com", "push.apple.com", "notify.windows.com"];

function validEndpoint(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== "string") return false;
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && PUSH_HOSTS.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

const json = (body: unknown, status = 200) => Response.json(body, { status });

/** Agenda um aviso pro fim do descanso. Devolve o id pra poder cancelar. */
export async function POST(req: Request) {
  const token = process.env.QSTASH_TOKEN;
  const missing = ["QSTASH_TOKEN", "VAPID_PRIVATE_KEY", "QSTASH_CURRENT_SIGNING_KEY", "QSTASH_NEXT_SIGNING_KEY"].filter(
    (k) => !process.env[k]
  );
  if (!token || missing.length) return json({ error: "not-configured", missing }, 501);

  let body: { subscription?: { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }; seconds?: unknown; previousId?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad-json" }, 400);
  }
  const sub = body.subscription;
  const seconds = Number(body.seconds);
  if (
    !sub ||
    !validEndpoint(sub.endpoint) ||
    typeof sub.keys?.p256dh !== "string" ||
    typeof sub.keys?.auth !== "string" ||
    !Number.isFinite(seconds) ||
    seconds < 1 ||
    seconds > 600
  ) {
    return json({ error: "bad-request" }, 400);
  }

  const client = new Client({ token, baseUrl: process.env.QSTASH_URL || undefined });
  if (typeof body.previousId === "string" && body.previousId) {
    await client.messages.delete(body.previousId).catch(() => {});
  }
  const origin = `https://${req.headers.get("host")}`;
  try {
    const res = await client.publishJSON({
      url: `${origin}/api/send-push`,
      body: {
        subscription: { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } },
        title: "Descanso acabou",
        body: "Hora da próxima série.",
        tag: "descanso",
        url: "/sessao",
      },
      delay: Math.round(seconds),
      retries: 0,
    });
    return json({ id: "messageId" in res ? res.messageId : null });
  } catch (e) {
    console.error("rest-push: QStash recusou o agendamento", e);
    return json({ error: "schedule-failed", detail: String((e as Error)?.message ?? e).slice(0, 200) }, 502);
  }
}

/** Cancela um aviso agendado (ex.: você pulou o descanso). */
export async function DELETE(req: Request) {
  const token = process.env.QSTASH_TOKEN;
  const id = new URL(req.url).searchParams.get("id");
  if (!token || !id) return json({ error: "bad-request" }, 400);
  await new Client({ token, baseUrl: process.env.QSTASH_URL || undefined }).messages.delete(id).catch(() => {});
  return json({ ok: true });
}
