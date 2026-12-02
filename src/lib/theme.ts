"use client";

import { useEffect, useState } from "react";

export type ThemeChoice = "auto" | "light" | "dark";
const KEY = "kop-theme";
const COLORS = { light: "#e8ecef", dark: "#0f1626" };

/** Aplica a escolha: "auto" tira o atributo e o tema volta a seguir o celular. */
export function applyTheme(choice: ThemeChoice) {
  const root = document.documentElement;
  if (choice === "auto") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", choice);
  const dark = choice === "dark" || (choice === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  // Barra de status do celular combinando com o tema.
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", dark ? COLORS.dark : COLORS.light));
  try {
    if (choice === "auto") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, choice);
  } catch {}
}

/** A escolha de tema fica só neste aparelho. */
export function useTheme(): [ThemeChoice, (c: ThemeChoice) => void] {
  const [choice, setChoice] = useState<ThemeChoice>("auto");
  useEffect(() => {
    try {
      const t = localStorage.getItem(KEY);
      if (t === "light" || t === "dark") setChoice(t);
    } catch {}
  }, []);
  return [
    choice,
    (c) => {
      setChoice(c);
      applyTheme(c);
    },
  ];
}
