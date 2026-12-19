/**
 * Servicio de generación de reportes en PDF para rondas cerradas.
 * Incluye branding institucional de Prisma by GEMA, Universidad de la Amazonia y Grupo GEMA,
 * con las matrices Seleccionada (Macrotendencia y Tendencia), Mixta por Tendencia
 * y el gráfico vectorial del plano Importancia vs. Gobernabilidad.
 * Capa: Servicio (Backend MVC).
 */
import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import { ExpertSector, RegnierRating, RoundStatus } from '@prisma/client';
import { AppError } from '../utils/appError';
import {
  getRoundMatrices,
  getRoundOverview,
  RATING_COLOR,
} from './analytics.service';

const SECTOR_LABEL: Record<ExpertSector, string> = {
  PODER: 'Poder',
  COMUNIDAD: 'Comunidad',
  SABER: 'Saber',
  PRODUCTIVO: 'Productivo',
  AMBIENTAL: 'Ambiental',
};

const RATING_TEXT_COLOR: Record<RegnierRating, string> = {
  MP: '#ffffff',
  P: '#0f172a',
  D: '#0f172a',
  IP: '#0f172a',
  MIP: '#ffffff',
  SR: '#334155',
};

function resolveAssetPath(filename: string): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'assets', filename),
    path.resolve(process.cwd(), '..', 'frontend', 'public', filename),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function drawMatrixTable(
  doc: PDFKit.PDFDocument,
  title: string,
  experts: { id: string; fullName: string }[],
  rows: {
    name: string;
    favorabilityScore: number | null;
    cells: { rating: RegnierRating }[];
  }[],
) {
  if (doc.y > 680) doc.addPage();

  doc
    .fontSize(11)
    .fillColor('#0f172a')
    .font('Helvetica-Bold')
    .text(title, 45);
  doc.moveDown(0.4);

  const startX = 45;
  const tableWidth = 505;
  const promColWidth = 38;
  const maxExperts = Math.min(experts.length, 12);
  const expColWidth =
    maxExperts > 0 ? Math.min(28, Math.floor(210 / maxExperts)) : 28;
  const nameColWidth = tableWidth - promColWidth - expColWidth * maxExperts;
  const rowHeight = 18;

  const drawHeader = () => {
    const y = doc.y;
    doc.rect(startX, y, tableWidth, rowHeight).fill('#f1f5f9');
    doc
      .fontSize(7.5)
      .fillColor('#475569')
      .font('Helvetica-Bold')
      .text('Elemento', startX + 6, y + 5, {
        width: nameColWidth - 10,
        ellipsis: true,
      });

    for (let i = 0; i < maxExperts; i++) {
      doc.text(`E${i + 1}`, startX + nameColWidth + i * expColWidth, y + 5, {
        width: expColWidth,
        align: 'center',
      });
    }

    doc.text(
      'Prom.',
      startX + nameColWidth + maxExperts * expColWidth,
      y + 5,
      { width: promColWidth, align: 'center' },
    );
    doc.y = y + rowHeight;
  };

  drawHeader();

  for (const row of rows) {
    if (doc.y + rowHeight > 760) {
      doc.addPage();
      drawHeader();
    }

    const y = doc.y;
    doc
      .rect(startX, y, tableWidth, rowHeight)
      .strokeColor('#e2e8f0')
      .lineWidth(0.5)
      .stroke();

    doc
      .fontSize(7.5)
      .fillColor('#1e293b')
      .font('Helvetica')
      .text(row.name, startX + 6, y + 5, {
        width: nameColWidth - 10,
        height: rowHeight - 4,
        ellipsis: true,
      });

    for (let i = 0; i < maxExperts; i++) {
      const cell = row.cells[i];
      const cellX = startX + nameColWidth + i * expColWidth;
      if (cell) {
        doc
          .rect(cellX + 1, y + 1.5, expColWidth - 2, rowHeight - 3)
          .fill(RATING_COLOR[cell.rating]);
        doc
          .fontSize(7)
          .fillColor(RATING_TEXT_COLOR[cell.rating])
          .font('Helvetica-Bold')
          .text(cell.rating, cellX, y + 5, {
            width: expColWidth,
            align: 'center',
          });
      }
    }

    doc
      .fontSize(7.5)
      .fillColor('#0f172a')
      .font('Helvetica-Bold')
      .text(
        row.favorabilityScore !== null ? String(row.favorabilityScore) : '—',
        startX + nameColWidth + maxExperts * expColWidth,
        y + 5,
        { width: promColWidth, align: 'center' },
      );

    doc.y = y + rowHeight;
  }

  doc.moveDown(1);
}

/**
 * Genera un buffer PDF con el reporte de una ronda cerrada:
 * 1. Matriz Seleccionada por Macrotendencia
 * 2. Matriz Seleccionada por Tendencia
 * 3. Matriz Mixta por Tendencia
 * 4. Gráfico del Plano Importancia vs. Gobernabilidad
 *
 * @param roundId - Identificador UUID de la ronda.
 * @param sector - Filtro opcional por sector de experto.
 * @returns Buffer del documento PDF generado y nombre de archivo sugerido.
 * @throws {AppError} 400 si la ronda aún no está en estado CLOSED.
 */
export async function generateRoundPdfReport(
  roundId: string,
  sector?: ExpertSector,
): Promise<{ buffer: Buffer; filename: string }> {
  const [overview, matrices] = await Promise.all([
    getRoundOverview(roundId, sector),
    getRoundMatrices(roundId, sector),
  ]);

  if (overview.round.status !== RoundStatus.CLOSED) {
    throw new AppError(
      'El reporte PDF solo puede descargarse cuando la ronda está cerrada.',
      400,
      'ROUND_NOT_CLOSED',
    );
  }

  const prismaLogo = resolveAssetPath('prisma-logo-horizontal.png');
  const gemaLogo = resolveAssetPath('LogoGema.jpeg');

  const doc = new PDFDocument({
    size: 'A4',
    margin: 45,
    bufferPages: true,
    info: {
      Title: `Reporte ${overview.round.title} — Prisma by GEMA`,
      Author: 'Prisma by GEMA · Universidad de la Amazonia',
    },
  });

  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));

  const pdfDone = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  // Encabezado con logos
  const topY = doc.y;
  if (prismaLogo) {
    doc.image(prismaLogo, 45, topY, { height: 34 });
  } else {
    doc
      .fontSize(16)
      .fillColor('#059669')
      .font('Helvetica-Bold')
      .text('Prisma by GEMA', 45, topY);
  }

  if (gemaLogo) {
    doc.image(gemaLogo, 485, topY - 4, { height: 42 });
  }

  doc.moveDown(2.8);

  doc
    .fontSize(16)
    .fillColor('#0f172a')
    .font('Helvetica-Bold')
    .text('Reporte de Resultados — Ábaco de Régnier');
  doc
    .fontSize(12)
    .fillColor('#059669')
    .font('Helvetica-Bold')
    .text(overview.round.title);

  doc
    .moveDown(0.3)
    .fontSize(8.5)
    .fillColor('#64748b')
    .font('Helvetica')
    .text(
      `Vigencia: ${new Date(overview.round.startDate).toLocaleDateString('es-CO')} al ${new Date(
        overview.round.endDate,
      ).toLocaleDateString('es-CO')}   |   Filtro: ${
        sector ? SECTOR_LABEL[sector] : 'Todos los sectores'
      }   |   Expertos: ${overview.kpis.completedCount}/${overview.kpis.totalInvited}`,
    );

  doc.moveDown(0.7);
  doc.moveTo(45, doc.y).lineTo(550, doc.y).strokeColor('#e2e8f0').stroke();
  doc.moveDown(0.8);

  // 1. Instrumento de la Ronda (Macrotendencias y Tendencias)
  doc
    .fontSize(11)
    .fillColor('#0f172a')
    .font('Helvetica-Bold')
    .text('1. Instrumento de la Ronda (Macrotendencias y Tendencias)', 45);
  doc.moveDown(0.4);

  const instX = 45;
  const instW = 505;
  const instMacroW = 165;
  const instTrendW = 265;
  const instShortW = 75;
  const instRowH = 17;

  const drawInstHeader = () => {
    const y = doc.y;
    doc.rect(instX, y, instW, instRowH).fill('#f1f5f9');
    doc
      .fontSize(7.5)
      .fillColor('#475569')
      .font('Helvetica-Bold')
      .text('Macrotendencia', instX + 6, y + 4.5, { width: instMacroW - 10 })
      .text('Tendencia', instX + instMacroW + 6, y + 4.5, {
        width: instTrendW - 10,
      })
      .text('Nombre corto', instX + instMacroW + instTrendW, y + 4.5, {
        width: instShortW,
        align: 'center',
      });
    doc.y = y + instRowH;
  };

  drawInstHeader();

  for (const macro of overview.macroTrends) {
    for (const trend of macro.trends) {
      if (doc.y + instRowH > 760) {
        doc.addPage();
        drawInstHeader();
      }
      const y = doc.y;
      doc
        .rect(instX, y, instW, instRowH)
        .strokeColor('#e2e8f0')
        .lineWidth(0.5)
        .stroke();

      doc
        .fontSize(7.5)
        .fillColor('#334155')
        .font('Helvetica-Bold')
        .text(macro.name, instX + 6, y + 4.5, {
          width: instMacroW - 10,
          height: instRowH - 4,
          ellipsis: true,
        })
        .font('Helvetica')
        .fillColor('#1e293b')
        .text(trend.name, instX + instMacroW + 6, y + 4.5, {
          width: instTrendW - 10,
          height: instRowH - 4,
          ellipsis: true,
        })
        .fillColor('#475569')
        .text(
          trend.shortName ?? '—',
          instX + instMacroW + instTrendW,
          y + 4.5,
          { width: instShortW, align: 'center' },
        );

      doc.y = y + instRowH;
    }
  }

  doc.moveDown(1);

  // 2. Expertos Participantes
  if (doc.y > 680) doc.addPage();
  doc
    .fontSize(11)
    .fillColor('#0f172a')
    .font('Helvetica-Bold')
    .text('2. Expertos Participantes', 45);
  doc.moveDown(0.4);

  const expX = 45;
  const expW = 505;
  const expCodeW = 55;
  const expNameW = 310;
  const expSecW = 140;
  const expRowH = 17;

  const drawExpHeader = () => {
    const y = doc.y;
    doc.rect(expX, y, expW, expRowH).fill('#f1f5f9');
    doc
      .fontSize(7.5)
      .fillColor('#475569')
      .font('Helvetica-Bold')
      .text('Código', expX + 6, y + 4.5, { width: expCodeW - 8 })
      .text('Nombre completo', expX + expCodeW + 6, y + 4.5, {
        width: expNameW - 10,
      })
      .text('Sector', expX + expCodeW + expNameW + 6, y + 4.5, {
        width: expSecW - 10,
      });
    doc.y = y + expRowH;
  };

  drawExpHeader();

  const expertsList = matrices.macroTrends.rawMatrix.experts;
  expertsList.forEach((exp, idx) => {
    if (doc.y + expRowH > 760) {
      doc.addPage();
      drawExpHeader();
    }
    const y = doc.y;
    doc
      .rect(expX, y, expW, expRowH)
      .strokeColor('#e2e8f0')
      .lineWidth(0.5)
      .stroke();

    doc
      .fontSize(7.5)
      .fillColor('#059669')
      .font('Helvetica-Bold')
      .text(`E${idx + 1}`, expX + 6, y + 4.5, { width: expCodeW - 8 })
      .fillColor('#1e293b')
      .font('Helvetica')
      .text(exp.fullName, expX + expCodeW + 6, y + 4.5, {
        width: expNameW - 10,
        ellipsis: true,
      })
      .fillColor('#475569')
      .text(
        SECTOR_LABEL[exp.sector] ?? exp.sector,
        expX + expCodeW + expNameW + 6,
        y + 4.5,
        { width: expSecW - 10 },
      );

    doc.y = y + expRowH;
  });

  doc.moveDown(1);

  // 3. Matriz Seleccionada por Macrotendencia
  drawMatrixTable(
    doc,
    '3. Matriz Seleccionada por Macrotendencia',
    matrices.macroTrends.sortedMatrix.experts,
    matrices.macroTrends.sortedMatrix.rows,
  );

  // 4. Matriz Seleccionada por Tendencia
  drawMatrixTable(
    doc,
    '4. Matriz Seleccionada por Tendencia',
    matrices.trends.sortedMatrix.experts,
    matrices.trends.sortedMatrix.rows,
  );

  // 5. Matriz Mixta por Tendencia
  if (doc.y > 680) doc.addPage();
  doc
    .fontSize(11)
    .fillColor('#0f172a')
    .font('Helvetica-Bold')
    .text('5. Matriz Mixta por Tendencia', 45);
  doc.moveDown(0.4);

  const mixStartX = 45;
  const mixWidth = 505;
  const mixNameW = 210;
  const mixBarW = 225;
  const mixPromW = 35;
  const mixColW = 35;
  const mixRowH = 18;

  const drawMixHeader = () => {
    const y = doc.y;
    doc.rect(mixStartX, y, mixWidth, mixRowH).fill('#f1f5f9');
    doc
      .fontSize(7.5)
      .fillColor('#475569')
      .font('Helvetica-Bold')
      .text('Tendencia', mixStartX + 6, y + 5, { width: mixNameW - 10 })
      .text('Distribución 100%', mixStartX + mixNameW, y + 5, {
        width: mixBarW,
        align: 'center',
      })
      .text('Prom.', mixStartX + mixNameW + mixBarW, y + 5, {
        width: mixPromW,
        align: 'center',
      })
      .text('Color', mixStartX + mixNameW + mixBarW + mixPromW, y + 5, {
        width: mixColW,
        align: 'center',
      });
    doc.y = y + mixRowH;
  };

  drawMixHeader();

  for (const row of matrices.trends.mixedMatrix) {
    if (doc.y + mixRowH > 760) {
      doc.addPage();
      drawMixHeader();
    }
    const y = doc.y;
    doc
      .rect(mixStartX, y, mixWidth, mixRowH)
      .strokeColor('#e2e8f0')
      .lineWidth(0.5)
      .stroke();

    doc
      .fontSize(7.5)
      .fillColor('#1e293b')
      .font('Helvetica')
      .text(row.name, mixStartX + 6, y + 5, {
        width: mixNameW - 10,
        height: mixRowH - 4,
        ellipsis: true,
      });

    let curX = mixStartX + mixNameW + 4;
    const barAvailW = mixBarW - 8;
    for (const seg of row.distribution) {
      if (seg.percentage <= 0) continue;
      const segW = (seg.percentage / 100) * barAvailW;
      doc.rect(curX, y + 3, segW, mixRowH - 6).fill(RATING_COLOR[seg.rating]);
      if (seg.percentage >= 12) {
        doc
          .fontSize(6.5)
          .fillColor(RATING_TEXT_COLOR[seg.rating])
          .font('Helvetica-Bold')
          .text(`${seg.percentage}%`, curX, y + 5.5, {
            width: segW,
            align: 'center',
          });
      }
      curX += segW;
    }

    doc
      .fontSize(7.5)
      .fillColor('#0f172a')
      .font('Helvetica-Bold')
      .text(
        row.favorabilityScore !== null ? String(row.favorabilityScore) : '—',
        mixStartX + mixNameW + mixBarW,
        y + 5,
        { width: mixPromW, align: 'center' },
      );

    const badgeX = mixStartX + mixNameW + mixBarW + mixPromW + 4;
    doc
      .rect(badgeX, y + 3, mixColW - 8, mixRowH - 6)
      .fill(RATING_COLOR[row.dominantRating]);
    doc
      .fontSize(7)
      .fillColor(RATING_TEXT_COLOR[row.dominantRating])
      .font('Helvetica-Bold')
      .text(row.dominantRating, badgeX, y + 5.5, {
        width: mixColW - 8,
        align: 'center',
      });

    doc.y = y + mixRowH;
  }

  // 6. Gráfico del Plano Importancia vs. Gobernabilidad
  doc.addPage();
  doc
    .fontSize(11)
    .fillColor('#0f172a')
    .font('Helvetica-Bold')
    .text('6. Plano de Importancia vs. Gobernabilidad', 45);

  const selectedIds = new Set(overview.round.selectedScatterIds ?? []);
  const points = [
    ...overview.macroTrends
      .filter(
        (m) =>
          selectedIds.has(m.id) &&
          m.avgImportance !== null &&
          m.avgGovernability !== null,
      )
      .map((m) => ({
        label: m.name,
        x: m.avgGovernability!,
        y: m.avgImportance!,
        color: RATING_COLOR[m.dominantRating],
      })),
    ...overview.macroTrends.flatMap((m) =>
      m.trends
        .filter(
          (t) =>
            selectedIds.has(t.id) &&
            t.avgImportance !== null &&
            t.avgGovernability !== null,
        )
        .map((t) => ({
          label: t.shortName ?? '',
          x: t.avgGovernability!,
          y: t.avgImportance!,
          color: RATING_COLOR[t.dominantRating],
        })),
    ),
  ];

  const cx =
    points.length > 0
      ? Math.round((points.reduce((a, b) => a + b.x, 0) / points.length) * 100) /
        100
      : 5;
  const cy =
    points.length > 0
      ? Math.round((points.reduce((a, b) => a + b.y, 0) / points.length) * 100) /
        100
      : 5;

  doc
    .moveDown(0.2)
    .fontSize(8.5)
    .fillColor('#64748b')
    .font('Helvetica')
    .text(
      `Elementos seleccionados: ${points.length}   |   Centro dinámico: (${cx}, ${cy})`,
      45,
    );

  const plotX = 85;
  const plotY = doc.y + 18;
  const plotW = 440;
  const plotH = 340;

  const toPxX = (val: number) => plotX + ((val - 1) / 8) * plotW;
  const toPxY = (val: number) => plotY + plotH - ((val - 1) / 8) * plotH;

  const midPxX = toPxX(cx);
  const midPxY = toPxY(cy);

  // Cuadrantes
  doc.rect(plotX, plotY, midPxX - plotX, midPxY - plotY).fill('#f1f5f9'); // RETOS
  doc
    .rect(midPxX, plotY, plotX + plotW - midPxX, midPxY - plotY)
    .fill('#d1fae5'); // ACCIONES INMEDIATAS
  doc
    .rect(plotX, midPxY, midPxX - plotX, plotY + plotH - midPxY)
    .fill('#fee2e2'); // ACCIONES INNECESARIAS
  doc
    .rect(midPxX, midPxY, plotX + plotW - midPxX, plotY + plotH - midPxY)
    .fill('#fef3c7'); // MENOS URGENTES

  // Borde del plano y líneas centrales
  doc.rect(plotX, plotY, plotW, plotH).strokeColor('#94a3b8').lineWidth(1).stroke();
  doc
    .moveTo(midPxX, plotY)
    .lineTo(midPxX, plotY + plotH)
    .dash(4, { space: 3 })
    .strokeColor('#64748b')
    .stroke();
  doc
    .moveTo(plotX, midPxY)
    .lineTo(plotX + plotW, midPxY)
    .dash(4, { space: 3 })
    .strokeColor('#64748b')
    .stroke();
  doc.undash();

  // Etiquetas de cuadrantes centradas en cada cuadrante
  doc
    .fontSize(8)
    .font('Helvetica-Bold')
    .fillColor('#475569')
    .text('RETOS', plotX, plotY + (midPxY - plotY) / 2 - 5, {
      width: midPxX - plotX,
      align: 'center',
    })
    .fillColor('#047857')
    .text(
      'ACCIONES INMEDIATAS',
      midPxX,
      plotY + (midPxY - plotY) / 2 - 5,
      { width: plotX + plotW - midPxX, align: 'center' },
    )
    .fillColor('#b91c1c')
    .text(
      'ACCIONES INNECESARIAS',
      plotX,
      midPxY + (plotY + plotH - midPxY) / 2 - 5,
      { width: midPxX - plotX, align: 'center' },
    )
    .fillColor('#b45309')
    .text(
      'MENOS URGENTES',
      midPxX,
      midPxY + (plotY + plotH - midPxY) / 2 - 5,
      { width: plotX + plotW - midPxX, align: 'center' },
    );

  // Ticks de ejes (1, 3, 5, 7, 9)
  for (const tick of [1, 3, 5, 7, 9]) {
    doc
      .fontSize(7.5)
      .fillColor('#64748b')
      .font('Helvetica')
      .text(String(tick), toPxX(tick) - 5, plotY + plotH + 6, {
        width: 12,
        align: 'center',
      })
      .text(String(tick), plotX - 18, toPxY(tick) - 4, {
        width: 14,
        align: 'right',
      });
  }

  doc
    .fontSize(9)
    .fillColor('#334155')
    .font('Helvetica-Bold')
    .text('Gobernabilidad (1–9)', plotX, plotY + plotH + 22, {
      width: plotW,
      align: 'center',
    });

  // Etiqueta vertical del eje Y
  doc.save();
  doc.rotate(-90, { origin: [plotX - 30, plotY + plotH / 2] });
  doc
    .fontSize(9)
    .fillColor('#334155')
    .font('Helvetica-Bold')
    .text('Importancia (1–9)', plotX - 75, plotY + plotH / 2 - 5, {
      width: 90,
      align: 'center',
    });
  doc.restore();

  // Centro dinámico
  doc.circle(midPxX, midPxY, 3.5).fill('#0f172a');
  doc
    .fontSize(7)
    .fillColor('#0f172a')
    .font('Helvetica-Bold')
    .text(`(${cx}, ${cy})`, midPxX - 28, midPxY + 6, {
      width: 56,
      align: 'center',
    });

  // Puntos seleccionados
  for (const pt of points) {
    const px = toPxX(pt.x);
    const py = toPxY(pt.y);
    doc.circle(px, py, 4.5).fill(pt.color).strokeColor('#ffffff').lineWidth(0.8).stroke();
    if (pt.label) {
      doc
        .fontSize(6.5)
        .fillColor('#1e293b')
        .font('Helvetica-Bold')
        .text(pt.label, px - 36, py - 14, { width: 72, align: 'center' });
    }
  }

  // Pie de página institucional en todas las páginas
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(i);
    doc
      .fontSize(7.5)
      .fillColor('#94a3b8')
      .font('Helvetica')
      .text(
        `Prisma by GEMA · Programa de Administración de Empresas · Universidad de la Amazonia · Grupo GEMA   |   Página ${
          i + 1
        } de ${range.count}`,
        45,
        785,
        { align: 'center', width: 505 },
      );
  }

  doc.end();
  const buffer = await pdfDone;
  const safeTitle = overview.round.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/(^-|-$)/g, '');

  return {
    buffer,
    filename: `reporte-${safeTitle || 'ronda'}-prisma-gema.pdf`,
  };
}
