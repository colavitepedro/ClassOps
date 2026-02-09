import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { cookies } from "next/headers";

import "./globals.css";

const plexSans = IBM_Plex_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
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

type AppTheme = "dark" | "light";

async function resolveTheme(): Promise<AppTheme> {
  const cookieStore = await cookies();
  const value = cookieStore.get("classops_theme")?.value;
  if (value === "light" || value === "dark") {
    return value;
  }
  return "dark";
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const theme = await resolveTheme();

  return (
    <html lang="pt-BR" data-theme={theme} suppressHydrationWarning>
      <body className={`${plexSans.variable} ${plexMono.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
