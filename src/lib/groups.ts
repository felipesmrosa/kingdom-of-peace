import { create } from "zustand";
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { getDb } from "./firebase";
import { useAuth, type AuthUser } from "./auth";
import { useStore } from "./store";
import { buildSummary, type MemberSummary } from "./summary";

export type Group = { id: string; name: string; ownerUid: string; memberUids: string[] };

interface GroupState {
  /** loading = ainda descobrindo se você já está num grupo */
  status: "loading" | "none" | "in";
  group: Group | null;
  members: MemberSummary[];
  error: string | null;
}

export const useGroup = create<GroupState>()(() => ({
  status: "loading",
  group: null,
  members: [],
  error: null,
}));

export const MAX_MEMBERS = 12;
// sem 0/O/1/I pra ninguém errar ao digitar
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => ALPHABET[b % ALPHABET.length]).join("");
export const normalizeCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

const profileRef = (uid: string) => doc(getDb(), "users", uid, "meta", "profile");

function me(): AuthUser {
  const u = useAuth.getState().user;
  if (!u) throw new Error("not-signed-in");
  return u;
}

/** Troca o erro genérico por um que diga o que fazer. */
function explain(e: unknown, fallback: string): string {
  const code = (e as { code?: string }).code ?? "";
  if (code === "permission-denied") {
    return "O Firestore bloqueou essa ação. Publique as regras novas (arquivo firestore.rules) no console do Firebase, em Firestore, Regras.";
  }
  if (code === "unavailable" || code === "failed-precondition") {
    return "Sem conexão com o Firebase agora. Confira a internet e tente de novo.";
  }
  return `${fallback} (${code || "erro desconhecido"})`;
}

const fail = (error: string) => {
  useGroup.setState({ error });
  return false;
};

export async function createGroup(rawName: string): Promise<boolean> {
  useGroup.setState({ error: null });
  const user = me();
  const name = rawName.trim().slice(0, 40) || "Meu grupo";
  const db = getDb();
  try {
    for (let i = 0; i < 4; i++) {
      const id = newCode();
      try {
        await setDoc(doc(db, "groups", id), { name, ownerUid: user.uid, memberUids: [user.uid], createdAt: Date.now() });
      } catch (e) {
        if ((e as { code?: string }).code === "permission-denied" && i < 3) continue; // código já existe
        throw e;
      }
      await setDoc(profileRef(user.uid), { groupId: id });
      return true;
    }
    return false;
  } catch (e) {
    return fail(explain(e, "Não consegui criar o grupo."));
  }
}

export async function joinGroup(rawCode: string): Promise<boolean> {
  useGroup.setState({ error: null });
  const user = me();
  const id = normalizeCode(rawCode);
  if (id.length !== 6) return fail("O código tem 6 letras e números.");
  const db = getDb();
  try {
    const snap = await getDoc(doc(db, "groups", id));
    if (!snap.exists()) return fail("Não achei nenhum grupo com esse código.");
    const members = (snap.data().memberUids as string[]) ?? [];
    if (!members.includes(user.uid)) {
      if (members.length >= MAX_MEMBERS) return fail(`Esse grupo já está cheio (${MAX_MEMBERS} pessoas).`);
      await updateDoc(doc(db, "groups", id), { memberUids: arrayUnion(user.uid) });
    }
    await setDoc(profileRef(user.uid), { groupId: id });
    return true;
  } catch (e) {
    return fail(explain(e, "Não consegui entrar no grupo."));
  }
}

export async function leaveGroup(): Promise<boolean> {
  const { group } = useGroup.getState();
  const user = me();
  if (!group) return false;
  const db = getDb();
  try {
    await deleteDoc(doc(db, "groups", group.id, "members", user.uid));
    await updateDoc(doc(db, "groups", group.id), { memberUids: arrayRemove(user.uid) });
    await setDoc(profileRef(user.uid), { groupId: null });
    return true;
  } catch (e) {
    return fail(explain(e, "Não consegui sair do grupo."));
  }
}

/**
 * Acompanha o grupo da pessoa e mantém o resumo dela atualizado pros amigos.
 * Devolve a função que para tudo.
 */
export function startGroupSync(uid: string): () => void {
  const db = getDb();
  let stopped = false;
  let groupId: string | null = null;
  let isMember = false;
  let lastPublished = "";
  let timer: ReturnType<typeof setTimeout> | undefined;
  let offGroup: Array<() => void> = [];

  const closeGroup = () => {
    offGroup.forEach((u) => u());
    offGroup = [];
  };

  const publish = () => {
    if (stopped || !groupId || !isMember) return;
    const user = useAuth.getState().user;
    if (!user) return;
    const { routines, sessions } = useStore.getState();
    const body = buildSummary(routines, sessions, { uid, name: user.name || user.email.split("@")[0], photo: user.photo });
    const key = JSON.stringify(body);
    if (key === lastPublished) return;
    lastPublished = key;
    setDoc(doc(db, "groups", groupId, "members", uid), { ...body, updatedAt: Date.now() }).catch((e) => {
      lastPublished = "";
      console.error("group publish", e);
    });
  };
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(publish, 2500);
  };

  const openGroup = (id: string) => {
    groupId = id;
    isMember = false;
    lastPublished = "";
    offGroup.push(
      onSnapshot(
        doc(db, "groups", id),
        (snap) => {
          if (stopped) return;
          const d = snap.data();
          if (!d || !(d.memberUids as string[]).includes(uid)) {
            // grupo sumiu ou você foi removido
            if (!snap.metadata.fromCache) setDoc(profileRef(uid), { groupId: null }).catch(() => {});
            return;
          }
          isMember = true;
          useGroup.setState({
            status: "in",
            group: { id, name: String(d.name ?? "Grupo"), ownerUid: String(d.ownerUid ?? ""), memberUids: d.memberUids },
          });
          schedule();
        },
        () => useGroup.setState({ error: "Sem acesso ao grupo. Confira as regras do Firestore." })
      ),
      onSnapshot(collection(db, "groups", id, "members"), (snap) => {
        if (stopped) return;
        useGroup.setState({ members: snap.docs.map((x) => x.data() as MemberSummary) });
      })
    );
  };

  let initialized = false;
  const offProfile = onSnapshot(
    profileRef(uid),
    (snap) => {
      if (stopped) return;
      const next = (snap.data()?.groupId as string | null | undefined) ?? null;
      if (initialized && next === groupId) return;
      initialized = true;
      closeGroup();
      groupId = null;
      isMember = false;
      if (next) openGroup(next);
      else useGroup.setState({ status: "none", group: null, members: [], error: null });
    },
    () => useGroup.setState({ status: "none" })
  );

  const offStore = useStore.subscribe(schedule);
  const offAuth = useAuth.subscribe((s, p) => {
    if (s.user && (s.user.name !== p.user?.name || s.user.photo !== p.user?.photo)) schedule();
  });

  return () => {
    stopped = true;
    clearTimeout(timer);
    closeGroup();
    offProfile();
    offStore();
    offAuth();
    useGroup.setState({ status: "loading", group: null, members: [], error: null });
  };
}
