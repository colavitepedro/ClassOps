import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";

import "./globals.css";

const plexSans = IBM_Plex_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  // Keep weights tight to reduce font payload (performance).
  weight: ["400", "500", "600"],
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400"],
  display: "swap",
});

function resolveMetadataBase() {
  const candidates = [
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : undefined,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
    "http://localhost:3000",
  ];

  for (const candidate of candidates) {
    if (!candidate) {
      continue;
    }

    try {
      return new URL(candidate);
    } catch {
      // try next candidate
    }
  }

  return new URL("http://localhost:3000");
}

export const metadata: Metadata = {
  title: "ClassOps",
  description: "Plataforma moderna de gestão acadêmica e operacional.",
  applicationName: "ClassOps",
  metadataBase: resolveMetadataBase(),
  icons: [
    { rel: "icon", type: "image/svg+xml", url: "/classops_icon.svg" },
    { rel: "icon", url: "/favicon.ico" },
  ],
};

const themeInitScript = `
(() => {
  try {
    const m = document.cookie.match(/(?:^|; )classops_theme=([^;]+)/);
    const t = m ? decodeURIComponent(m[1]) : "";
    if (t === "light" || t === "dark") {
      document.documentElement.dataset.theme = t;
    }
  } catch {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" data-theme="dark" suppressHydrationWarning>
      <body className={`${plexSans.variable} ${plexMono.variable} antialiased`}>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        {children}
      </body>
    </html>
  );
}
