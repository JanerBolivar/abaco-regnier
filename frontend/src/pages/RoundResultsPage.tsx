import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, BarChart3, Download, Filter, Grid3X3, Search, Users } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useFeedback } from '../context/FeedbackContext';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ReferenceArea,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { API_URL, api, getErrorMessage } from '../lib/api';
import type { ExpertSector, RegnierRating } from '../types';

const SECTORS: { value: ExpertSector; label: string }[] = [
  { value: 'PODER', label: 'Poder' },
  { value: 'COMUNIDAD', label: 'Comunidad' },
  { value: 'SABER', label: 'Saber' },
  { value: 'PRODUCTIVO', label: 'Productivo' },
  { value: 'AMBIENTAL', label: 'Ambiental' },
];

const SECTOR_LABEL: Record<ExpertSector, string> = {
  PODER: 'Poder',
  COMUNIDAD: 'Comunidad',
  SABER: 'Saber',
  PRODUCTIVO: 'Productivo',
  AMBIENTAL: 'Ambiental',
};

const RATING_META: Record<
  RegnierRating,
  { label: string; bg: string; text: string; hex: string }
> = {
  MP: { label: 'Muy Probable', bg: '#15803d', text: '#ffffff', hex: '#15803d' },
  P: { label: 'Probable', bg: '#4ade80', text: '#0f172a', hex: '#4ade80' },
  D: { label: 'Duda', bg: '#facc15', text: '#0f172a', hex: '#facc15' },
  IP: { label: 'Improbable', bg: '#fb7185', text: '#0f172a', hex: '#fb7185' },
  MIP: { label: 'Muy Improbable', bg: '#dc2626', text: '#ffffff', hex: '#dc2626' },
  SR: { label: 'Sin Respuesta', bg: '#e5e7eb', text: '#334155', hex: '#e5e7eb' },
};

interface RatingDistItem {
  rating: RegnierRating;
  count: number;
  percentage: number;
  color: string;
}

interface OverviewResponse {
  round: {
    id: string;
    title: string;
    objective: string | null;
    status: string;
    selectedScatterIds?: string[];
  };
  kpis: {
    totalInvited: number;
    completedCount: number;
    inProgressCount: number;
    pendingCount: number;
    participationRate: number;
    globalFavorability: number | null;
  };
  sectorBreakdown: { sector: ExpertSector; total: number; completed: number }[];
  macroTrends: {
    id: string;
    name: string;
    description: string | null;
    favorabilityScore: number | null;
    dominantRating: RegnierRating;
    consensusIndex: number;
    avgImportance: number | null;
    avgGovernability: number | null;
    distribution: RatingDistItem[];
    trends: {
      id: string;
      name: string;
      shortName: string | null;
      description: string | null;
      favorabilityScore: number | null;
      dominantRating: RegnierRating;
      consensusIndex: number;
      avgImportance: number | null;
      avgGovernability: number | null;
      participationWeight: number;
      distribution: RatingDistItem[];
    }[];
  }[];
}

interface MatrixExpert {
  id: string;
  fullName: string;
  sector: ExpertSector;
  overallAvg: number;
}

interface MatrixCell {
  expertId: string;
  rating: RegnierRating;
  numericValue: number | null;
  color: string;
  importance: number | null;
  governability: number | null;
}

interface MatrixRow {
  id: string;
  name: string;
  shortName: string | null;
  macroTrendName?: string;
  favorabilityScore: number | null;
  dominantRating: RegnierRating;
  avgImportance: number | null;
  avgGovernability: number | null;
  distribution: RatingDistItem[];
  cells: MatrixCell[];
}

interface MatricesResponse {
  macroTrends: {
    rawMatrix: { experts: MatrixExpert[]; rows: MatrixRow[] };
    sortedMatrix: { experts: MatrixExpert[]; rows: MatrixRow[] };
    mixedMatrix: {
      id: string;
      name: string;
      distribution: RatingDistItem[];
      favorabilityScore: number | null;
      dominantRating: RegnierRating;
    }[];
    expertRatings: { experts: MatrixExpert[]; rows: MatrixRow[] };
  };
  trends: {
    rawMatrix: { experts: MatrixExpert[]; rows: MatrixRow[] };
    sortedMatrix: { experts: MatrixExpert[]; rows: MatrixRow[] };
    mixedMatrix: {
      id: string;
      name: string;
      shortName: string | null;
      macroTrendName: string;
      distribution: RatingDistItem[];
      favorabilityScore: number | null;
      dominantRating: RegnierRating;
    }[];
    heatmap: { experts: MatrixExpert[]; rows: MatrixRow[] };
    expertRatings: { experts: MatrixExpert[]; rows: MatrixRow[] };
  };
}

export function RoundResultsPage() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useFeedback();
  const [sector, setSector] = useState<string>('');
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [matrices, setMatrices] = useState<MatricesResponse | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<
    'charts' | 'matrices' | 'experts' | 'scatter'
  >('charts');

  // Matrices sub-controls
  const [matrixLevel, setMatrixLevel] = useState<'macroTrends' | 'trends'>(
    'macroTrends',
  );
  const [matrixType, setMatrixType] = useState<
    'raw' | 'sorted' | 'mixed' | 'heatmap'
  >('raw');

  // Expert ratings sub-controls
  const [expertLevel, setExpertLevel] = useState<'macroTrends' | 'trends'>(
    'macroTrends',
  );
  const [expertSearch, setExpertSearch] = useState('');

  const fetchAnalytics = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const params = sector ? { sector } : {};
      const [ovRes, matRes] = await Promise.all([
        api.get<OverviewResponse>(`/rounds/${id}/analytics/overview`, { params }),
        api.get<MatricesResponse>(`/rounds/${id}/analytics/matrices`, { params }),
      ]);
      setOverview(ovRes.data);
      setMatrices(matRes.data);
      setSelectedIds(ovRes.data.round.selectedScatterIds ?? []);
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudieron cargar los resultados'));
    } finally {
      setLoading(false);
    }
  }, [id, sector]);

  useEffect(() => {
    void fetchAnalytics();
  }, [fetchAnalytics]);

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Calculando resultados del Ábaco de Régnier...
      </div>
    );
  }

  if (error || !overview || !matrices) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
        {error ?? 'No se pudieron cargar los resultados.'}
      </div>
    );
  }

  const saveScatterSelection = async (nextIds: string[]) => {
    setSelectedIds(nextIds);
    if (!id) return;
    try {
      await api.patch(`/rounds/${id}/analytics/scatter-selection`, {
        selectedIds: nextIds,
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'No se pudo guardar la selección'));
    }
  };

  const toggleScatterId = (itemId: string) => {
    const next = selectedIds.includes(itemId)
      ? selectedIds.filter((x) => x !== itemId)
      : [...selectedIds, itemId];
    void saveScatterSelection(next);
  };

  const selectedSet = new Set(selectedIds);

  const rawScatterData = [
    ...overview.macroTrends
      .filter(
        (m) =>
          selectedSet.has(m.id) &&
          m.avgGovernability !== null &&
          m.avgImportance !== null,
      )
      .map((m) => ({
        name: m.name,
        shortName: m.name,
        macroTrend: 'Macrotendencia',
        rawX: m.avgGovernability!,
        rawY: m.avgImportance!,
        z: m.favorabilityScore ?? 1,
        color: RATING_META[m.dominantRating].hex,
        dominantRating: m.dominantRating,
      })),
    ...overview.macroTrends.flatMap((m) =>
      m.trends
        .filter(
          (t) =>
            selectedSet.has(t.id) &&
            t.avgGovernability !== null &&
            t.avgImportance !== null,
        )
        .map((t) => ({
          name: t.name,
          shortName: t.shortName ?? '',
          macroTrend: m.name,
          rawX: t.avgGovernability!,
          rawY: t.avgImportance!,
          z: t.favorabilityScore ?? 1,
          color: RATING_META[t.dominantRating].hex,
          dominantRating: t.dominantRating,
        })),
    ),
  ];

  // Centro dinámico calculado con los valores exactos antes del jitter visual
  const centerX =
    rawScatterData.length > 0
      ? Math.round(
          (rawScatterData.reduce((acc, p) => acc + p.rawX, 0) /
            rawScatterData.length) *
            100,
        ) / 100
      : 5;

  const centerY =
    rawScatterData.length > 0
      ? Math.round(
          (rawScatterData.reduce((acc, p) => acc + p.rawY, 0) /
            rawScatterData.length) *
            100,
        ) / 100
      : 5;

  // Micro-desplazamiento visual (jitter) cuando varios puntos comparten la misma coordenada
  const coordGroups = new Map<string, number>();
  for (const p of rawScatterData) {
    const key = `${p.rawX}|${p.rawY}`;
    coordGroups.set(key, (coordGroups.get(key) ?? 0) + 1);
  }
  const coordSeen = new Map<string, number>();
  const scatterData = rawScatterData.map((p) => {
    const key = `${p.rawX}|${p.rawY}`;
    const total = coordGroups.get(key) ?? 1;
    const idx = coordSeen.get(key) ?? 0;
    coordSeen.set(key, idx + 1);

    if (total === 1) {
      return { ...p, x: p.rawX, y: p.rawY };
    }
    const angle = (2 * Math.PI * idx) / total;
    const radius = 0.14;
    return {
      ...p,
      x: Math.round((p.rawX + Math.cos(angle) * radius) * 100) / 100,
      y: Math.round((p.rawY + Math.sin(angle) * radius) * 100) / 100,
    };
  });

  const activeMatrixData =
    matrixLevel === 'macroTrends' ? matrices.macroTrends : matrices.trends;

  const currentGridMatrix =
    matrixType === 'raw'
      ? activeMatrixData.rawMatrix
      : matrixType === 'sorted'
        ? activeMatrixData.sortedMatrix
        : matrixType === 'heatmap' && matrixLevel === 'trends'
          ? matrices.trends.heatmap
          : activeMatrixData.rawMatrix;

  const expertData =
    expertLevel === 'macroTrends'
      ? matrices.macroTrends.expertRatings
      : matrices.trends.expertRatings;

  const filteredExperts = expertData.experts.filter((e) =>
    e.fullName.toLowerCase().includes(expertSearch.trim().toLowerCase()),
  );

  return (
    <div className="space-y-6">
      {/* Header & Sector Filter */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            to={`/rounds/${overview.round.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver a la ronda
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">
            Resultados: {overview.round.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {overview.round.status === 'CLOSED' && (
            <a
              href={`${API_URL}/rounds/${overview.round.id}/analytics/report/pdf${
                sector ? `?sector=${sector}` : ''
              }`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
            >
              <Download className="h-4 w-4" />
              Descargar PDF
            </a>
          )}
          <Filter className="h-4 w-4 text-slate-400" />
          <select
            value={sector}
            onChange={(e) => setSector(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 focus:border-emerald-500 focus:outline-none"
          >
            <option value="">Todos los sectores</option>
            {SECTORS.map((s) => (
              <option key={s.value} value={s.value}>
                Sector: {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Expertos completados</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {overview.kpis.completedCount}{' '}
            <span className="text-sm font-normal text-slate-400">
              / {overview.kpis.totalInvited}
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Tasa de participación</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600">
            {overview.kpis.participationRate}%
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Favorabilidad global</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {overview.kpis.globalFavorability ?? '—'}{' '}
            <span className="text-sm font-normal text-slate-400">/ 5.0</span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Por sector (completados)</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {overview.sectorBreakdown.map((sb) => (
              <span
                key={sb.sector}
                className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
              >
                {SECTOR_LABEL[sb.sector]}: {sb.completed}/{sb.total}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs">
        <span className="font-semibold text-slate-700 mr-1">Ábaco de Régnier:</span>
        {(['MP', 'P', 'D', 'IP', 'MIP', 'SR'] as RegnierRating[]).map((r) => (
          <span
            key={r}
            style={{ backgroundColor: RATING_META[r].bg, color: RATING_META[r].text }}
            className="rounded px-2 py-0.5 font-semibold"
          >
            {r}: {RATING_META[r].label}
          </span>
        ))}
      </div>

      {/* Sub-tabs */}
      <div className="flex gap-2 overflow-x-auto border-b border-slate-200">
        {[
          { key: 'charts', label: 'Gráficas y Distribución', icon: BarChart3 },
          { key: 'experts', label: 'Calificación por Experto', icon: Users },
          { key: 'matrices', label: 'Matrices del Ábaco', icon: Grid3X3 },
          { key: 'scatter', label: 'Importancia vs. Gobernabilidad', icon: BarChart3 },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() =>
              setActiveTab(tab.key as 'charts' | 'matrices' | 'experts' | 'scatter')
            }
            className={`inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer ${activeTab === tab.key
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Charts & 100% Stacked Bars */}
      {activeTab === 'charts' && (
        <div className="space-y-6">
          {overview.macroTrends.map((macro) => (
            <section
              key={macro.id}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{macro.name}</h2>
                  {macro.description && (
                    <p className="text-xs text-slate-500">{macro.description}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500">Promedio:</span>
                  <span className="font-bold text-slate-900">
                    {macro.favorabilityScore ?? '—'}
                  </span>
                  <span
                    style={{
                      backgroundColor: RATING_META[macro.dominantRating].bg,
                      color: RATING_META[macro.dominantRating].text,
                    }}
                    className="rounded px-2 py-0.5 font-semibold"
                  >
                    {macro.dominantRating}
                  </span>
                </div>
              </div>

              {/* Participation BarChart */}
              {macro.trends.length > 0 && (
                <div className="h-56 w-full">
                  <p className="mb-2 text-xs font-semibold text-slate-600">
                    Participación porcentual de tendencias dentro de la macrotendencia (%)
                  </p>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={macro.trends.map((t) => ({
                        name: t.shortName || t.name,
                        peso: t.participationWeight,
                      }))}
                      margin={{ top: 5, right: 20, left: 0, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} unit="%" />
                      <Tooltip formatter={(v) => [`${v}%`, 'Participación']} />
                      <Bar dataKey="peso" fill="#059669" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* 100% Stacked Horizontal Bars */}
              <div className="space-y-3 pt-2">
                <p className="text-xs font-semibold text-slate-600">
                  Distribución de votos del Ábaco de Régnier por tendencia
                </p>
                {macro.trends.map((trend) => (
                  <div key={trend.id} className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="font-medium text-slate-800">
                        {trend.name}{' '}
                        {trend.shortName && (
                          <span className="font-mono text-xs text-slate-400">
                            ({trend.shortName})
                          </span>
                        )}
                      </span>
                      <span className="text-xs text-slate-500">
                        Prom: <strong>{trend.favorabilityScore ?? '—'}</strong> · Consenso:{' '}
                        <strong>{trend.consensusIndex}%</strong>
                      </span>
                    </div>

                    <div className="flex h-7 w-full overflow-hidden rounded-md border border-slate-200 bg-slate-100">
                      {trend.distribution.map((seg) => {
                        if (seg.percentage <= 0) return null;
                        const meta = RATING_META[seg.rating];
                        return (
                          <div
                            key={seg.rating}
                            style={{
                              width: `${seg.percentage}%`,
                              backgroundColor: meta.bg,
                              color: meta.text,
                            }}
                            title={`${seg.rating} (${meta.label}): ${seg.count} votos (${seg.percentage}%)`}
                            className="flex items-center justify-center text-[11px] font-bold transition-all"
                          >
                            {seg.percentage >= 7 ? `${seg.percentage}%` : ''}
                          </div>
                        );
                      })}
                    </div>

                    {trend.description && (
                      <p className="text-xs text-slate-500">{trend.description}</p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Tab 2: Matrices */}
      {activeTab === 'matrices' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-600">Nivel:</span>
              <button
                type="button"
                onClick={() => {
                  setMatrixLevel('macroTrends');
                  if (matrixType === 'heatmap') setMatrixType('raw');
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${matrixLevel === 'macroTrends'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
              >
                Macrotendencias
              </button>
              <button
                type="button"
                onClick={() => setMatrixLevel('trends')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${matrixLevel === 'trends'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
              >
                Tendencias
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-600">Matriz:</span>
              {[
                { key: 'raw', label: 'Matriz Bruta' },
                { key: 'sorted', label: 'Matriz Seleccionada' },
                { key: 'mixed', label: 'Matriz Mixta' },
                ...(matrixLevel === 'trends'
                  ? [{ key: 'heatmap', label: 'Mapa de Calor' }]
                  : []),
              ].map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() =>
                    setMatrixType(m.key as 'raw' | 'sorted' | 'mixed' | 'heatmap')
                  }
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${matrixType === m.key
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {matrixType === 'mixed' ? (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">
                      {matrixLevel === 'macroTrends' ? 'Macrotendencia' : 'Tendencia'}
                    </th>
                    <th className="px-4 py-3 w-1/2">Distribución 100%</th>
                    <th className="px-4 py-3 text-center">Promedio</th>
                    <th className="px-4 py-3 text-center">Color</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {activeMatrixData.mixedMatrix.map((row) => {
                    const meta = RATING_META[row.dominantRating];
                    return (
                      <tr key={row.id}>
                        <td className="px-4 py-3 font-medium text-slate-800">
                          {row.name}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex h-6 w-full overflow-hidden rounded border border-slate-200">
                            {row.distribution.map((seg) =>
                              seg.percentage > 0 ? (
                                <div
                                  key={seg.rating}
                                  style={{
                                    width: `${seg.percentage}%`,
                                    backgroundColor: RATING_META[seg.rating].bg,
                                    color: RATING_META[seg.rating].text,
                                  }}
                                  className="flex items-center justify-center text-[10px] font-bold"
                                >
                                  {seg.percentage >= 8 ? `${seg.percentage}%` : ''}
                                </div>
                              ) : null,
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center font-semibold text-slate-900">
                          {row.favorabilityScore ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span
                            style={{ backgroundColor: meta.bg, color: meta.text }}
                            className="rounded px-2 py-0.5 text-xs font-bold"
                          >
                            {row.dominantRating}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="space-y-3">
              {matrixType === 'sorted' && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-900">
                  <span>
                    Selecciona las filas que deseas graficar en{' '}
                    <strong>Importancia vs. Gobernabilidad</strong> (
                    <strong>{selectedIds.length}</strong> seleccionadas, guardadas
                    automáticamente).
                  </span>
                  {selectedIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void saveScatterSelection([])}
                      className="font-semibold text-emerald-700 hover:underline cursor-pointer"
                    >
                      Limpiar selección
                    </button>
                  )}
                </div>
              )}

              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <tr>
                      {matrixType === 'sorted' && (
                        <th className="px-3 py-3 text-center w-10">Graf.</th>
                      )}
                      <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 min-w-[220px]">
                        {matrixLevel === 'macroTrends' ? 'Macrotendencia' : 'Tendencia'}
                      </th>
                      {currentGridMatrix.experts.map((exp, idx) => (
                        <th
                          key={exp.id}
                          title={`${exp.fullName} (${SECTOR_LABEL[exp.sector]})`}
                          className="px-2 py-3 text-center min-w-[54px]"
                        >
                          E{idx + 1}
                        </th>
                      ))}
                      <th className="px-3 py-3 text-center">Prom.</th>
                      {matrixType === 'heatmap' && (
                        <>
                          <th className="px-3 py-3 text-center">Imp.</th>
                          <th className="px-3 py-3 text-center">Gob.</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {currentGridMatrix.rows.map((row) => {
                      const isRowSelected =
                        matrixType === 'sorted' && selectedSet.has(row.id);
                      return (
                      <tr
                        key={row.id}
                        className={
                          isRowSelected
                            ? 'bg-emerald-50/80 ring-1 ring-inset ring-emerald-300'
                            : ''
                        }
                      >
                        {matrixType === 'sorted' && (
                          <td className="px-3 py-2.5 text-center">
                            <input
                              type="checkbox"
                              checked={selectedSet.has(row.id)}
                              onChange={() => toggleScatterId(row.id)}
                              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                            />
                          </td>
                        )}
                        <td
                          className={`sticky left-0 z-10 px-4 py-2.5 border-r border-slate-100 ${
                            isRowSelected
                              ? 'bg-emerald-50 font-semibold text-emerald-900'
                              : 'bg-white font-medium text-slate-800'
                          }`}
                        >
                          {row.name}
                        </td>
                      {row.cells.map((cell) => {
                        const meta = RATING_META[cell.rating];
                        const exp = currentGridMatrix.experts.find(
                          (e) => e.id === cell.expertId,
                        );
                        return (
                          <td
                            key={cell.expertId}
                            style={{ backgroundColor: meta.bg, color: meta.text }}
                            title={`${exp?.fullName ?? ''} (${exp ? SECTOR_LABEL[exp.sector] : ''
                              }) | Calificación: ${cell.rating} | Imp: ${cell.importance ?? '—'
                              } | Gob: ${cell.governability ?? '—'}`}
                            className="px-2 py-2.5 text-center font-bold border border-white/40"
                          >
                            {matrixType === 'heatmap' ? '' : cell.rating}
                          </td>
                        );
                      })}
                      <td className="px-3 py-2.5 text-center font-semibold text-slate-900">
                        {row.favorabilityScore ?? '—'}
                      </td>
                      {matrixType === 'heatmap' && (
                        <>
                          <td className="px-3 py-2.5 text-center text-slate-700">
                            {row.avgImportance ?? '—'}
                          </td>
                          <td className="px-3 py-2.5 text-center text-slate-700">
                            {row.avgGovernability ?? '—'}
                          </td>
                        </>
                      )}
                    </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Expert Ratings */}
      {activeTab === 'experts' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setExpertLevel('macroTrends')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${expertLevel === 'macroTrends'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-700'
                  }`}
              >
                Por Macrotendencia
              </button>
              <button
                type="button"
                onClick={() => setExpertLevel('trends')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${expertLevel === 'trends'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-700'
                  }`}
              >
                Por Tendencia
              </button>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={expertSearch}
                onChange={(e) => setExpertSearch(e.target.value)}
                placeholder="Buscar experto..."
                className="w-full rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <tr>
                  <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 min-w-[220px]">
                    {expertLevel === 'macroTrends' ? 'Macrotendencia' : 'Tendencia'}
                  </th>
                  {filteredExperts.map((exp) => (
                    <th key={exp.id} className="px-3 py-3 text-center min-w-[110px]">
                      <div className="font-semibold text-slate-800">{exp.fullName}</div>
                      <div className="text-[10px] font-normal text-slate-500">
                        {SECTOR_LABEL[exp.sector]}
                      </div>
                    </th>
                  ))}
                  <th className="px-3 py-3 text-center">Prom.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {expertData.rows.map((row) => (
                  <tr key={row.id}>
                    <td className="sticky left-0 z-10 bg-white px-4 py-2.5 font-medium text-slate-800 border-r border-slate-100">
                      {row.name}
                    </td>
                    {filteredExperts.map((exp) => {
                      const cell = row.cells.find((c) => c.expertId === exp.id);
                      if (!cell) return <td key={exp.id} className="px-3 py-2.5 text-center">—</td>;
                      const meta = RATING_META[cell.rating];
                      return (
                        <td key={exp.id} className="px-3 py-2.5 text-center">
                          <span
                            style={{ backgroundColor: meta.bg, color: meta.text }}
                            className="inline-block rounded px-2 py-0.5 font-bold"
                          >
                            {cell.rating}
                          </span>
                        </td>
                      );
                    })}
                    <td className="px-3 py-2.5 text-center font-semibold text-slate-900">
                      {row.favorabilityScore ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 4: Importance vs Governability Scatter */}
      {activeTab === 'scatter' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900">
            Matriz de Importancia vs. Gobernabilidad
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            Eje X: Gobernabilidad promedio (1–9) · Eje Y: Importancia promedio (1–9) ·
            Mostrando {scatterData.length} elemento(s) seleccionado(s) · Centro
            dinámico: <strong>({centerX}, {centerY})</strong>
          </p>

          {scatterData.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-10 text-center text-sm text-slate-600">
              No hay macrotendencias ni tendencias seleccionadas para graficar. Ve a{' '}
              <strong>Matrices del Ábaco → Matriz Seleccionada</strong> y marca las
              casillas de los elementos que deseas analizar.
            </div>
          ) : (
            <div className="h-[420px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 20, right: 20, bottom: 30, left: 15 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  type="number"
                  dataKey="x"
                  name="Gobernabilidad"
                  domain={[1, 9]}
                  tick={{ fontSize: 12 }}
                  label={{
                    value: 'Gobernabilidad (1–9)',
                    position: 'insideBottom',
                    offset: -15,
                    style: { fontSize: 12, fontWeight: 600, fill: '#475569' },
                  }}
                />
                <YAxis
                  type="number"
                  dataKey="y"
                  name="Importancia"
                  domain={[1, 9]}
                  tick={{ fontSize: 12 }}
                  label={{
                    value: 'Importancia (1–9)',
                    angle: -90,
                    position: 'insideLeft',
                    offset: 5,
                    style: {
                      fontSize: 12,
                      fontWeight: 600,
                      fill: '#475569',
                      textAnchor: 'middle',
                    },
                  }}
                />
                <ZAxis type="number" dataKey="z" range={[80, 220]} />
                <ReferenceLine x={centerX} stroke="#94a3b8" strokeDasharray="4 4" />
                <ReferenceLine y={centerY} stroke="#94a3b8" strokeDasharray="4 4" />
                <ReferenceDot
                  x={centerX}
                  y={centerY}
                  r={4}
                  fill="#0f172a"
                  stroke="#ffffff"
                  strokeWidth={1.5}
                  label={{
                    value: `(${centerX}, ${centerY})`,
                    position: 'top',
                    offset: 8,
                    style: {
                      fill: '#0f172a',
                      fontSize: 11,
                      fontWeight: 700,
                    },
                  }}
                />
                <ReferenceArea
                  x1={1}
                  x2={centerX}
                  y1={centerY}
                  y2={9}
                  fill="#e2e8f0"
                  fillOpacity={0.55}
                  label={{
                    value: 'RETOS',
                    position: 'center',
                    style: { fill: '#475569', fontSize: 12, fontWeight: 700 },
                  }}
                />
                <ReferenceArea
                  x1={centerX}
                  x2={9}
                  y1={centerY}
                  y2={9}
                  fill="#d1fae5"
                  fillOpacity={0.65}
                  label={{
                    value: 'ACCIONES INMEDIATAS',
                    position: 'center',
                    style: { fill: '#047857', fontSize: 12, fontWeight: 700 },
                  }}
                />
                <ReferenceArea
                  x1={1}
                  x2={centerX}
                  y1={1}
                  y2={centerY}
                  fill="#fee2e2"
                  fillOpacity={0.6}
                  label={{
                    value: 'ACCIONES INNECESARIAS',
                    position: 'center',
                    style: { fill: '#b91c1c', fontSize: 12, fontWeight: 700 },
                  }}
                />
                <ReferenceArea
                  x1={centerX}
                  x2={9}
                  y1={1}
                  y2={centerY}
                  fill="#fef3c7"
                  fillOpacity={0.65}
                  label={{
                    value: 'MENOS URGENTES',
                    position: 'center',
                    style: { fill: '#b45309', fontSize: 12, fontWeight: 700 },
                  }}
                />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  content={({ payload }) => {
                    if (!payload || payload.length === 0) return null;
                    const p = payload[0].payload as (typeof scatterData)[number];
                    return (
                      <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs shadow-md">
                        <p className="font-bold text-slate-900">{p.name}</p>
                        <p className="text-slate-500">{p.macroTrend}</p>
                        <p className="mt-1">
                          Gobernabilidad: <strong>{p.rawX}</strong> · Importancia:{' '}
                          <strong>{p.rawY}</strong>
                        </p>
                      </div>
                    );
                  }}
                />
                <Scatter data={scatterData}>
                  <LabelList
                    dataKey="shortName"
                    position="top"
                    offset={6}
                    style={{
                      fontSize: 10,
                      fontWeight: 600,
                      fill: '#334155',
                    }}
                  />
                  {scatterData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
          )}
        </div>
      )}
    </div>
  );
}
