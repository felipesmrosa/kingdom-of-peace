import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/bricolage-grotesque";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: { default: "Kingdom of Peace", template: "%s · Kingdom of Peace" },
  description: "Calendário de treinos, check-in e registro de carga, séries e repetições.",
  applicationName: "Kingdom of Peace",
  appleWebApp: { capable: true, title: "Kingdom", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e8ecef" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1626" },
  ],
};

// Aplica o tema escolhido antes da primeira pintura (evita piscar claro/escuro).
const THEME_SCRIPT = `try{var t=localStorage.getItem("kop-theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
