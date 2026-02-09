import Image from "next/image";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const highlights = [
  {
    title: "Agenda mensal por cor",
    description:
      "Visualize aulas por dia e identifique rapidamente cada turma.",
    tone:
      "border-sky-500/35 bg-gradient-to-br from-sky-500/12 to-[color:var(--color-surface)] text-[color:var(--color-fg)]",
  },
  {
    title: "Cadastro acadêmico integrado",
    description:
      "Cursos, disciplinas, turmas e professores no mesmo fluxo de operação.",
    tone:
      "border-violet-500/35 bg-gradient-to-br from-violet-500/12 to-[color:var(--color-surface)] text-[color:var(--color-fg)]",
  },
  {
    title: "Estoque com rastreio",
    description:
      "Entradas, saídas e ajustes com saldo por laboratório em tempo real.",
    tone:
      "border-emerald-500/35 bg-gradient-to-br from-emerald-500/12 to-[color:var(--color-surface)] text-[color:var(--color-fg)]",
  },
];

const modules = [
  "Cursos",
  "Disciplinas",
  "Turmas",
  "Aulas",
  "Laboratórios",
  "Professores",
  "Estoque",
];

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
                  Gestão acadêmica e operacional com visão clara do dia.
                </h1>
                <p className="mt-3 max-w-2xl text-sm text-white/80 sm:text-base">
                  Plataforma única para planejar aulas, organizar laboratórios e
                  controlar estoque sem perder contexto.
                </p>
              </div>
            </div>

            <div className="mt-6 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <Link href="/login" className="w-full sm:w-auto">
                <Button size="lg" className="w-full sm:w-auto">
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
              Módulos principais
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {modules.map((moduleName) => (
                <span
                  key={moduleName}
                  className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white/90"
                >
                  {moduleName}
                </span>
              ))}
            </div>
            <p className="mt-4 text-sm text-white/75">
              Estrutura preparada para operação diária e acompanhamento contínuo.
            </p>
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
