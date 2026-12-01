import { create } from "zustand";

export type SyncStatus = "off" | "syncing" | "ok" | "error";

export interface AuthUser {
  uid: string;
  name: string;
  email: string;
  photo: string | null;
}

interface AuthState {
  /** loading = ainda descobrindo se tem alguém logado */
  status: "loading" | "out" | "in";
  user: AuthUser | null;
  sync: SyncStatus;
  error: string | null;
}

/** Estado de login e de sincronização. Não é salvo: o Firebase guarda o login sozinho. */
export const useAuth = create<AuthState>()(() => ({
  status: "loading",
  user: null,
  sync: "off",
  error: null,
}));

export async function signInWithGoogle() {
  const { GoogleAuthProvider, signInWithPopup } = await import("firebase/auth");
  const { getAuthClient } = await import("./firebase");
  useAuth.setState({ error: null });
  try {
    await signInWithPopup(getAuthClient(), new GoogleAuthProvider());
  } catch (e) {
    const code = (e as { code?: string }).code ?? "";
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return;
    useAuth.setState({
      error:
        code === "auth/popup-blocked"
          ? "O navegador bloqueou a janela de login. Libere pop-ups pra esse site e tente de novo."
          : code === "auth/unauthorized-domain"
            ? "Esse endereço ainda não está autorizado no Firebase (Authentication, Configurações, Domínios autorizados)."
            : code === "auth/operation-not-allowed"
              ? "O login com Google ainda não foi ativado no Firebase (Authentication, Método de login)."
              : "Não consegui entrar agora. Confira a internet e tente de novo.",
    });
  }
}

export async function signOutUser() {
  const { signOut } = await import("firebase/auth");
  const { getAuthClient } = await import("./firebase");
  await signOut(getAuthClient());
}
