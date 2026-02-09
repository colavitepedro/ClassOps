import Image from "next/image";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const highlights = [
  {
    title: "Agenda mensal com cores",
    description:
      "Calendário mensal com aulas no dia e diferenciação por cor.",
    tone:
      "border-sky-200 bg-gradient-to-br from-sky-50 to-white text-sky-900",
  },
  {
    title: "Cadastros integrados",
    description:
      "Cursos, disciplinas, turmas, professores e laboratórios em um fluxo consistente.",
    tone:
      "border-violet-200 bg-gradient-to-br from-violet-50 to-white text-violet-900",
  },
  {
    title: "Estoque com rastreabilidade",
    description:
      "Reagentes, consumíveis e equipamentos com histórico de movimentações.",
    tone:
      "border-emerald-200 bg-gradient-to-br from-emerald-50 to-white text-emerald-900",
  },
];

const assurances = [
  "Agenda mensal com cores para aulas",
  "Cadastro acadêmico organizado e padronizado",
  "Estoque por categoria com movimentações registradas",
  "Acesso com autenticação e permissões no banco (RLS)",
] as const;

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-6 px-4 pb-14 pt-8 sm:px-6 lg:px-8">
      <section className="relative overflow-hidden rounded-[var(--radius-xl)] border border-black/20 bg-gradient-to-br from-black via-neutral-950 to-neutral-900 px-6 py-8 text-white shadow-[0_30px_70px_rgba(0,0,0,0.35)] sm:px-8 sm:py-10">
        <div className="pointer-events-none absolute -left-24 -top-10 h-72 w-72 rounded-full bg-sky-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 top-8 h-72 w-72 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div>
            <div className="inline-flex items-center gap-3 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs uppercase tracking-[0.28em] text-white/80">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              ClassOps
            </div>

            <div className="mt-5 flex items-start gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-white/10">
                <Image
                  src="/classops_icon.svg"
                  alt="ClassOps"
                  width={30}
                  height={30}
                  priority
                />
              </div>
              <div>
                <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">
                  Gestão de aulas e laboratório, sem ruído.
                </h1>
                <p className="mt-3 max-w-2xl text-sm text-white/80 sm:text-base">
                  Agenda mensal, cadastros e estoque integrados, com controle de acesso e uma visão
                  clara do que já aconteceu e do que vem a seguir.
                </p>
              </div>
            </div>

            <div className="mt-6 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <Link href="/login" className="w-full sm:w-auto">
                <Button
                  size="lg"
                  className="w-full bg-white text-black hover:bg-slate-100 sm:w-auto"
                >
                  Entrar
                </Button>
              </Link>
              <Link href="/signup" className="w-full sm:w-auto">
                <Button
                  variant="secondary"
                  size="lg"
                  className="w-full border-white/20 bg-white/10 text-white hover:bg-white/20 sm:w-auto"
                >
                  Criar conta
                </Button>
              </Link>
            </div>
          </div>

          <div className="rounded-[var(--radius-xl)] border border-white/15 bg-white/[0.06] p-5 backdrop-blur-sm">
            <p className="text-xs uppercase tracking-[0.2em] text-white/70">
              O que você terá
            </p>
            <ul className="mt-4 space-y-2 text-sm text-white/80">
              {assurances.map((text) => (
                <li key={text} className="flex items-start gap-3">
                  <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-white/80" />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {highlights.map((item) => (
          <Card key={item.title} className={`p-5 ${item.tone}`}>
            <h2 className="text-base font-semibold">{item.title}</h2>
            <p className="mt-2 text-sm opacity-90">{item.description}</p>
          </Card>
        ))}
      </section>
    </main>
  );
}
