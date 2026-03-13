import { getCurrentTecnico } from "@/lib/auth";
import { formatInAppTimeZone } from "@/lib/datetime";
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

function joinParts(parts: Array<string | null | undefined>) {
  return parts.filter((value) => String(value ?? "").trim().length > 0).join(" | ");
}

function toPdfBuffer(doc: PDFKit.PDFDocument) {
  return new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
}

function safeText(value: string, maxLen: number) {
  const trimmed = value.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, Math.max(0, maxLen - 3))}...`;
}

export async function GET(request: Request) {
  try {
    // Lazy-load heavy deps to reduce cold-start cost for other routes.
    // Use the standalone build so built-in font metrics are bundled (no fs reads for .afm files).
    const { default: PDFDocument } = await import("pdfkit/js/pdfkit.standalone.js");

    const session = await getCurrentTecnico();
    if (!session) {
      return new Response("Sessão expirada. Faça login novamente.", { status: 401 });
    }

    const url = new URL(request.url);
    const mes = url.searchParams.get("mes");
    const periodoInicio = url.searchParams.get("periodo_inicio");
    const periodoFim = url.searchParams.get("periodo_fim");
    const turma = url.searchParams.get("turma");
    const lab = url.searchParams.get("lab");
    const qRaw = url.searchParams.get("q");
    const download = url.searchParams.get("download") === "1";

    const mesValido = mes && /^\d{4}-\d{2}$/.test(mes) ? mes : null;
    const inicioValido =
      periodoInicio && /^\d{4}-\d{2}$/.test(periodoInicio) ? periodoInicio : null;
    const fimValido =
      periodoFim && /^\d{4}-\d{2}$/.test(periodoFim) ? periodoFim : null;
    const faixaInicio = inicioValido ?? mesValido;
    const faixaFim = fimValido ?? mesValido;
    const customRange = Boolean(faixaInicio && faixaFim && faixaInicio !== faixaFim);

    if (customRange) {
      const report = await getAgendaRangeReport({
        mes,
        periodo_inicio: periodoInicio,
        periodo_fim: periodoFim,
        turma,
        lab,
        q: qRaw,
      });
      if (report.error) {
        return new Response(report.error, { status: 500 });
      }

      const doc = new PDFDocument({
        size: "A4",
        layout: "landscape",
        margin: 36,
        info: {
          Title: `Agenda ${report.rangeWindow.startMonthKey} a ${report.rangeWindow.endMonthKey}`,
          Author: "ClassOps",
        },
      });

      const pdfPromise = toPdfBuffer(doc);

      doc
        .fontSize(18)
        .fillColor("#111827")
        .text(`Agenda de aulas - ${report.rangeWindow.label}`, {
          align: "left",
        });
      doc.moveDown(0.2);
      doc.fontSize(10).fillColor("#4B5563");
      const generatedAt = formatInAppTimeZone(new Date(), {
        dateStyle: "short",
        timeStyle: "short",
      });

      const filterInfo = joinParts([
        turma ? `Turma: ${safeText(turma, 24)}` : null,
        lab ? `Lab: ${safeText(lab, 24)}` : null,
        qRaw ? `Busca: ${safeText(qRaw, 56)}` : null,
        `Gerado em: ${generatedAt}`,
      ]);
      doc.text(filterInfo);

      const warning = report.warning ? safeText(report.warning, 180) : null;
      if (warning) {
        doc.moveDown(0.15);
        doc.fillColor("#92400E").text(`Aviso: ${warning}`);
      }

      doc.moveDown(0.6);
      doc
        .fontSize(10)
        .fillColor("#4B5563")
        .text(`Período: ${report.rangeWindow.startMonthLabel} até ${report.rangeWindow.endMonthLabel}`);
      doc
        .fontSize(10)
        .fillColor("#4B5563")
        .text(`Total: ${report.aulas.length} aula(s)`);
      doc.moveDown(0.6);

      const tableLeft = doc.page.margins.left;
      const tableWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
      const colData = 74;
      const colHora = 66;
      const colLab = 190;
      const colObs = 120;
      const colTurma = tableWidth - colData - colHora - colLab - colObs;
      const headerY = doc.y;

      function drawTableHeader(yPos: number) {
        doc.save();
        doc.rect(tableLeft, yPos, tableWidth, 18).fillAndStroke("#F3F4F6", "#E5E7EB");
        doc.restore();

        doc.fontSize(9).fillColor("#374151");
        doc.text("Data", tableLeft + 6, yPos + 5, { width: colData - 12 });
        doc.text("Horário", tableLeft + colData + 6, yPos + 5, { width: colHora - 12 });
        doc.text("Turma", tableLeft + colData + colHora + 6, yPos + 5, { width: colTurma - 12 });
        doc.text("Lab", tableLeft + colData + colHora + colTurma + 6, yPos + 5, { width: colLab - 12 });
        doc.text("Obs.", tableLeft + colData + colHora + colTurma + colLab + 6, yPos + 5, { width: colObs - 12 });
      }

      drawTableHeader(headerY);

      let y = headerY + 18;
      const rowHeight = 16;
      const monthHeaderHeight = 16;
      const bottomLimit = doc.page.height - doc.page.margins.bottom - 18;
      let currentMonthKey = "";

      const rows = [...report.aulas].sort((a, b) => {
        const dateCmp = a.data_aula.localeCompare(b.data_aula);
        if (dateCmp !== 0) return dateCmp;
        return a.inicio_aula.localeCompare(b.inicio_aula);
      });

      for (const aula of rows) {
        const rowMonthKey = aula.data_aula.slice(0, 7);
        if (rowMonthKey !== currentMonthKey) {
          if (y + monthHeaderHeight > bottomLimit) {
            doc.addPage({ size: "A4", layout: "landscape", margin: 36 });
            drawTableHeader(doc.page.margins.top);
            y = doc.page.margins.top + 18;
          }

          currentMonthKey = rowMonthKey;
          doc.save();
          doc.rect(tableLeft, y, tableWidth, monthHeaderHeight).fillAndStroke("#EFF6FF", "#DBEAFE");
          doc.restore();
          doc.fontSize(8.5).fillColor("#1E40AF").text(
            new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(
              new Date(`${rowMonthKey}-01T00:00:00`),
            ),
            tableLeft + 6,
            y + 4,
            { width: tableWidth - 12 },
          );
          y += monthHeaderHeight;
        }

        if (y + rowHeight > bottomLimit) {
          doc.addPage({ size: "A4", layout: "landscape", margin: 36 });
          drawTableHeader(doc.page.margins.top);
          y = doc.page.margins.top + 18;
        }

        doc.save();
        doc.rect(tableLeft, y, tableWidth, rowHeight).stroke("#E5E7EB");
        doc.restore();

        doc.fontSize(8.5).fillColor("#111827");
        doc.text(formatDatePtBR(aula.data_aula), tableLeft + 6, y + 4, { width: colData - 12 });
        doc.text(`${aula.inicio_aula.slice(0, 5)}-${aula.fim_aula.slice(0, 5)}`, tableLeft + colData + 6, y + 4, {
          width: colHora - 12,
        });
        doc.text(safeText(aula.turma_label, 70), tableLeft + colData + colHora + 6, y + 4, {
          width: colTurma - 12,
        });
        doc.text(safeText(aula.laboratorio_nome || "-", 34), tableLeft + colData + colHora + colTurma + 6, y + 4, {
          width: colLab - 12,
        });
        doc.text(safeText(aula.observacoes ?? "", 24), tableLeft + colData + colHora + colTurma + colLab + 6, y + 4, {
          width: colObs - 12,
        });

        y += rowHeight;
      }

      doc.end();
      const pdfBuffer = await pdfPromise;
      const body = new Uint8Array(pdfBuffer);
      const filename = `agenda-${report.rangeWindow.startMonthKey}-a-${report.rangeWindow.endMonthKey}.pdf`;

      return new Response(body, {
        headers: {
          "Content-Type": "application/pdf",
          "Cache-Control": "private, no-store, max-age=0",
          "Content-Disposition": `${download ? "attachment" : "inline"}; filename=\"${filename}\"`,
        },
      });
    }

    const report = await getMonthlyAgendaReport({ mes, turma, lab, q: qRaw });
    if (report.error) {
      return new Response(report.error, { status: 500 });
    }

    const doc = new PDFDocument({
      size: "A4",
      layout: "landscape",
      margin: 36,
      info: {
        Title: `Agenda mensal ${report.monthWindow.monthKey}`,
        Author: "ClassOps",
      },
    });

    const pdfPromise = toPdfBuffer(doc);

    doc.fontSize(18).fillColor("#111827").text(`Agenda mensal - ${report.monthWindow.monthLabel}`, {
      align: "left",
    });
    doc.moveDown(0.2);
    doc.fontSize(10).fillColor("#4B5563");
    const generatedAt = formatInAppTimeZone(new Date(), {
      dateStyle: "short",
      timeStyle: "short",
    });

    const filterInfo = joinParts([
      turma ? `Turma: ${safeText(turma, 16)}` : null,
      lab ? `Lab: ${safeText(lab, 16)}` : null,
      qRaw ? `Busca: ${safeText(qRaw, 40)}` : null,
      `Gerado em: ${generatedAt}`,
    ]);
    doc.text(filterInfo);

    const warning = report.warning ? safeText(report.warning, 120) : null;
    if (warning) {
      doc.moveDown(0.15);
      doc.fillColor("#92400E").text(`Aviso: ${warning}`);
    }

    doc.moveDown(0.6);

    const gridLeft = doc.page.margins.left;
    const gridRight = doc.page.width - doc.page.margins.right;
    const gridTop = doc.y;
    const gridBottom = doc.page.height - doc.page.margins.bottom - 12;
    const gridWidth = gridRight - gridLeft;
    const gridHeight = gridBottom - gridTop;

    const weeks = report.monthWindow.totalSlots / 7;
    const headerHeight = 18;
    const cellWidth = gridWidth / 7;
    const cellHeight = (gridHeight - headerHeight) / weeks;

    // Weekday header row.
    for (let col = 0; col < 7; col += 1) {
      const x = gridLeft + col * cellWidth;
      const y = gridTop;
      doc.save();
      doc.rect(x, y, cellWidth, headerHeight).fillAndStroke("#F3F4F6", "#E5E7EB");
      doc.restore();

      doc
        .fontSize(9)
        .fillColor("#374151")
        .text(weekDays[col], x, y + 5, { width: cellWidth, align: "center" });
    }

    // Cells.
    for (let slot = 0; slot < report.monthWindow.totalSlots; slot += 1) {
      const day = slot - report.monthWindow.firstWeekday + 1;
      const row = Math.floor(slot / 7);
      const col = slot % 7;
      const x = gridLeft + col * cellWidth;
      const y = gridTop + headerHeight + row * cellHeight;

      const inMonth = day >= 1 && day <= report.monthWindow.daysInMonth;

      doc.save();
      doc
        .rect(x, y, cellWidth, cellHeight)
        .fillAndStroke(inMonth ? "#FFFFFF" : "#F9FAFB", "#E5E7EB");
      doc.restore();

      if (!inMonth) {
        continue;
      }

      const dateKey = `${report.monthWindow.monthKey}-${String(day).padStart(2, "0")}`;
      const dayAulas = report.aulasByDate.get(dateKey) ?? [];

      doc.fontSize(9).fillColor("#111827").text(String(day), x + 3, y + 3, {
        width: 24,
        align: "left",
      });

      const lines = dayAulas.map((aula) => {
        const start = aula.inicio_aula.slice(0, 5);
        const labName = aula.laboratorio_nome ? ` @ ${aula.laboratorio_nome}` : "";
        return `${start} ${aula.turma_label}${labName}`;
      });

      const eventsText = lines.join("\n");
      doc.fontSize(8).fillColor("#111827");
      doc.text(eventsText || "Sem aula", x + 3, y + 16, {
        width: cellWidth - 6,
        height: cellHeight - 18,
        ellipsis: true,
      });
    }

    // List page
    doc.addPage({ size: "A4", layout: "landscape", margin: 36 });
    doc.fontSize(16).fillColor("#111827").text(`Listagem de aulas - ${report.monthWindow.monthLabel}`);
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor("#4B5563").text(`Total: ${report.aulas.length} aula(s)`);
    doc.moveDown(0.6);

    const tableLeft = doc.page.margins.left;
    const tableWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const colData = 72;
    const colHora = 64;
    const colLab = 160;
    const colObs = 110;
    const colTurma = tableWidth - colData - colHora - colLab - colObs;
    const headerY = doc.y;

    function drawTableHeader(yPos: number) {
      doc.save();
      doc.rect(tableLeft, yPos, tableWidth, 18).fillAndStroke("#F3F4F6", "#E5E7EB");
      doc.restore();

      doc.fontSize(9).fillColor("#374151");
      doc.text("Data", tableLeft + 6, yPos + 5, { width: colData - 12 });
      doc.text("Horário", tableLeft + colData + 6, yPos + 5, { width: colHora - 12 });
      doc.text("Turma", tableLeft + colData + colHora + 6, yPos + 5, { width: colTurma - 12 });
      doc.text("Lab", tableLeft + colData + colHora + colTurma + 6, yPos + 5, { width: colLab - 12 });
      doc.text("Obs.", tableLeft + colData + colHora + colTurma + colLab + 6, yPos + 5, { width: colObs - 12 });
    }

    drawTableHeader(headerY);

    let y = headerY + 18;
    const rowHeight = 16;
    const bottomLimit = doc.page.height - doc.page.margins.bottom - 18;

    const rows = [...report.aulas].sort((a, b) => {
      const dateCmp = a.data_aula.localeCompare(b.data_aula);
      if (dateCmp !== 0) return dateCmp;
      return a.inicio_aula.localeCompare(b.inicio_aula);
    });

    for (const aula of rows) {
      if (y + rowHeight > bottomLimit) {
        doc.addPage({ size: "A4", layout: "landscape", margin: 36 });
        drawTableHeader(doc.page.margins.top);
        y = doc.page.margins.top + 18;
      }

      doc.save();
      doc.rect(tableLeft, y, tableWidth, rowHeight).stroke("#E5E7EB");
      doc.restore();

      doc.fontSize(8.5).fillColor("#111827");
      doc.text(formatDatePtBR(aula.data_aula), tableLeft + 6, y + 4, { width: colData - 12 });
      doc.text(`${aula.inicio_aula.slice(0, 5)}-${aula.fim_aula.slice(0, 5)}`, tableLeft + colData + 6, y + 4, {
        width: colHora - 12,
      });
      doc.text(safeText(aula.turma_label, 64), tableLeft + colData + colHora + 6, y + 4, {
        width: colTurma - 12,
      });
      doc.text(safeText(aula.laboratorio_nome || "-", 28), tableLeft + colData + colHora + colTurma + 6, y + 4, {
        width: colLab - 12,
      });
      doc.text(safeText(aula.observacoes ?? "", 20), tableLeft + colData + colHora + colTurma + colLab + 6, y + 4, {
        width: colObs - 12,
      });

      y += rowHeight;
    }

    doc.end();
    const pdfBuffer = await pdfPromise;
    const body = new Uint8Array(pdfBuffer);

    const filename = `agenda-${report.monthWindow.monthKey}.pdf`;
    return new Response(body, {
      headers: {
        "Content-Type": "application/pdf",
        "Cache-Control": "private, no-store, max-age=0",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename=\"${filename}\"`,
      },
    });
  } catch (error) {
    // Surface the error to the client (and keep it easy to debug).
    console.error("[report][aulas][monthly][pdf]", error);
    const message = error instanceof Error ? error.message : "Falha ao gerar PDF.";
    return new Response(message, { status: 500 });
  }
}
