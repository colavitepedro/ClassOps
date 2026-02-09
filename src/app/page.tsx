import Image from "next/image";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const highlights = [
  {
    title: "Agenda mensal com cores",
    description:
      "Calendário para acompanhar o mês e identificar aulas rapidamente por cor.",
    tone:
      "border-sky-200 bg-gradient-to-br from-sky-50 to-white text-sky-900",
  },
  {
    title: "Gestão acadêmica integrada",
    description:
      "Cursos, disciplinas, turmas, laboratórios e professores em um fluxo consistente.",
    tone:
      "border-violet-200 bg-gradient-to-br from-violet-50 to-white text-violet-900",
  },
  {
    title: "Estoque com rastreabilidade",
    description:
      "Entradas, saídas e ajustes com organização por categoria e visão por laboratório.",
    tone:
      "border-emerald-200 bg-gradient-to-br from-emerald-50 to-white text-emerald-900",
  },
  {
    title: "Painel para acompanhamento",
    description:
      "Indicadores e listas de aulas próximas e concluídas para apoiar decisões do dia a dia.",
    tone:
      "border-amber-200 bg-gradient-to-br from-amber-50 to-white text-amber-900",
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

const valuePillars = [
  "Visão mensal das aulas",
  "Cadastros consistentes",
  "Operação de laboratório",
  "Indicadores e relatórios",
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
              Plataforma ClassOps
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
                  Agenda, cadastros e estoque em um só lugar.
                </h1>
                <p className="mt-3 max-w-2xl text-sm text-white/80 sm:text-base">
                  O ClassOps centraliza o planejamento de aulas, a organização acadêmica e a
                  operação de laboratório, com uma experiência direta e pronta para o dia a dia.
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  {valuePillars.map((label) => (
                    <span
                      key={label}
                      className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white/85"
                    >
                      {label}
                    </span>
                  ))}
                </div>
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
              Visão geral
            </p>
            <p className="mt-3 text-sm text-white/80">
              Estruture o calendário acadêmico e mantenha a rotina do laboratório sob controle com
              informações essenciais e indicadores na dashboard.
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
              Acesso com autenticação e permissões no banco para manter a operação segura.
            </p>
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {highlights.map((item) => (
          <Card key={item.title} className={`p-5 ${item.tone}`}>
            <h2 className="text-base font-semibold">{item.title}</h2>
            <p className="mt-2 text-sm opacity-90">{item.description}</p>
          </Card>
        ))}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card className="p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--color-muted)]">
            Sobre o projeto
          </p>
          <h2 className="mt-3 text-xl font-semibold text-[color:var(--color-fg)]">
            Gestão operacional com foco no essencial
          </h2>
          <p className="mt-3 text-sm text-[color:var(--color-muted)]">
            O ClassOps foi pensado para organizar o fluxo de aulas e a rotina de laboratório sem
            telas excessivas. A base acadêmica sustenta o calendário e o estoque, reduzindo retrabalho
            e deixando a consulta de informações mais rápida.
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-[var(--radius-lg)] border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-600">
                Agenda
              </p>
              <p className="mt-2 text-sm text-slate-700">
                Visualização mensal com cores para diferenciar aulas.
              </p>
            </div>
            <div className="rounded-[var(--radius-lg)] border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-600">
                Estoque
              </p>
              <p className="mt-2 text-sm text-slate-700">
                Organização por categoria e movimentações registradas.
              </p>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--color-muted)]">
            Como funciona
          </p>
          <h2 className="mt-3 text-xl font-semibold text-[color:var(--color-fg)]">
            Configure, agende e acompanhe
          </h2>
          <ul className="mt-4 space-y-3 text-sm text-[color:var(--color-muted)]">
            <li className="flex items-start gap-3">
              <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[color:var(--color-accent)]" />
              Cadastre cursos, disciplinas, turmas, laboratórios e professores.
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[color:var(--color-accent)]" />
              Agende aulas e utilize cores para destacar cada registro no calendário.
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[color:var(--color-accent)]" />
              Use a dashboard para acompanhar aulas e movimentações de estoque.
            </li>
          </ul>
          <div className="mt-6 rounded-[var(--radius-lg)] border border-black/10 bg-[color:var(--color-surface-muted)] px-4 py-3">
            <p className="text-sm text-[color:var(--color-muted)]">
              Stack: Next.js + Supabase, com deploy simplificado na Vercel.
            </p>
          </div>
        </Card>
      </section>
    </main>
  );
}
