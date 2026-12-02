import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  type DocumentChange,
  type DocumentData,
} from "firebase/firestore";
import { getDb } from "./firebase";
import { sanitizeMeal, sanitizeMeasure, sanitizeRoutine, sanitizeSession, sanitizeWater, useStore } from "./store";
import { useAuth } from "./auth";
import type { BodyMeasure, FreeMeal, Routine, Session, WaterDay } from "./types";

type Kind = "routines" | "sessions" | "water" | "meals" | "measures";
type Item = Routine | Session | WaterDay | FreeMeal | BodyMeasure;

const KINDS: Kind[] = ["routines", "sessions", "water", "meals", "measures"];
const UID_KEY = "kop-uid";

function sortKeys(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === "object") {
    return Object.fromEntries(
      Object.entries(v as Record<string, unknown>)
        .filter(([, x]) => x !== undefined)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, x]) => [k, sortKeys(x)])
    );
  }
  return v;
}
/** Texto estável pra comparar dois itens, não importa a ordem dos campos. */
const canon = (v: unknown) => JSON.stringify(sortKeys(v));

/** O que vai pro banco. Treinos guardam a posição na lista pra manter a ordem. */
const payload = (kind: Kind, item: Item, index: number) =>
  kind === "routines" ? { ...item, order: index } : item;

function fromRemote(kind: Kind, data: DocumentData): { item: Item | null; order: number } {
  const item =
    kind === "routines"
      ? sanitizeRoutine(data)
      : kind === "sessions"
        ? sanitizeSession(data)
        : kind === "water"
          ? sanitizeWater(data)
          : kind === "meals"
            ? sanitizeMeal(data)
            : sanitizeMeasure(data);
  const order = typeof data.order === "number" ? data.order : 0;
  return { item, order };
}

/**
 * Espelha treinos e registros no Firestore (users/{uid}/routines e users/{uid}/sessions).
 * - Ao entrar: junta o que está no aparelho com o que está na nuvem (nada é apagado).
 * - Depois: toda mudança local é enviada e toda mudança da nuvem chega no aparelho.
 * Devolve a função que para tudo.
 */
export function startSync(uid: string): () => void {
  const db = getDb();

  // Se outra conta usou este aparelho antes, não mistura os dados.
  try {
    const last = localStorage.getItem(UID_KEY);
    if (last && last !== uid) useStore.setState({ routines: [], sessions: [], water: [], meals: [], measures: [] });
    localStorage.setItem(UID_KEY, uid);
  } catch {}

  const synced: Record<Kind, Map<string, string>> = { routines: new Map(), sessions: new Map(), water: new Map(), meals: new Map(), measures: new Map() };
  const ready: Record<Kind, boolean> = { routines: false, sessions: false, water: false, meals: false, measures: false };
  const allReady = () => KINDS.every((k) => ready[k]);
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const unsubs: Array<() => void> = [];

  const fail = (e: unknown) => {
    if (stopped) return;
    console.error("sync", e);
    useAuth.setState({ sync: "error" });
  };

  const push = () => {
    if (stopped || !allReady()) return;
    const state = useStore.getState();
    for (const kind of KINDS) {
      const items = state[kind] as Item[];
      const seen = new Set<string>();
      items.forEach((item, i) => {
        seen.add(item.id);
        const body = payload(kind, item, i);
        const c = canon(body);
        if (synced[kind].get(item.id) === c) return;
        synced[kind].set(item.id, c);
        setDoc(doc(db, "users", uid, kind, item.id), JSON.parse(c)).catch(fail);
      });
      for (const id of [...synced[kind].keys()]) {
        if (seen.has(id)) continue;
        synced[kind].delete(id);
        deleteDoc(doc(db, "users", uid, kind, id)).catch(fail);
      }
    }
  };

  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(push, 500);
  };

  const apply = (kind: Kind, changes: DocumentChange<DocumentData>[]) => {
    useStore.setState((s) => {
      const arr = [...(s[kind] as Item[])];
      let touched = false;
      for (const ch of changes) {
        const id = ch.doc.id;
        const idx = arr.findIndex((x) => x.id === id);
        const localCanon = idx >= 0 ? canon(payload(kind, arr[idx], idx)) : null;
        // Mudança local que ainda não subiu: ela ganha e vai sobrescrever a nuvem.
        if (localCanon !== null && localCanon !== synced[kind].get(id)) continue;
        if (ch.type === "removed") {
          synced[kind].delete(id);
          if (idx >= 0) {
            arr.splice(idx, 1);
            touched = true;
          }
          continue;
        }
        const { item, order } = fromRemote(kind, ch.doc.data());
        if (!item) continue;
        const c = canon(payload(kind, item, order));
        if (idx >= 0 && synced[kind].get(id) === c) continue; // eco do que acabamos de enviar
        synced[kind].set(id, c);
        if (idx >= 0) arr[idx] = item;
        else arr.push(item);
        touched = true;
      }
      if (!touched) return s;
      if (kind === "routines") {
        // mantém a ordem salva na nuvem
        const orderOf = new Map<string, number>();
        for (const [id, c] of synced.routines) orderOf.set(id, (JSON.parse(c) as { order?: number }).order ?? 0);
        (arr as Routine[]).sort((a, b) => (orderOf.get(a.id) ?? 1e9) - (orderOf.get(b.id) ?? 1e9));
      }
      return { [kind]: arr } as Partial<ReturnType<typeof useStore.getState>>;
    });
  };

  useAuth.setState({ sync: "syncing" });
  for (const kind of KINDS) {
    unsubs.push(
      onSnapshot(
        collection(db, "users", uid, kind),
        (snap) => {
          if (stopped) return;
          apply(kind, snap.docChanges());
          if (!ready[kind]) {
            ready[kind] = true;
            if (allReady()) {
              push(); // sobe o que só existe neste aparelho
              useAuth.setState({ sync: "ok" });
            }
          } else if (useAuth.getState().sync === "error") {
            useAuth.setState({ sync: "ok" });
          }
        },
        fail
      )
    );
  }

  unsubs.push(useStore.subscribe(schedule));
  const flush = () => {
    if (document.visibilityState === "hidden") push();
  };
  document.addEventListener("visibilitychange", flush);
  window.addEventListener("pagehide", push);

  return () => {
    stopped = true;
    clearTimeout(timer);
    unsubs.forEach((u) => u());
    document.removeEventListener("visibilitychange", flush);
    window.removeEventListener("pagehide", push);
    useAuth.setState({ sync: "off" });
  };
}
