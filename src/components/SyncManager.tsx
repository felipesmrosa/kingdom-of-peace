"use client";

import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { startSync } from "@/lib/sync";
import { startGroupSync } from "@/lib/groups";
import { useWaterReminders } from "@/lib/water-reminders";

/** Acompanha o login e liga a sincronização com a nuvem enquanto tiver alguém logado. */
export function SyncManager() {
  const uid = useAuth((s) => s.user?.uid);
  useWaterReminders();

  useEffect(() => {
    let off = () => {};
    let cancelled = false;
    (async () => {
      const [{ onAuthStateChanged }, { getAuthClient }] = await Promise.all([
        import("firebase/auth"),
        import("@/lib/firebase"),
      ]);
      if (cancelled) return;
      off = onAuthStateChanged(getAuthClient(), (u) => {
        useAuth.setState(
          u
            ? {
                status: "in",
                user: { uid: u.uid, name: u.displayName ?? "", email: u.email ?? "", photo: u.photoURL },
              }
            : { status: "out", user: null, sync: "off" }
        );
      });
    })().catch(() => useAuth.setState({ status: "out" }));
    return () => {
      cancelled = true;
      off();
    };
  }, []);

  useEffect(() => {
    if (!uid) return;
    const stopSync = startSync(uid);
    const stopGroup = startGroupSync(uid);
    return () => {
      stopSync();
      stopGroup();
    };
  }, [uid]);

  return null;
}
