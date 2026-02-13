import Image from "next/image";
import Link from "next/link";

import { Card } from "@/components/ui/card";
import { Icons } from "@/components/ui/icons";
import { LinkButton } from "@/components/ui/link-button";

type IconName = keyof typeof Icons;

const features: Array<{
  title: string;
  description: string;
  icon: IconName;
  tone: string;
}> = [
  {
    title: "Agenda acadêmica inteligente",
    description:
      "Visualize mês completo, status de aulas e identificação rápida por turma e laboratório.",
    icon: "calendar",
    tone:
      "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)]",
  },
  {
    title: "Controle de estoque por categoria",
    description:
      "Gerencie equipamentos, reagentes e consumíveis com páginas dedicadas para cada tipo.",
    icon: "box",
    tone:
      "border-[color:var(--tone-violet-border)] bg-[color:var(--tone-violet-bg)] text-[color:var(--tone-violet-fg)]",
  },
  {
    title: "Movimentações auditáveis",
    description:
      "Registre entradas, saídas e ajustes com histórico preservado e rastreabilidade completa.",
    icon: "chart",
    tone:
      "border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] text-[color:var(--tone-success-fg)]",
  },
  {
    title: "Consulta de saldo clara",
    description:
      "Pesquise por item e laboratório com autocomplete e visualize também itens com saldo zerado.",
    icon: "search",
    tone:
      "border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] text-[color:var(--tone-warning-fg)]",
  },
  {
    title: "Cadastros acadêmicos conectados",
    description:
      "Cursos, disciplinas, turmas e professores em um fluxo único para reduzir retrabalho.",
    icon: "book",
    tone:
      "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)]",
  },
  {
    title: "Permissões e governança",
    description:
      "Escopo por técnico e administração, protegendo dados sem perder autonomia operacional.",
    icon: "users",
    tone:
      "border-[color:var(--tone-danger-border)] bg-[color:var(--tone-danger-bg)] text-[color:var(--tone-danger-fg)]",
  },
];

const modules = [
  "Dashboard operacional",
  "Cursos e disciplinas",
  "Turmas e professores",
  "Agenda de aulas",
  "Laboratórios",
  "Estoque",
  "Relatórios PDF e Excel",
];

const workflow = [
  {
    step: "01",
    title: "Organize a base acadêmica",
    description:
      "Cadastre cursos, disciplinas, turmas e professores para formar a estrutura do semestre.",
  },
  {
    step: "02",
    title: "Planeje e acompanhe aulas",
    description:
      "Monte a agenda por laboratório, acompanhe conflitos e exporte em PDF/Excel por período.",
  },
  {
    step: "03",
    title: "Controle estoque sem ruído",
    description:
      "Registre movimentações por item/laboratório e aplique filtros para consultas rápidas.",
  },
  {
    step: "04",
    title: "Decida com dados",
    description:
      "Use o histórico de aulas e estoque para priorizar compras e otimizar operação.",
  },
];

const socialLinks: Array<{ label: string; href: string; icon: IconName }> = [
  {
    label: "GitHub",
    href: "https://github.com/colavitepedro",
    icon: "github",
  },
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/in/pedro-colavite-conilho",
    icon: "linkedin",
  },
  {
    label: "Instagram",
    href: "https://www.instagram.com/colavite.pedro/",
    icon: "instagram",
  },
];

const subtleBlueButtonClass =
  "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)] shadow-sm hover:border-[color:var(--tone-info-border)] hover:bg-[color:var(--tone-info-bg)] hover:text-[color:var(--tone-info-fg)] hover:brightness-95 hover:shadow-md";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-6 px-4 pb-14 pt-6 sm:px-6 lg:px-8">
      <header className="flex items-center justify-between rounded-[var(--radius-xl)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 shadow-[var(--shadow-soft)] sm:px-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)]">
            <Image src="/classops_icon.svg" alt="ClassOps" width={22} height={22} priority />
          </span>
          <div>
            <p className="text-[10px] uppercase tracking-[0.32em] text-[color:var(--color-muted)]">
              ClassOps
            </p>
            <p className="text-sm font-semibold text-[color:var(--color-fg)]">
              Gestão acadêmica e controle de estoque
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <LinkButton
            href="/login"
            size="sm"
            className={subtleBlueButtonClass}
          >
            Entrar
          </LinkButton>
          <LinkButton href="/signup" variant="secondary" size="sm">
            Criar conta
          </LinkButton>
        </div>
      </header>

      <section className="relative overflow-hidden rounded-[var(--radius-xl)] border border-[color:var(--color-border)] bg-gradient-to-br from-[color:var(--tone-info-bg)] via-[color:var(--color-surface)] to-[color:var(--tone-success-bg)] px-6 py-8 shadow-[var(--shadow-card)] sm:px-8 sm:py-10">
        <div className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-sky-500/14 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 top-10 h-72 w-72 rounded-full bg-emerald-500/14 blur-3xl" />

        <div className="relative grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--tone-success-fg)]">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Plataforma ClassOps
            </span>

            <h1 className="mt-4 max-w-3xl text-3xl font-semibold leading-tight text-[color:var(--color-fg)] sm:text-4xl lg:text-5xl">
              Agenda de aulas, laboratórios e estoque no mesmo painel.
            </h1>
            <p className="mt-4 max-w-2xl text-sm text-[color:var(--color-muted)] sm:text-base">
              Elimine planilhas desconectadas. Com o ClassOps, sua equipe organiza
              o acadêmico, movimenta estoque com rastreio e mantém operação previsível.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <LinkButton href="/signup" size="lg" className={subtleBlueButtonClass}>
                Começar agora
              </LinkButton>
              <LinkButton href="#funcionalidades" variant="secondary" size="lg">
                Ver funcionalidades
              </LinkButton>
            </div>
          </div>

          <Card className="border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-5">
            <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Visão de operação
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] p-3">
                <p className="text-xs uppercase tracking-[0.14em] text-[color:var(--tone-info-fg)]">
                  Aulas do dia
                </p>
                <p className="mt-2 text-2xl font-semibold text-[color:var(--tone-info-fg)]">12</p>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] p-3">
                <p className="text-xs uppercase tracking-[0.14em] text-[color:var(--tone-success-fg)]">
                  Movimentações
                </p>
                <p className="mt-2 text-2xl font-semibold text-[color:var(--tone-success-fg)]">28</p>
              </div>
            </div>

            <div className="mt-4 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] p-3">
              <p className="text-xs uppercase tracking-[0.14em] text-[color:var(--color-muted)]">
                Módulos ativos
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {modules.slice(0, 5).map((item) => (
                  <span
                    key={item}
                    className="rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-2.5 py-1 text-[11px] font-medium text-[color:var(--color-fg)]"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          </Card>
        </div>
      </section>

      <section id="funcionalidades" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-[color:var(--color-muted)]">
              Funcionalidades
            </p>
            <h2 className="mt-1 text-2xl font-semibold text-[color:var(--color-fg)]">
              Tudo que o ClassOps precisa para escalar sua rotina
            </h2>
          </div>
          <Link
            href="/login"
            className="text-sm font-medium text-[color:var(--color-accent)] transition hover:opacity-80"
          >
            Explorar no painel
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {features.map((feature) => {
            const Icon = Icons[feature.icon];
            return (
              <Card key={feature.title} className="border border-[color:var(--color-border)] p-5">
                <span className={`inline-flex rounded-[var(--radius-lg)] border px-2.5 py-2 ${feature.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
                <h3 className="mt-4 text-base font-semibold text-[color:var(--color-fg)]">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm text-[color:var(--color-muted)]">
                  {feature.description}
                </p>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <Card className="border border-[color:var(--color-border)] p-5 sm:p-6">
          <p className="text-xs uppercase tracking-[0.22em] text-[color:var(--color-muted)]">
            Fluxo recomendado
          </p>
          <h2 className="mt-2 text-xl font-semibold text-[color:var(--color-fg)]">
            Como sua equipe pode operar no ClassOps
          </h2>

          <div className="mt-5 space-y-3">
            {workflow.map((item) => (
              <div
                key={item.step}
                className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] p-4"
              >
                <p className="text-xs font-semibold tracking-[0.16em] text-[color:var(--color-accent)]">
                  ETAPA {item.step}
                </p>
                <p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">
                  {item.title}
                </p>
                <p className="mt-1 text-sm text-[color:var(--color-muted)]">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="border border-[color:var(--color-border)] bg-gradient-to-b from-[color:var(--color-surface)] to-[color:var(--color-surface-muted)] p-5 sm:p-6">
          <p className="text-xs uppercase tracking-[0.22em] text-[color:var(--color-muted)]">
            Casos de uso
          </p>
          <h2 className="mt-2 text-xl font-semibold text-[color:var(--color-fg)]">
            Feito para rotina acadêmica real
          </h2>

          <div className="mt-5 space-y-3 text-sm text-[color:var(--color-muted)]">
            <p className="rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] p-3 text-[color:var(--tone-info-fg)]">
              Coordenação: planejamento de aulas, exportações e visão consolidada por período.
            </p>
            <p className="rounded-[var(--radius-lg)] border border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] p-3 text-[color:var(--tone-warning-fg)]">
              Técnicos de laboratório: movimentação de materiais com autocomplete e filtros avançados.
            </p>
            <p className="rounded-[var(--radius-lg)] border border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] p-3 text-[color:var(--tone-success-fg)]">
              Gestão: histórico confiável de estoque, inclusive quando aulas são removidas.
            </p>
          </div>
        </Card>
      </section>

      <section className="rounded-[var(--radius-xl)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-6 py-7 shadow-[var(--shadow-soft)] sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-[color:var(--color-muted)]">
              Pronto para começar
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-[color:var(--color-fg)]">
              Estruture sua operação acadêmica no ClassOps
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-[color:var(--color-muted)]">
              Centralize agenda de aulas, laboratórios e estoque em uma experiência única.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <LinkButton href="/signup" className={subtleBlueButtonClass}>
              Criar conta
            </LinkButton>
            <LinkButton href="/login" variant="secondary">
              Entrar no sistema
            </LinkButton>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[color:var(--color-border)] pt-4">
          <div>
            <p className="text-sm text-[color:var(--color-muted)]">
              Desenvolvido por{" "}
              <span className="font-semibold text-[color:var(--color-fg)]">
                Pedro Colavite Conilho
              </span>
            </p>
          </div>
          <div className="flex items-center gap-3">
            {socialLinks.map((item) => {
              const Icon = Icons[item.icon];
              return (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={item.label}
                  title={item.label}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] text-[color:var(--color-muted)] transition hover:border-[color:var(--color-accent)] hover:text-[color:var(--color-fg)]"
                >
                  <Icon className="h-4 w-4" />
                </a>
              );
            })}
          </div>
        </div>
      </section>
    </main>
  );
}
