import Link from "next/link";

import { CrudPageHeader } from "@/components/crud/CrudPageHeader";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { ConfirmActionForm } from "@/components/ui/confirm-action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FkAutocomplete } from "@/components/ui/fk-autocomplete";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import {
  getAgendaAulas,
  normalizeMonth,
  normalizeStatusFilter,
  toTurmaLabelInput,
  type AgendaAulaRow,
  type AulaStatusFilter,
} from "@/lib/aulas-data";
import { getCurrentMonthKey, getTodayIsoDate } from "@/lib/datetime";
import { parseIdTokenFromLookup } from "@/lib/dashboard";
import {
  getLaboratorioLookupLabelById,
  getTurmaLookupLabelById,
} from "@/lib/lookups";
import {
  buildTurmaBaseLabel,
  buildTurmaLabelMap,
  type TurmaLabelInput,
} from "@/lib/turma-label";

import { deleteAula } from "./actions";

type SearchParams = Promise<{
  error?: string;
  message?: string;
  mes?: string;
  periodo_inicio?: string;
  periodo_fim?: string;
  turma?: string;
  lab?: string;
  q?: string;
  status?: string;
}>;

interface AulasPageProps {
  searchParams: SearchParams;
}

const weekDays = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sab", "Dom"];

const subtleBlueButtonClass =
  "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)] shadow-sm hover:border-[color:var(--tone-info-border)] hover:bg-[color:var(--tone-info-bg)] hover:text-[color:var(--tone-info-fg)] hover:brightness-95 hover:shadow-md";

const monthlyControlBaseClass =
  "inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs font-semibold uppercase tracking-[0.14em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/25";

const monthlyControlNeutralClass =
  `${monthlyControlBaseClass} border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-muted)] hover:border-[color:var(--color-fg)]/20 hover:bg-[color:var(--color-surface-muted)] hover:text-[color:var(--color-fg)]`;

const monthlyControlTodayClass =
  `${monthlyControlBaseClass} border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-fg)] shadow-sm hover:border-[color:var(--color-fg)]/20 hover:bg-[color:var(--color-surface-muted)]`;

const monthlyControlTodayActiveClass =
  `${monthlyControlBaseClass} border-[color:var(--color-fg)]/20 bg-[color:var(--color-surface-muted)] text-[color:var(--color-fg)] ring-1 ring-[color:var(--color-fg)]/10`;

function formatDatePtBR(dateIso: string) {
  const [year, month, day] = dateIso.split("-");
  return `${day}/${month}/${year}`;
}

function resolveLabLabel(nomeLab: string | null | undefined) {
  return nomeLab?.trim() || "Laboratorio";
}

function buildMonthHref(
  targetMonth: string,
  params: {
    turma?: string;
    lab?: string;
    q?: string;
    status?: AulaStatusFilter;
    periodo_inicio?: string;
    periodo_fim?: string;
  },
) {
  const query = new URLSearchParams();
  query.set("mes", targetMonth);
  if (params.q) query.set("q", params.q);
  if (params.turma) query.set("turma", params.turma);
  if (params.lab) query.set("lab", params.lab);
  if (params.status && params.status !== "todas") query.set("status", params.status);
  if (params.periodo_inicio) query.set("periodo_inicio", params.periodo_inicio);
  if (params.periodo_fim) query.set("periodo_fim", params.periodo_fim);
  return `/dashboard/aulas?${query.toString()}`;
}

function buildCreateAulaHref(targetDate: string, monthKey: string) {
  const query = new URLSearchParams();
  query.set("mes", monthKey);
  query.set("data", targetDate);
  return `/dashboard/aulas/nova?${query.toString()}`;
}

export default async function AulasPage({ searchParams }: AulasPageProps) {
  const params = await searchParams;
  const monthKey = normalizeMonth(params.mes);
  const periodoInicio = normalizeMonth(params.periodo_inicio ?? monthKey);
  const periodoFim = normalizeMonth(params.periodo_fim ?? monthKey);
  const selectedTurma = parseIdTokenFromLookup(params.turma ?? null);
  const selectedLab = parseIdTokenFromLookup(params.lab ?? null);
  const query = String(params.q ?? "").trim();
  const statusFilter = normalizeStatusFilter(params.status);

  const [agenda, selectedTurmaLabel, selectedLabLabel] = await Promise.all([
    getAgendaAulas({
      monthKey,
      turmaId: selectedTurma,
      labId: selectedLab,
      query,
      status: statusFilter,
    }),
    selectedTurma ? getTurmaLookupLabelById(selectedTurma) : Promise.resolve(null),
    selectedLab ? getLaboratorioLookupLabelById(selectedLab) : Promise.resolve(null),
  ]);

  const aulas = agenda.rows;
  const turmaInputMap = new Map<number, TurmaLabelInput>();
  aulas.forEach((aula) => {
    if (!turmaInputMap.has(aula.id_turma)) {
      turmaInputMap.set(aula.id_turma, toTurmaLabelInput(aula));
    }
  });

  const turmaInputs = Array.from(turmaInputMap.values());
  const turmaBaseLabels = buildTurmaLabelMap(turmaInputs);
  const turmaLabelsWithProfessor = buildTurmaLabelMap(turmaInputs, {
    includeProfessor: true,
  });

  function turmaLabel(aula: AgendaAulaRow, options: { includeProfessor?: boolean } = {}) {
    const turma = turmaInputMap.get(aula.id_turma);
    if (!turma) {
      return "Turma";
    }

    const labelMap = options.includeProfessor ? turmaLabelsWithProfessor : turmaBaseLabels;
    return labelMap.get(aula.id_turma) ?? buildTurmaBaseLabel(turma, options);
  }

  const aulasByDate = new Map<string, AgendaAulaRow[]>();
  aulas.forEach((aula) => {
    const current = aulasByDate.get(aula.data_aula) ?? [];
    current.push(aula);
    aulasByDate.set(aula.data_aula, current);
  });

  const totalSlots =
    Math.ceil((agenda.monthWindow.firstWeekday + agenda.monthWindow.daysInMonth) / 7) * 7;
  const todayKey = getTodayIsoDate();
  const selectedTurmaLookup = selectedTurmaLabel ?? (selectedTurma ? `#${selectedTurma}` : "");
  const selectedLabLookup = selectedLabLabel ?? (selectedLab ? `#${selectedLab}` : "");
  const monthNavState = {
    turma: selectedTurma ? String(selectedTurma) : undefined,
    lab: selectedLab ? String(selectedLab) : undefined,
    q: query || undefined,
    status: statusFilter,
    periodo_inicio: params.periodo_inicio,
    periodo_fim: params.periodo_fim,
  };
  const prevHref = buildMonthHref(agenda.monthWindow.prevMonth, monthNavState);
  const nextHref = buildMonthHref(agenda.monthWindow.nextMonth, monthNavState);
  const todayMonth = getCurrentMonthKey();
  const isCurrentMonth = monthKey === todayMonth;
  const todayHref = buildMonthHref(todayMonth, monthNavState);
  const exportPeriodLabel =
    periodoInicio === periodoFim ? periodoInicio : `${periodoInicio} ate ${periodoFim}`;
  const mergedError = [params.error, agenda.error].filter(Boolean).join(" ");

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title="Aulas"
        description="Cadastre aulas e acompanhe a agenda mensal por cores."
        createHref={`/dashboard/aulas/nova?mes=${monthKey}`}
        createLabel="Cadastrar aula"
        createVariant="secondary"
        createClassName={subtleBlueButtonClass}
      />
      <FeedbackBanner error={mergedError || undefined} message={params.message} />

      <Card className="p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Filtros</h2>
            <p className="mt-1 text-sm text-[color:var(--color-muted)]">
              Filtre por mes, turma, laboratorio ou texto.
            </p>
          </div>
          <Link
            href={`/dashboard/aulas?mes=${monthKey}`}
            className="rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)] transition hover:border-[color:var(--color-fg)] hover:text-[color:var(--color-fg)]"
          >
            Limpar filtros
          </Link>
        </div>

        <form id="aulas-filters-form" method="GET" className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Mes</label>
            <Input type="month" name="mes" defaultValue={monthKey} className="h-11 min-w-0" />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Buscar</label>
            <Input name="q" defaultValue={query} placeholder="Turma, disciplina, professor..." className="h-11 min-w-0" />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Status</label>
            <select name="status" defaultValue={statusFilter} className="h-11 w-full min-w-0 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]">
              <option value="todas">Todas</option>
              <option value="finalizadas">Somente finalizadas</option>
              <option value="nao_finalizadas">Nao finalizadas</option>
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Turma</label>
            <FkAutocomplete name="turma_search" hiddenInputName="turma" selectedId={selectedTurma} selectedLabel={selectedTurmaLookup} placeholder="Digite a turma (nome ou #ID)" lookupEndpoint="/api/lookups/turmas" minQueryLength={1} className="h-11 min-w-0" />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Laboratorio</label>
            <FkAutocomplete name="lab_search" hiddenInputName="lab" selectedId={selectedLab} selectedLabel={selectedLabLookup} placeholder="Digite o laboratorio (nome ou #ID)" lookupEndpoint="/api/lookups/laboratorios" minQueryLength={1} className="h-11 min-w-0" />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Exportar de</label>
            <Input type="month" name="periodo_inicio" defaultValue={periodoInicio} className="h-11 min-w-0" />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Exportar ate</label>
            <Input type="month" name="periodo_fim" defaultValue={periodoFim} className="h-11 min-w-0" />
          </div>
          <div className="flex items-end md:col-span-2 xl:col-span-4 xl:justify-end">
            <Button type="submit" variant="secondary" className={`w-full md:w-auto md:min-w-[150px] ${subtleBlueButtonClass}`}>
              <Icons.filter aria-hidden="true" className="h-5 w-5" />
              Aplicar
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Agenda mensal</h2>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <div className="inline-flex items-center gap-1 rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)]/60 p-1">
              <button type="submit" form="aulas-filters-form" formMethod="get" formAction="/api/reports/aulas/monthly/pdf?download=1" className={monthlyControlNeutralClass}>PDF</button>
              <button type="submit" form="aulas-filters-form" formMethod="get" formAction="/api/reports/aulas/monthly/excel" className={monthlyControlNeutralClass}>Excel</button>
            </div>
            <span className="hidden rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[color:var(--color-muted)] lg:inline-flex">
              Exportacao: {exportPeriodLabel}
            </span>
            <div className="inline-flex items-center gap-1 rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)]/60 p-1">
              <Link href={prevHref} className={monthlyControlNeutralClass}>Anterior</Link>
              <span className="inline-flex h-9 items-center rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-fg)]">
                {agenda.monthWindow.monthLabel}
              </span>
              <Link href={nextHref} className={monthlyControlNeutralClass}>Proximo</Link>
              <Link href={todayHref} aria-current={isCurrentMonth ? "date" : undefined} className={`${isCurrentMonth ? monthlyControlTodayActiveClass : monthlyControlTodayClass} ${isCurrentMonth ? "pointer-events-none cursor-default" : ""}`}>
                <Icons.calendar aria-hidden="true" className="h-3.5 w-3.5" />
                Hoje
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <div className="min-w-[900px]">
            <div className="grid grid-cols-7 gap-2">
              {weekDays.map((day) => (
                <div key={day} className="rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-2 py-1 text-center text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                  {day}
                </div>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-7 gap-2">
              {Array.from({ length: totalSlots }, (_, slot) => {
                const day = slot - agenda.monthWindow.firstWeekday + 1;
                if (day < 1 || day > agenda.monthWindow.daysInMonth) {
                  return <div key={`blank-${slot}`} className="min-h-28 rounded-lg border border-dashed border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)]/60" />;
                }

                const dateKey = `${monthKey}-${String(day).padStart(2, "0")}`;
                const dayAulas = aulasByDate.get(dateKey) ?? [];
                const isToday = dateKey === todayKey;

                return (
                  <div key={dateKey} className="min-h-[8.75rem] rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-2">
                    <div className="mb-2 flex items-center justify-between">
                      <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${isToday ? "bg-[color:var(--color-accent)] text-white" : "text-[color:var(--color-fg)]"}`}>{day}</span>
                      <Link href={buildCreateAulaHref(dateKey, monthKey)} className="text-[10px] uppercase tracking-[0.14em] text-[color:var(--color-muted)] hover:text-[color:var(--color-fg)]">
                        + aula
                      </Link>
                    </div>
                    <div className="space-y-1">
                      {dayAulas.length > 0 ? (
                        dayAulas.slice(0, 3).map((aula) => {
                          const labLabel = resolveLabLabel(aula.nome_lab);

                          return (
                            <Link key={aula.id_aula} href={`/dashboard/aulas/${aula.id_aula}?mes=${monthKey}`} className={`block rounded-md border px-2 py-1 text-[11px] font-medium leading-snug whitespace-normal break-words transition hover:opacity-90 ${aula.is_finalizada ? "opacity-60" : ""}`} style={{ borderColor: `${aula.cor_hex}66`, backgroundColor: `${aula.cor_hex}1F`, color: aula.cor_hex }} title={`${aula.inicio_aula.slice(0, 5)} ${turmaLabel(aula)} | ${labLabel}`}>
                              <span className={aula.is_finalizada ? "line-through decoration-[1px]" : ""}>
                                <span className="font-semibold">{aula.inicio_aula.slice(0, 5)}</span> {turmaLabel(aula)}
                              </span>
                              <span className="mt-1 block text-[9px] uppercase tracking-[0.08em] text-black/70">{labLabel}</span>
                            </Link>
                          );
                        })
                      ) : (
                        <p className="pt-2 text-xs text-[color:var(--color-muted)]">Sem aula</p>
                      )}
                      {dayAulas.length > 3 ? <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[color:var(--color-muted)]">+{dayAulas.length - 3} itens</p> : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
            Aulas do mes selecionado
          </h2>
          <span className="text-sm text-[color:var(--color-muted)]">{aulas.length} registros</span>
        </div>

        {aulas.length > 0 ? (
          <div className="mt-4 space-y-3">
            {aulas.map((aula) => {
              const professorNome =
                toTurmaLabelInput(aula).turma_professor?.[0]?.professor?.nome ?? "Sem professor";

              return (
                <article
                  key={aula.id_aula}
                  className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[color:var(--color-fg)]">
                        {formatDatePtBR(aula.data_aula)} {aula.inicio_aula.slice(0, 5)}-
                        {aula.fim_aula.slice(0, 5)}
                      </p>
                      <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                        {turmaLabel(aula, { includeProfessor: true })}
                      </p>
                      <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                        Professor: {professorNome}
                      </p>
                      <p className="mt-1 inline-flex items-center gap-1 text-xs text-[color:var(--color-muted)]">
                        <Icons.flask aria-hidden="true" className="h-3 w-3" />
                        {resolveLabLabel(aula.nome_lab)}
                      </p>
                    </div>
                    <span
                      className="h-4 w-4 shrink-0 rounded-full border border-black/10"
                      style={{ backgroundColor: aula.cor_hex }}
                      aria-label={`Cor ${aula.cor_hex}`}
                      title={aula.cor_hex}
                    />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Link
                      href={`/dashboard/aulas/${aula.id_aula}?mes=${monthKey}`}
                      className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] px-3 py-1 text-xs font-medium"
                    >
                      <Icons.eye aria-hidden="true" className="h-4 w-4" />
                      Consultar
                    </Link>
                    <Link
                      href={`/dashboard/aulas/${aula.id_aula}/editar?mes=${monthKey}`}
                      className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] px-3 py-1 text-xs font-medium"
                    >
                      <Icons.pencil aria-hidden="true" className="h-4 w-4" />
                      Editar
                    </Link>
                    <ConfirmActionForm
                      action={deleteAula}
                      confirmTitle="Excluir aula?"
                      confirmDescription="Confirme para remover o registro da aula. As movimentacoes de estoque vinculadas serao mantidas no historico."
                      confirmLabel="Excluir"
                      cancelLabel="Cancelar"
                      tone="danger"
                    >
                      <input type="hidden" name="id_aula" value={aula.id_aula} />
                      <input type="hidden" name="mes" value={monthKey} />
                      <button className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-danger)]/40 px-3 py-1 text-xs font-medium text-[color:var(--color-danger)]">
                        <Icons.trash aria-hidden="true" className="h-4 w-4" />
                        Excluir
                      </button>
                    </ConfirmActionForm>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="mt-4 text-sm text-[color:var(--color-muted)]">
            Nenhuma aula cadastrada para este mes.
          </p>
        )}
      </Card>
    </div>
  );
}
