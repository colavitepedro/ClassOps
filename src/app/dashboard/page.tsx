import Link from "next/link";

import { Card } from "@/components/ui/card";
import { type IconName, Icons } from "@/components/ui/icons";
import {
  getDashboardAulasSnapshot,
  toTurmaLabelInput,
} from "@/lib/aulas-data";
import { requireTecnico } from "@/lib/auth";
import { formatInAppTimeZone } from "@/lib/datetime";
import {
  buildTurmaBaseLabel,
  buildTurmaLabelMap,
  type TurmaLabelInput,
} from "@/lib/turma-label";

type SearchParams = Promise<{
  error?: string;
  message?: string;
}>;

interface DashboardPageProps {
  searchParams: SearchParams;
}

type QuickLink = {
  href: string;
  label: string;
  description: string;
  icon: IconName;
};

type DashboardAulaView = {
  id_aula: number;
  data_aula: string;
  inicio_aula: string;
  fim_aula: string;
  turma: TurmaLabelInput;
  nome_lab: string | null;
};

function formatDatePtBR(value: string) {
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

function buildQuickLinks(isAdmin: boolean): QuickLink[] {
  const base: QuickLink[] = [
    {
      href: "/dashboard/aulas",
      label: "Agenda",
      description: "Ver calendario completo.",
      icon: "calendar",
    },
    {
      href: "/dashboard/aulas/nova",
      label: "Nova aula",
      description: "Cadastrar rapidamente.",
      icon: "plus",
    },
    {
      href: "/dashboard/laboratorios",
      label: "Laboratorios",
      description: "Consultar espacos e responsaveis.",
      icon: "flask",
    },
  ];

  if (isAdmin) {
    base.push({
      href: "/dashboard/turmas",
      label: "Turmas",
      description: "Manter a base academica.",
      icon: "users",
    });
    return base;
  }

  base.push({
    href: "/dashboard/perfil",
    label: "Perfil",
    description: "Revisar seus dados.",
    icon: "user",
  });
  return base;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const params = await searchParams;
  const session = await requireTecnico();
  const { tecnico } = session;
  const snapshot = await getDashboardAulasSnapshot();

  const aulasProximas: DashboardAulaView[] = snapshot.upcomingRows.map((row) => ({
    id_aula: row.id_aula,
    data_aula: row.data_aula,
    inicio_aula: row.inicio_aula,
    fim_aula: row.fim_aula,
    turma: toTurmaLabelInput(row),
    nome_lab: row.nome_lab,
  }));
  const turmaLabelMap = buildTurmaLabelMap(aulasProximas.map((aula) => aula.turma));
  const nextAula = aulasProximas[0] ?? null;
  const quickLinks = buildQuickLinks(tecnico.is_admin);
  const mergedError = [params.error, snapshot.error].filter(Boolean).join(" ");

  function resolveTurmaLabel(turma: DashboardAulaView["turma"]) {
    return turmaLabelMap.get(turma.id_turma) ?? buildTurmaBaseLabel(turma);
  }

  return (
    <div className="space-y-6">
      {params.message ? (
        <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-success)]/30 bg-[color:var(--color-success)]/10 px-4 py-3 text-sm text-[color:var(--color-success)]">
          {params.message}
        </div>
      ) : null}
      {mergedError ? (
        <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-danger)]/30 bg-[color:var(--color-danger)]/10 px-4 py-3 text-sm text-[color:var(--color-danger)]">
          {mergedError}
        </div>
      ) : null}

      <Card className="border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-6 shadow-[var(--shadow-soft)] sm:p-8">
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.24em] text-[color:var(--color-muted)]">
                Dashboard
              </p>
              <h1 className="text-3xl font-semibold tracking-tight text-[color:var(--color-fg)] sm:text-4xl">
                Ola, {tecnico.nome_tec}.
              </h1>
            </div>

            <div className="rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-4 py-2 text-sm text-[color:var(--color-muted)]">
              {formatInAppTimeZone(new Date(), { dateStyle: "full" })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-4 py-4">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                Aulas hoje
              </p>
              <p className="mt-3 text-3xl font-semibold text-[color:var(--color-fg)]">
                {snapshot.counts.aulasHoje}
              </p>
            </div>

            <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-4 py-4">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                Proximas aulas
              </p>
              <p className="mt-3 text-3xl font-semibold text-[color:var(--color-fg)]">
                {snapshot.counts.aulasFuturas}
              </p>
            </div>

            <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-4 py-4">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                Aulas no mes
              </p>
              <p className="mt-3 text-3xl font-semibold text-[color:var(--color-fg)]">
                {snapshot.counts.aulasMes}
              </p>
              <p className="mt-2 text-sm text-[color:var(--color-muted)]">
                {snapshot.monthWindow.monthLabel}
              </p>
            </div>
          </div>
        </div>
      </Card>

      <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Card className="border border-[color:var(--color-border)] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
                Proximas aulas
              </h2>
              <p className="mt-1 text-sm text-[color:var(--color-muted)]">
                Os proximos compromissos cadastrados na agenda.
              </p>
            </div>
            <Link
              href="/dashboard/aulas"
              className="text-sm font-medium text-[color:var(--color-accent)] transition hover:opacity-80"
            >
              Abrir agenda
            </Link>
          </div>

          <div className="mt-5 space-y-3">
            {aulasProximas.length > 0 ? (
              aulasProximas.map((aula) => (
                <Link
                  key={aula.id_aula}
                  href={`/dashboard/aulas/${aula.id_aula}`}
                  className="block rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 transition hover:bg-[color:var(--color-surface-muted)]"
                >
                  <p className="text-sm font-semibold text-[color:var(--color-fg)]">
                    {resolveTurmaLabel(aula.turma)}
                  </p>
                  <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                    {formatDatePtBR(aula.data_aula)} - {aula.inicio_aula.slice(0, 5)}-
                    {aula.fim_aula.slice(0, 5)} - {aula.nome_lab?.trim() || "Laboratorio"}
                  </p>
                </Link>
              ))
            ) : (
              <p className="rounded-[var(--radius-lg)] border border-dashed border-[color:var(--color-border)] px-4 py-5 text-sm text-[color:var(--color-muted)]">
                Nenhuma aula futura cadastrada.
              </p>
            )}
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="border border-[color:var(--color-border)] p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
              Proxima da fila
            </h2>
            <p className="mt-1 text-sm text-[color:var(--color-muted)]">
              O proximo item que merece atencao.
            </p>

            {nextAula ? (
              <div className="mt-5 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-4 py-4">
                <p className="text-sm font-semibold text-[color:var(--color-fg)]">
                  {resolveTurmaLabel(nextAula.turma)}
                </p>
                <p className="mt-2 text-sm text-[color:var(--color-muted)]">
                  {formatDatePtBR(nextAula.data_aula)} - {nextAula.inicio_aula.slice(0, 5)}-
                  {nextAula.fim_aula.slice(0, 5)}
                </p>
                <p className="mt-1 text-sm text-[color:var(--color-muted)]">
                  {nextAula.nome_lab?.trim() || "Laboratorio"}
                </p>
              </div>
            ) : (
              <p className="mt-5 rounded-[var(--radius-lg)] border border-dashed border-[color:var(--color-border)] px-4 py-4 text-sm text-[color:var(--color-muted)]">
                Nada pendente na agenda futura.
              </p>
            )}
          </Card>

          <Card className="border border-[color:var(--color-border)] p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
              Atalhos
            </h2>
            <div className="mt-5 space-y-3">
              {quickLinks.map((item) => {
                const Icon = Icons[item.icon];

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 transition hover:bg-[color:var(--color-surface-muted)]"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[color:var(--color-fg)]">
                        {item.label}
                      </p>
                      <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                        {item.description}
                      </p>
                    </div>
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] text-[color:var(--color-muted)]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </Card>
        </div>
      </section>
    </div>
  );
}
