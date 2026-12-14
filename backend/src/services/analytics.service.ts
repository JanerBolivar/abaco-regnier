/**
 * Servicio analítico del Ábaco de Régnier.
 * Calcula distribuciones, matrices (Bruta, Seleccionada, Mixta, Mapa de Calor)
 * y series históricas entre rondas. Capa: Servicio (Backend MVC).
 */
import {
  ExpertSector,
  InvitationStatus,
  RegnierRating,
} from '@prisma/client';
/**
 * Servicio analítico del Ábaco de Régnier.
 * Calcula distribuciones, matrices (Bruta, Seleccionada, Mixta, Mapa de Calor)
 * y series históricas entre rondas. Capa: Servicio (Backend MVC).
 */
import { prisma } from '../config/prisma';
/**
 * Servicio analítico del Ábaco de Régnier.
 * Calcula distribuciones, matrices (Bruta, Seleccionada, Mixta, Mapa de Calor)
 * y series históricas entre rondas. Capa: Servicio (Backend MVC).
 */
import { AppError } from '../utils/appError';

export const RATING_NUMERIC: Record<RegnierRating, number | null> = {
  MP: 5,
  P: 4,
  D: 3,
  IP: 2,
  MIP: 1,
  SR: null,
};

export const RATING_COLOR: Record<RegnierRating, string> = {
  MP: '#15803d',
  P: '#4ade80',
  D: '#facc15',
  IP: '#fb7185',
  MIP: '#dc2626',
  SR: '#e5e7eb',
};

export const ALL_RATINGS: RegnierRating[] = ['MP', 'P', 'D', 'IP', 'MIP', 'SR'];
export const ALL_SECTORS: ExpertSector[] = [
  'PODER',
  'COMUNIDAD',
  'SABER',
  'PRODUCTIVO',
  'AMBIENTAL',
];

/**
 * Mapea un puntaje promedio numérico (1.0 - 5.0) a la categoría cromática más cercana del Ábaco.
 * Si no existen respuestas numéricas válidas (todas SR), retorna 'SR'.
 *
 * @param score - Promedio numérico de favorabilidad o null.
 * @returns Código de calificación del Ábaco de Régnier.
 */
export function mapScoreToRating(score: number | null): RegnierRating {
  if (score === null) return 'SR';
  if (score >= 4.5) return 'MP';
  if (score >= 3.5) return 'P';
  if (score >= 2.5) return 'D';
  if (score >= 1.5) return 'IP';
  return 'MIP';
}

export interface RatingDistributionItem {
  rating: RegnierRating;
  count: number;
  percentage: number;
  color: string;
}

function computeDistribution(ratings: RegnierRating[]): {
  distribution: RatingDistributionItem[];
  favorabilityScore: number | null;
  dominantRating: RegnierRating;
  consensusIndex: number;
} {
  const total = ratings.length;
  const counts: Record<RegnierRating, number> = {
    MP: 0,
    P: 0,
    D: 0,
    IP: 0,
    MIP: 0,
    SR: 0,
  };
  const numericValues: number[] = [];

  for (const r of ratings) {
    counts[r] += 1;
    const val = RATING_NUMERIC[r];
    if (val !== null) numericValues.push(val);
  }

  const distribution = ALL_RATINGS.map((rating) => ({
    rating,
    count: counts[rating],
    percentage: total > 0 ? Math.round((counts[rating] / total) * 1000) / 10 : 0,
    color: RATING_COLOR[rating],
  }));

  const favorabilityScore =
    numericValues.length > 0
      ? Math.round(
          (numericValues.reduce((a, b) => a + b, 0) / numericValues.length) * 100,
        ) / 100
      : null;

  const maxCount = Math.max(...Object.values(counts));
  const consensusIndex =
    total > 0 ? Math.round((maxCount / total) * 1000) / 10 : 0;

  const dominantRating = mapScoreToRating(favorabilityScore);

  return { distribution, favorabilityScore, dominantRating, consensusIndex };
}

function averageNullable(nums: (number | null)[]): number | null {
  const valid = nums.filter((n): n is number => n !== null);
  if (valid.length === 0) return null;
  return Math.round((valid.reduce((a, b) => a + b, 0) / valid.length) * 100) / 100;
}

async function loadRoundAnalyticsData(roundId: string, sector?: ExpertSector) {
  const round = await prisma.evaluationRound.findUnique({
    where: { id: roundId },
    include: {
      roundMacroTrends: {
        orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
        include: {
          roundTrends: {
            orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
          },
        },
      },
      invitations: {
        orderBy: [{ sector: 'asc' }, { fullName: 'asc' }],
        include: {
          responses: true,
        },
      },
    },
  });

  if (!round) {
    throw new AppError('Ronda de evaluación no encontrada', 404, 'ROUND_NOT_FOUND');
  }

  const allInvitations = round.invitations;
  const filteredInvitations = sector
    ? allInvitations.filter((i) => i.sector === sector)
    : allInvitations;

  const completedExperts = filteredInvitations.filter(
    (i) => i.status === InvitationStatus.COMPLETED,
  );

  // Map: invitationId -> trendId -> response
  const responseLookup = new Map<
    string,
    Map<
      string,
      {
        rating: RegnierRating;
        importance: number;
        governability: number;
      }
    >
  >();

  for (const exp of completedExperts) {
    const tMap = new Map<
      string,
      { rating: RegnierRating; importance: number; governability: number }
    >();
    for (const resp of exp.responses) {
      tMap.set(resp.roundTrendId, {
        rating: resp.rating,
        importance: resp.importance,
        governability: resp.governability,
      });
    }
    responseLookup.set(exp.id, tMap);
  }

  return {
    round,
    allInvitations,
    filteredInvitations,
    completedExperts,
    responseLookup,
  };
}

/**
 * Calcula los indicadores generales (KPIs), participación por sector y distribución
 * de votos por macrotendencia y tendencia para una ronda específica.
 *
 * @param roundId - Identificador UUID de la ronda de evaluación.
 * @param sector - Filtro opcional por sector de experto.
 * @returns Resumen estadístico y distribuciones listas para graficar.
 */
export async function getRoundOverview(roundId: string, sector?: ExpertSector) {
  const { round, allInvitations, filteredInvitations, completedExperts, responseLookup } =
    await loadRoundAnalyticsData(roundId, sector);

  const totalInvited = filteredInvitations.length;
  const completedCount = completedExperts.length;
  const inProgressCount = filteredInvitations.filter(
    (i) => i.status === InvitationStatus.IN_PROGRESS,
  ).length;
  const pendingCount = filteredInvitations.filter(
    (i) => i.status === InvitationStatus.PENDING,
  ).length;
  const participationRate =
    totalInvited > 0 ? Math.round((completedCount / totalInvited) * 1000) / 10 : 0;

  const sectorBreakdown = ALL_SECTORS.map((sec) => {
    const inSec = allInvitations.filter((i) => i.sector === sec);
    const completedInSec = inSec.filter(
      (i) => i.status === InvitationStatus.COMPLETED,
    ).length;
    return {
      sector: sec,
      total: inSec.length,
      completed: completedInSec,
    };
  });

  const allTrendScores: number[] = [];

  const macroTrends = round.roundMacroTrends.map((macro) => {
    const trendSummaries = macro.roundTrends.map((trend) => {
      const ratings: RegnierRating[] = [];
      const importances: number[] = [];
      const governabilities: number[] = [];

      for (const exp of completedExperts) {
        const resp = responseLookup.get(exp.id)?.get(trend.id);
        if (resp) {
          ratings.push(resp.rating);
          importances.push(resp.importance);
          governabilities.push(resp.governability);
        }
      }

      const dist = computeDistribution(ratings);
      if (dist.favorabilityScore !== null) {
        allTrendScores.push(dist.favorabilityScore);
      }

      return {
        id: trend.id,
        name: trend.name,
        shortName: trend.shortName,
        description: trend.description,
        order: trend.order,
        ...dist,
        avgImportance: averageNullable(importances),
        avgGovernability: averageNullable(governabilities),
        participationWeight: 0,
      };
    });

    // Participation weight of each trend within its macrotrend
    const sumFavorability = trendSummaries.reduce(
      (acc, t) => acc + (t.favorabilityScore ?? 0),
      0,
    );
    for (const t of trendSummaries) {
      t.participationWeight =
        sumFavorability > 0 && t.favorabilityScore !== null
          ? Math.round((t.favorabilityScore / sumFavorability) * 1000) / 10
          : 0;
    }

    // Macrotrend aggregate: average of expert ratings on this macrotrend
    const macroExpertRatings: RegnierRating[] = [];
    const macroImportances: number[] = [];
    const macroGovernabilities: number[] = [];

    for (const exp of completedExperts) {
      const expMap = responseLookup.get(exp.id);
      const expTrendScores: number[] = [];
      for (const trend of macro.roundTrends) {
        const resp = expMap?.get(trend.id);
        if (resp) {
          const val = RATING_NUMERIC[resp.rating];
          if (val !== null) expTrendScores.push(val);
          macroImportances.push(resp.importance);
          macroGovernabilities.push(resp.governability);
        }
      }
      const expAvg = averageNullable(expTrendScores);
      macroExpertRatings.push(mapScoreToRating(expAvg));
    }

    const macroDist = computeDistribution(macroExpertRatings);

    return {
      id: macro.id,
      name: macro.name,
      description: macro.description,
      order: macro.order,
      ...macroDist,
      avgImportance: averageNullable(macroImportances),
      avgGovernability: averageNullable(macroGovernabilities),
      trends: trendSummaries,
    };
  });

  const globalFavorability = averageNullable(allTrendScores);

  return {
    round: {
      id: round.id,
      title: round.title,
      objective: round.objective,
      startDate: round.startDate,
      endDate: round.endDate,
      status: round.status,
      selectedScatterIds: round.selectedScatterIds,
    },
    kpis: {
      totalInvited,
      completedCount,
      inProgressCount,
      pendingCount,
      participationRate,
      globalFavorability,
    },
    sectorBreakdown,
    macroTrends,
  };
}

/**
 * Genera las matrices del Ábaco de Régnier (Bruta, Seleccionada, Mixta, Mapa de Calor
 * y Calificación por Experto) para macrotendencias y tendencias.
 *
 * @param roundId - Identificador UUID de la ronda de evaluación.
 * @param sector - Filtro opcional por sector de experto.
 * @returns Objeto estructurado con las matrices por nivel.
 */
export async function getRoundMatrices(roundId: string, sector?: ExpertSector) {
  const { round, completedExperts, responseLookup } = await loadRoundAnalyticsData(
    roundId,
    sector,
  );

  const expertsMeta = completedExperts.map((exp) => {
    const expMap = responseLookup.get(exp.id);
    const allVals: number[] = [];
    if (expMap) {
      for (const resp of expMap.values()) {
        const v = RATING_NUMERIC[resp.rating];
        if (v !== null) allVals.push(v);
      }
    }
    return {
      id: exp.id,
      fullName: exp.fullName,
      sector: exp.sector,
      overallAvg: averageNullable(allVals) ?? 0,
    };
  });

  // Build MacroTrend rows
  const macroRows = round.roundMacroTrends.map((macro) => {
    const cells = expertsMeta.map((exp) => {
      const expMap = responseLookup.get(exp.id);
      const vals: number[] = [];
      const imps: number[] = [];
      const govs: number[] = [];
      for (const t of macro.roundTrends) {
        const r = expMap?.get(t.id);
        if (r) {
          const v = RATING_NUMERIC[r.rating];
          if (v !== null) vals.push(v);
          imps.push(r.importance);
          govs.push(r.governability);
        }
      }
      const avg = averageNullable(vals);
      const rating = mapScoreToRating(avg);
      return {
        expertId: exp.id,
        rating,
        numericValue: avg,
        color: RATING_COLOR[rating],
        importance: averageNullable(imps),
        governability: averageNullable(govs),
      };
    });

    const dist = computeDistribution(cells.map((c) => c.rating));
    const mpPlusP =
      (dist.distribution.find((d) => d.rating === 'MP')?.percentage ?? 0) +
      (dist.distribution.find((d) => d.rating === 'P')?.percentage ?? 0);

    return {
      id: macro.id,
      name: macro.name,
      shortName: null as string | null,
      order: macro.order,
      ...dist,
      mpPlusP,
      avgImportance: averageNullable(cells.map((c) => c.importance)),
      avgGovernability: averageNullable(cells.map((c) => c.governability)),
      cells,
    };
  });

  // Build Trend rows
  const trendRows = round.roundMacroTrends.flatMap((macro) =>
    macro.roundTrends.map((trend) => {
      const cells = expertsMeta.map((exp) => {
        const r = responseLookup.get(exp.id)?.get(trend.id);
        const rating: RegnierRating = r?.rating ?? 'SR';
        return {
          expertId: exp.id,
          rating,
          numericValue: RATING_NUMERIC[rating],
          color: RATING_COLOR[rating],
          importance: r ? r.importance : null,
          governability: r ? r.governability : null,
        };
      });

      const dist = computeDistribution(cells.map((c) => c.rating));
      const mpPlusP =
        (dist.distribution.find((d) => d.rating === 'MP')?.percentage ?? 0) +
        (dist.distribution.find((d) => d.rating === 'P')?.percentage ?? 0);

      return {
        id: trend.id,
        macroTrendId: macro.id,
        macroTrendName: macro.name,
        name: trend.name,
        shortName: trend.shortName,
        order: trend.order,
        ...dist,
        mpPlusP,
        avgImportance: averageNullable(cells.map((c) => c.importance)),
        avgGovernability: averageNullable(cells.map((c) => c.governability)),
        cells,
      };
    }),
  );

  // Sorted experts (descending by overallAvg)
  const sortedExperts = [...expertsMeta].sort((a, b) => b.overallAvg - a.overallAvg);

  function buildSortedMatrix<
    T extends {
      favorabilityScore: number | null;
      mpPlusP: number;
      cells: { expertId: string }[];
    },
  >(rows: T[]) {
    const sortedRows = [...rows].sort((a, b) => {
      const scoreDiff = (b.favorabilityScore ?? 0) - (a.favorabilityScore ?? 0);
      if (scoreDiff !== 0) return scoreDiff;
      return b.mpPlusP - a.mpPlusP;
    });

    return {
      experts: sortedExperts,
      rows: sortedRows.map((row) => {
        const cellMap = new Map(row.cells.map((c) => [c.expertId, c]));
        return {
          ...row,
          cells: sortedExperts.map((exp) => cellMap.get(exp.id)!),
        };
      }),
    };
  }

  return {
    macroTrends: {
      rawMatrix: { experts: expertsMeta, rows: macroRows },
      sortedMatrix: buildSortedMatrix(macroRows),
      mixedMatrix: macroRows.map((r) => ({
        id: r.id,
        name: r.name,
        distribution: r.distribution,
        favorabilityScore: r.favorabilityScore,
        dominantRating: r.dominantRating,
      })),
      expertRatings: { experts: expertsMeta, rows: macroRows },
    },
    trends: {
      rawMatrix: { experts: expertsMeta, rows: trendRows },
      sortedMatrix: buildSortedMatrix(trendRows),
      mixedMatrix: trendRows.map((r) => ({
        id: r.id,
        name: r.name,
        shortName: r.shortName,
        macroTrendName: r.macroTrendName,
        distribution: r.distribution,
        favorabilityScore: r.favorabilityScore,
        dominantRating: r.dominantRating,
      })),
      heatmap: {
        experts: expertsMeta,
        rows: trendRows,
      },
      expertRatings: { experts: expertsMeta, rows: trendRows },
    },
  };
}

/**
 * Construye la comparativa histórica entre múltiples rondas ordenadas cronológicamente,
 * agrupando macrotendencias y tendencias mediante sourceMacroTrendId y sourceTrendId.
 *
 * @param roundIds - Lista de identificadores de rondas (mínimo 2).
 * @param sector - Filtro opcional por sector de experto.
 * @returns Series temporales y variación (delta) entre la primera y última ronda.
 */
export async function getHistoricalAnalytics(
  roundIds: string[],
  sector?: ExpertSector,
) {
  if (roundIds.length < 2) {
    throw new AppError(
      'Se requieren al menos 2 rondas para realizar una comparativa histórica',
      400,
      'MIN_TWO_ROUNDS_REQUIRED',
    );
  }

  const roundsData = await Promise.all(
    roundIds.map((id) => getRoundOverview(id, sector)),
  );

  // Sort chronologically by startDate
  roundsData.sort(
    (a, b) =>
      new Date(a.round.startDate).getTime() - new Date(b.round.startDate).getTime(),
  );

  const macroMap = new Map<
    string,
    {
      key: string;
      name: string;
      series: {
        roundId: string;
        roundTitle: string;
        startDate: Date;
        favorabilityScore: number | null;
        dominantRating: RegnierRating;
        distribution: RatingDistributionItem[];
        avgImportance: number | null;
        avgGovernability: number | null;
      }[];
    }
  >();

  const trendMap = new Map<
    string,
    {
      key: string;
      name: string;
      shortName: string | null;
      macroTrendName: string;
      series: {
        roundId: string;
        roundTitle: string;
        startDate: Date;
        favorabilityScore: number | null;
        dominantRating: RegnierRating;
        distribution: RatingDistributionItem[];
        avgImportance: number | null;
        avgGovernability: number | null;
      }[];
    }
  >();

  for (const rData of roundsData) {
    // Also fetch sourceMacroTrendId / sourceTrendId mapping
    const dbMacros = await prisma.roundMacroTrend.findMany({
      where: { roundId: rData.round.id },
      include: { roundTrends: true },
    });
    const sourceMacroById = new Map(
      dbMacros.map((m) => [m.id, m.sourceMacroTrendId ?? `name:${m.name}`]),
    );
    const sourceTrendById = new Map<string, string>();
    for (const m of dbMacros) {
      for (const t of m.roundTrends) {
        sourceTrendById.set(t.id, t.sourceTrendId ?? `name:${t.name}`);
      }
    }

    for (const macro of rData.macroTrends) {
      const mKey = sourceMacroById.get(macro.id) ?? `name:${macro.name}`;
      if (!macroMap.has(mKey)) {
        macroMap.set(mKey, { key: mKey, name: macro.name, series: [] });
      }
      macroMap.get(mKey)!.series.push({
        roundId: rData.round.id,
        roundTitle: rData.round.title,
        startDate: rData.round.startDate,
        favorabilityScore: macro.favorabilityScore,
        dominantRating: macro.dominantRating,
        distribution: macro.distribution,
        avgImportance: macro.avgImportance,
        avgGovernability: macro.avgGovernability,
      });

      for (const trend of macro.trends) {
        const tKey = sourceTrendById.get(trend.id) ?? `name:${trend.name}`;
        if (!trendMap.has(tKey)) {
          trendMap.set(tKey, {
            key: tKey,
            name: trend.name,
            shortName: trend.shortName,
            macroTrendName: macro.name,
            series: [],
          });
        }
        trendMap.get(tKey)!.series.push({
          roundId: rData.round.id,
          roundTitle: rData.round.title,
          startDate: rData.round.startDate,
          favorabilityScore: trend.favorabilityScore,
          dominantRating: trend.dominantRating,
          distribution: trend.distribution,
          avgImportance: trend.avgImportance,
          avgGovernability: trend.avgGovernability,
        });
      }
    }
  }

  function computeDelta(series: { favorabilityScore: number | null }[]): number | null {
    const valid = series.filter((s) => s.favorabilityScore !== null);
    if (valid.length < 2) return null;
    const first = valid[0].favorabilityScore!;
    const last = valid[valid.length - 1].favorabilityScore!;
    return Math.round((last - first) * 100) / 100;
  }

  return {
    rounds: roundsData.map((r) => r.round),
    macroTrends: Array.from(macroMap.values()).map((m) => ({
      ...m,
      delta: computeDelta(m.series),
    })),
    trends: Array.from(trendMap.values()).map((t) => ({
      ...t,
      delta: computeDelta(t.series),
    })),
  };
}

/**
 * Guarda en la ronda los identificadores de macrotendencias o tendencias seleccionados
 * desde la Matriz Seleccionada para graficar en Importancia vs. Gobernabilidad.
 *
 * @param roundId - Identificador UUID de la ronda.
 * @param selectedIds - Lista de UUIDs seleccionados.
 * @returns Lista actualizada de IDs seleccionados.
 */
export async function updateScatterSelection(
  roundId: string,
  selectedIds: string[],
) {
  const round = await prisma.evaluationRound.update({
    where: { id: roundId },
    data: { selectedScatterIds: selectedIds },
    select: { selectedScatterIds: true },
  });
  return round.selectedScatterIds;
}
