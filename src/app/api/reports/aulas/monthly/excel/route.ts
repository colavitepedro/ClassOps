import { getCurrentTecnico } from "@/lib/auth";
import {
  getAgendaRangeReport,
  getMonthlyAgendaReport,
} from "@/lib/reports/aulas-monthly";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const weekDays = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

function formatDatePtBR(dateIso: string) {
  const [year, month, day] = dateIso.split("-");
  return `${day}/${month}/${year}`;
}

export async function GET(request: Request) {
  // Lazy-load heavy deps to reduce cold-start cost for other routes.
  const ExcelJS = (await import("exceljs")).default;

  const session = await getCurrentTecnico();
  if (!session) {
    return new Response("Sessão expirada. Faça login novamente.", {
      status: 401,
    });
  }

  const url = new URL(request.url);
  const mes = url.searchParams.get("mes");
  const periodoInicio = url.searchParams.get("periodo_inicio");
  const periodoFim = url.searchParams.get("periodo_fim");
  const turma = url.searchParams.get("turma");
  const lab = url.searchParams.get("lab");
  const q = url.searchParams.get("q");

  const mesValido = mes && /^\d{4}-\d{2}$/.test(mes) ? mes : null;
  const inicioValido =
    periodoInicio && /^\d{4}-\d{2}$/.test(periodoInicio) ? periodoInicio : null;
  const fimValido =
    periodoFim && /^\d{4}-\d{2}$/.test(periodoFim) ? periodoFim : null;
  const faixaInicio = inicioValido ?? mesValido;
  const faixaFim = fimValido ?? mesValido;
  const customRange = Boolean(
    faixaInicio && faixaFim && faixaInicio !== faixaFim,
  );

  if (customRange) {
    const rangeReport = await getAgendaRangeReport({
      mes,
      periodo_inicio: periodoInicio,
      periodo_fim: periodoFim,
      turma,
      lab,
      q,
    });
    if (rangeReport.error) {
      return new Response(rangeReport.error, { status: 500 });
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "ClassOps";
    workbook.created = new Date();

    const list = workbook.addWorksheet("Aulas (período)", {
      views: [{ state: "frozen", ySplit: 1 }],
    });

    list.columns = [
      { header: "Data", key: "data", width: 12 },
      { header: "Início", key: "inicio", width: 8 },
      { header: "Fim", key: "fim", width: 8 },
      { header: "Mês", key: "mes", width: 20 },
      { header: "Turma", key: "turma", width: 44 },
      { header: "Professor", key: "professor", width: 24 },
      { header: "Laboratório", key: "lab", width: 22 },
      { header: "Observações", key: "obs", width: 40 },
    ];

    list.getRow(1).font = { bold: true, name: "Calibri" };
    list.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF3F4F6" },
    };
    list.getRow(1).alignment = { vertical: "middle" };

    const rows = [...rangeReport.aulas].sort((a, b) => {
      const dateCmp = a.data_aula.localeCompare(b.data_aula);
      if (dateCmp !== 0) return dateCmp;
      return a.inicio_aula.localeCompare(b.inicio_aula);
    });

    rows.forEach((aula) => {
      list.addRow({
        data: formatDatePtBR(aula.data_aula),
        inicio: aula.inicio_aula.slice(0, 5),
        fim: aula.fim_aula.slice(0, 5),
        mes: new Intl.DateTimeFormat("pt-BR", {
          month: "long",
          year: "numeric",
        }).format(new Date(`${aula.data_aula}T00:00:00`)),
        turma: aula.turma_label,
        professor: aula.professor_nome || "-",
        lab: aula.laboratorio_nome || "-",
        obs: aula.observacoes ?? "",
      });
    });

    list.eachRow((row) => {
      row.alignment = { vertical: "top", wrapText: true };
    });

    const summary = workbook.addWorksheet("Resumo");
    summary.columns = [{ width: 64 }, { width: 90 }];
    summary.addRow([
      "Período",
      `${rangeReport.rangeWindow.startMonthLabel} até ${rangeReport.rangeWindow.endMonthLabel}`,
    ]);
    summary.addRow(["Total de aulas", String(rangeReport.aulas.length)]);
    summary.addRow(["Turma (filtro)", turma || "Todas"]);
    summary.addRow(["Laboratório (filtro)", lab || "Todos"]);
    summary.addRow(["Busca (filtro)", q || "-"]);
    if (rangeReport.warning) {
      summary.addRow(["Aviso", rangeReport.warning]);
    }
    summary.getColumn(1).font = { bold: true, name: "Calibri" };
    summary.eachRow((row) => {
      row.alignment = { vertical: "top", wrapText: true };
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const body =
      buffer instanceof ArrayBuffer
        ? new Uint8Array(buffer)
        : new Uint8Array(buffer);
    const filename = `agenda-${rangeReport.rangeWindow.startMonthKey}-a-${rangeReport.rangeWindow.endMonthKey}.xlsx`;

    return new Response(body, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  }

  const report = await getMonthlyAgendaReport({ mes, turma, lab, q });
  if (report.error) {
    return new Response(report.error, { status: 500 });
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "ClassOps";
  workbook.created = new Date();

  const title = `Agenda mensal - ${report.monthWindow.monthLabel}`;

  const sheet = workbook.addWorksheet("Agenda", {
    views: [{ showGridLines: false }],
    pageSetup: {
      orientation: "landscape",
      paperSize: 9, // A4
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
      horizontalCentered: true,
    },
  });

  sheet.columns = weekDays.map(() => ({ width: 26 }));

  sheet.mergeCells(1, 1, 1, 7);
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = title;
  titleCell.font = { bold: true, size: 16, name: "Calibri" };
  titleCell.alignment = { horizontal: "center", vertical: "middle" };
  sheet.getRow(1).height = 28;

  weekDays.forEach((label, index) => {
    const cell = sheet.getCell(2, index + 1);
    cell.value = label;
    cell.font = {
      bold: true,
      size: 11,
      name: "Calibri",
      color: { argb: "FF1F2937" },
    };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF3F4F6" },
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FFE5E7EB" } },
      left: { style: "thin", color: { argb: "FFE5E7EB" } },
      bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
      right: { style: "thin", color: { argb: "FFE5E7EB" } },
    };
  });
  sheet.getRow(2).height = 18;

  const weeks = report.monthWindow.totalSlots / 7;
  const startRow = 3;

  for (let week = 0; week < weeks; week += 1) {
    const rowIndex = startRow + week;
    const row = sheet.getRow(rowIndex);
    row.height = 96;

    for (let dow = 0; dow < 7; dow += 1) {
      const slot = week * 7 + dow;
      const day = slot - report.monthWindow.firstWeekday + 1;
      const cell = sheet.getCell(rowIndex, dow + 1);

      cell.alignment = { wrapText: true, vertical: "top" };
      cell.border = {
        top: { style: "thin", color: { argb: "FFE5E7EB" } },
        left: { style: "thin", color: { argb: "FFE5E7EB" } },
        bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
        right: { style: "thin", color: { argb: "FFE5E7EB" } },
      };

      if (day < 1 || day > report.monthWindow.daysInMonth) {
        cell.value = "";
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF9FAFB" },
        };
        continue;
      }

      const dateKey = `${report.monthWindow.monthKey}-${String(day).padStart(2, "0")}`;
      const dayAulas = report.aulasByDate.get(dateKey) ?? [];

      const lines = dayAulas.map((aula) => {
        const start = aula.inicio_aula.slice(0, 5);
        const labName = aula.laboratorio_nome
          ? ` @ ${aula.laboratorio_nome}`
          : "";
        return `${start} ${aula.turma_label}${labName}`;
      });

      const richText: import("exceljs").CellRichTextValue["richText"] = [
        {
          text: `${day}\n`,
          font: { bold: true, size: 12, name: "Calibri" },
        },
        {
          text: lines.join("\n"),
          font: { size: 10, name: "Calibri" },
        },
      ];

      cell.value = { richText };
    }
  }

  const list = workbook.addWorksheet("Aulas", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  list.columns = [
    { header: "Data", key: "data", width: 12 },
    { header: "Início", key: "inicio", width: 8 },
    { header: "Fim", key: "fim", width: 8 },
    { header: "Turma", key: "turma", width: 44 },
    { header: "Professor", key: "professor", width: 24 },
    { header: "Laboratório", key: "lab", width: 22 },
    { header: "Observações", key: "obs", width: 40 },
  ];

  list.getRow(1).font = { bold: true, name: "Calibri" };
  list.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFF3F4F6" },
  };
  list.getRow(1).alignment = { vertical: "middle" };

  report.aulas.forEach((aula) => {
    list.addRow({
      data: formatDatePtBR(aula.data_aula),
      inicio: aula.inicio_aula.slice(0, 5),
      fim: aula.fim_aula.slice(0, 5),
      turma: aula.turma_label,
      professor: aula.professor_nome || "-",
      lab: aula.laboratorio_nome || "-",
      obs: aula.observacoes ?? "",
    });
  });

  list.eachRow((row) => {
    row.alignment = { vertical: "top", wrapText: true };
  });

  if (report.warning) {
    const notes = workbook.addWorksheet("Notas");
    notes.columns = [{ width: 120 }];
    notes.getCell("A1").value = report.warning;
    notes.getCell("A1").alignment = { wrapText: true, vertical: "top" };
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const body =
    buffer instanceof ArrayBuffer
      ? new Uint8Array(buffer)
      : new Uint8Array(buffer);
  const filename = `agenda-${report.monthWindow.monthKey}.xlsx`;

  return new Response(body, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
