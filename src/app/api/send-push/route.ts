import { Receiver } from "@upstash/qstash";
import * as webpush from "web-push";
import { VAPID_PUBLIC_KEY } from "@/lib/push-config";

export const runtime = "nodejs";

/** Chamado pelo QStash na hora marcada. Só ele consegue (a assinatura é conferida). */
export async function POST(req: Request) {
  const priv = process.env.VAPID_PRIVATE_KEY;
  const current = process.env.QSTASH_CURRENT_SIGNING_KEY;
  const next = process.env.QSTASH_NEXT_SIGNING_KEY;
  if (!priv || !current || !next) return Response.json({ error: "not-configured" }, { status: 501 });

  const raw = await req.text();
  const signature = req.headers.get("upstash-signature") ?? "";
  const ok = await new Receiver({ currentSigningKey: current, nextSigningKey: next })
    .verify({ signature, body: raw })
    .catch(() => false);
  if (!ok) {
    console.error("send-push: assinatura do QStash inválida (confira as chaves de assinatura na Vercel)");
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  let msg: { subscription: webpush.PushSubscription; title: string; body: string; tag?: string; url?: string };
  try {
    msg = JSON.parse(raw);
  } catch {
    return Response.json({ error: "bad-json" }, { status: 400 });
  }

  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:kingdom-of-peace@example.com", VAPID_PUBLIC_KEY, priv);
  try {
    await webpush.sendNotification(
      msg.subscription,
      JSON.stringify({ title: msg.title, body: msg.body, tag: msg.tag, url: msg.url }),
      { TTL: 120, urgency: "high" }
    );
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    // 404/410: o aparelho cancelou o aviso. Nada a fazer.
    if (status !== 404 && status !== 410) {
      const detail = String((e as { body?: string }).body ?? (e as Error)?.message ?? e).slice(0, 200);
      console.error("send-push: o serviço de push recusou", status, detail);
      return Response.json({ error: "push-failed", status, detail }, { status: 502 });
    }
  }
  return Response.json({ ok: true });
}
