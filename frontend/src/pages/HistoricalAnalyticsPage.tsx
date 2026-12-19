import { useCallback, useEffect, useState } from 'react';
import { ArrowDownRight, ArrowRight, ArrowUpRight, BarChart3, Filter, Grid3X3, TrendingUp } from 'lucide-react';
import {
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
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
import { api, getErrorMessage } from '../lib/api';
import type { ExpertSector, RegnierRating, RoundSummary } from '../types';

const SECTORS: { value: ExpertSector; label: string }[] = [
  { value: 'PODER', label: 'Poder' },
  { value: 'COMUNIDAD', label: 'Comunidad' },
  { value: 'SABER', label: 'Saber' },
  { value: 'PRODUCTIVO', label: 'Productivo' },
  { value: 'AMBIENTAL', label: 'Ambiental' },
];

const LINE_COLORS = [
  '#16a34a', // Verde
  '#2563eb', // Azul
  '#dc2626', // Rojo
  '#d97706', // Ámbar
  '#9333ea', // Púrpura
  '#0891b2', // Cian
  '#db2777', // Magenta
  '#1e293b', // Pizarra oscuro
];

const RATING_BADGE: Record<RegnierRating, { bg: string; text: string }> = {
  MP: { bg: '#15803d', text: '#ffffff' },
  P: { bg: '#4ade80', text: '#0f172a' },
  D: { bg: '#facc15', text: '#0f172a' },
  IP: { bg: '#fb7185', text: '#0f172a' },
  MIP: { bg: '#dc2626', text: '#ffffff' },
  SR: { bg: '#e5e7eb', text: '#334155' },
};

interface HistoricalItem {
  key: string;
  name: string;
  shortName?: string | null;
  macroTrendName?: string;
  delta: number | null;
  series: {
    roundId: string;
    roundTitle: string;
    startDate: string;
    favorabilityScore: number | null;
    dominantRating: RegnierRating;
    avgImportance: number | null;
    avgGovernability: number | null;
  }[];
}

interface HistoricalResponse {
  rounds: { id: string; title: string; startDate: string }[];
  macroTrends: HistoricalItem[];
  trends: HistoricalItem[];
}

export function HistoricalAnalyticsPage() {
  const [rounds, setRounds] = useState<RoundSummary[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sector, setSector] = useState<string>('');
  const [macroFilter, setMacroFilter] = useState<string>('');
  const [level, setLevel] = useState<'macroTrends' | 'trends'>('macroTrends');
  const [activeTab, setActiveTab] = useState<'evolution' | 'matrices' | 'scatter'>(
    'evolution',
  );
  const [hiddenSeries, setHiddenSeries] = useState<string[]>([]);

  const toggleSeries = (name: string) => {
    setHiddenSeries((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name],
    );
  };
  const [data, setData] = useState<HistoricalResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [comparing, setComparing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadRounds() {
      setLoading(true);
      try {
        const res = await api.get<{ rounds: RoundSummary[] }>('/rounds');
        const withResponses = res.data.rounds.filter(
          (r) => r.counts.completedExperts > 0,
        );
        setRounds(withResponses);
        if (withResponses.length >= 2) {
          setSelectedIds([withResponses[0].id, withResponses[1].id]);
        }
      } catch (err) {
        setError(getErrorMessage(err, 'No se pudieron cargar las rondas'));
      } finally {
        setLoading(false);
      }
    }
    void loadRounds();
  }, []);

  const fetchComparison = useCallback(async () => {
    if (selectedIds.length < 2) {
      setData(null);
      return;
    }
    setComparing(true);
    setError(null);
    try {
      const params: Record<string, string> = {
        roundIds: selectedIds.join(','),
      };
      if (sector) params.sector = sector;
      const res = await api.get<HistoricalResponse>('/analytics/historical', {
        params,
      });
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo calcular el análisis histórico'));
    } finally {
      setComparing(false);
    }
  }, [selectedIds, sector]);

  useEffect(() => {
    void fetchComparison();
  }, [fetchComparison]);

  const toggleRound = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Cargando rondas disponibles...
      </div>
    );
  }

  if (rounds.length < 2) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <TrendingUp className="mx-auto mb-3 h-10 w-10 text-emerald-600" />
        <h1 className="text-lg font-bold text-slate-900">Análisis Histórico</h1>
        <p className="mt-2 text-sm text-slate-600">
          Se necesitan al menos <strong>2 rondas con respuestas completadas</strong>{' '}
          para comparar la evolución histórica de las macrotendencias y tendencias.
        </p>
      </div>
    );
  }

  const rawItems = data
    ? level === 'macroTrends'
      ? data.macroTrends
      : data.trends
    : [];

  const items =
    level === 'trends' && macroFilter
      ? rawItems.filter((i) => i.macroTrendName === macroFilter)
      : rawItems;

  const macroNames = data ? data.macroTrends.map((m) => m.name) : [];

  const scatterData = items
    .map((item) => {
      const imps = item.series
        .map((s) => s.avgImportance)
        .filter((v): v is number => v !== null);
      const govs = item.series
        .map((s) => s.avgGovernability)
        .filter((v): v is number => v !== null);
      const favs = item.series
        .map((s) => s.favorabilityScore)
        .filter((v): v is number => v !== null);

      if (imps.length === 0 || govs.length === 0) return null;
      const avgY =
        Math.round((imps.reduce((a, b) => a + b, 0) / imps.length) * 100) / 100;
      const avgX =
        Math.round((govs.reduce((a, b) => a + b, 0) / govs.length) * 100) / 100;
      const avgFav =
        favs.length > 0
          ? Math.round((favs.reduce((a, b) => a + b, 0) / favs.length) * 100) /
            100
          : 3;

      const lastSeries = item.series[item.series.length - 1];
      const badge = RATING_BADGE[lastSeries?.dominantRating ?? 'D'];

      return {
        name: item.name,
        shortName: item.shortName ?? (level === 'macroTrends' ? item.name : ''),
        macroTrend: item.macroTrendName ?? 'Macrotendencia',
        x: avgX,
        y: avgY,
        z: avgFav,
        color: badge.bg,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const centerX =
    scatterData.length > 0
      ? Math.round(
          (scatterData.reduce((a, b) => a + b.x, 0) / scatterData.length) * 100,
        ) / 100
      : 5;
  const centerY =
    scatterData.length > 0
      ? Math.round(
          (scatterData.reduce((a, b) => a + b.y, 0) / scatterData.length) * 100,
        ) / 100
      : 5;

  const chartData =
    data?.rounds.map((r) => {
      const point: Record<string, string | number | null> = {
        roundTitle: r.title,
      };
      for (const item of items.slice(0, 8)) {
        const match = item.series.find((s) => s.roundId === r.id);
        point[item.name] = match?.favorabilityScore ?? null;
      }
      return point;
    }) ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Análisis Histórico</h1>
        <p className="text-sm text-slate-500">
          Compara la evolución de la favorabilidad entre múltiples rondas de evaluación.
        </p>
      </div>

      {/* Controls */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-semibold text-slate-800">
            Selecciona 2 o más rondas a comparar:
          </span>
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-slate-400" />
            <select
              value={sector}
              onChange={(e) => setSector(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-emerald-500 focus:outline-none"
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

        <div className="flex flex-wrap gap-2">
          {rounds.map((r) => {
            const active = selectedIds.includes(r.id);
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => toggleRound(r.id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {r.title} ({r.counts.completedExperts} resp.)
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
          <span className="text-xs font-semibold text-slate-600">Nivel:</span>
          <button
            type="button"
            onClick={() => setLevel('macroTrends')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
              level === 'macroTrends'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            Macrotendencias
          </button>
          <button
            type="button"
            onClick={() => setLevel('trends')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
              level === 'trends'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            Tendencias
          </button>

          {level === 'trends' && macroNames.length > 0 && (
            <select
              value={macroFilter}
              onChange={(e) => setMacroFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-emerald-500 focus:outline-none"
            >
              <option value="">Todas las macrotendencias</option>
              {macroNames.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {selectedIds.length < 2 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
          Selecciona al menos 2 rondas para visualizar la comparativa.
        </div>
      ) : comparing ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
          Calculando comparativa histórica...
        </div>
      ) : (
        data && (
          <>
            {/* Sub-tabs */}
            <div className="flex gap-2 overflow-x-auto border-b border-slate-200">
              {[
                { key: 'evolution', label: 'Evolución Temporal', icon: TrendingUp },
                { key: 'matrices', label: 'Matrices Comparativas', icon: Grid3X3 },
                {
                  key: 'scatter',
                  label: 'Plano Importancia vs. Gobernabilidad',
                  icon: BarChart3,
                },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() =>
                    setActiveTab(tab.key as 'evolution' | 'matrices' | 'scatter')
                  }
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                    activeTab === tab.key
                      ? 'border-emerald-600 text-emerald-700'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <tab.icon className="h-4 w-4" />
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === 'evolution' && (
              <>
                {/* LineChart */}
                <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="mb-4 text-base font-semibold text-slate-900">
                Evolución del índice de favorabilidad (1.0 — 5.0)
              </h2>
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="roundTitle" tick={{ fontSize: 12 }} />
                    <YAxis domain={[1, 5]} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    {items.slice(0, 8).map((item, idx) => (
                      <Line
                        key={item.key}
                        type="monotone"
                        dataKey={item.name}
                        hide={hiddenSeries.includes(item.name)}
                        stroke={LINE_COLORS[idx % LINE_COLORS.length]}
                        strokeWidth={2.5}
                        dot={{ r: 4.5 }}
                        connectNulls
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>

              {/* Leyenda interactiva */}
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2 border-t border-slate-100 pt-3">
                {items.slice(0, 8).map((item, idx) => {
                  const color = LINE_COLORS[idx % LINE_COLORS.length];
                  const isHidden = hiddenSeries.includes(item.name);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => toggleSeries(item.name)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-opacity cursor-pointer ${
                        isHidden
                          ? 'border-slate-200 bg-slate-50 text-slate-400 line-through opacity-60'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: color }}
                      />
                      {item.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Comparative Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">
                      {level === 'macroTrends' ? 'Macrotendencia' : 'Tendencia'}
                    </th>
                    {data.rounds.map((r) => (
                      <th key={r.id} className="px-3 py-3 text-center">
                        {r.title}
                      </th>
                    ))}
                    <th className="px-3 py-3 text-center">Variación (Δ)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {items.map((item) => (
                    <tr key={item.key}>
                      <td className="px-4 py-3 font-medium text-slate-800">
                        {item.name}
                      </td>
                      {data.rounds.map((r) => {
                        const s = item.series.find((x) => x.roundId === r.id);
                        if (!s) {
                          return (
                            <td key={r.id} className="px-3 py-3 text-center text-slate-400">
                              —
                            </td>
                          );
                        }
                        const badge = RATING_BADGE[s.dominantRating];
                        return (
                          <td key={r.id} className="px-3 py-3 text-center">
                            <span className="font-semibold text-slate-800 mr-1.5">
                              {s.favorabilityScore ?? '—'}
                            </span>
                            <span
                              style={{ backgroundColor: badge.bg, color: badge.text }}
                              className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                            >
                              {s.dominantRating}
                            </span>
                          </td>
                        );
                      })}
                      <td className="px-3 py-3 text-center">
                        {item.delta === null ? (
                          <span className="text-slate-400">—</span>
                        ) : item.delta > 0 ? (
                          <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-700">
                            <ArrowUpRight className="h-3.5 w-3.5" />+{item.delta}
                          </span>
                        ) : item.delta < 0 ? (
                          <span className="inline-flex items-center gap-0.5 font-semibold text-red-600">
                            <ArrowDownRight className="h-3.5 w-3.5" />
                            {item.delta}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 text-slate-500">
                            <ArrowRight className="h-3.5 w-3.5" />0
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
              </>
            )}

            {activeTab === 'matrices' && (
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <tr>
                      <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 min-w-[220px]">
                        {level === 'macroTrends' ? 'Macrotendencia' : 'Tendencia'}
                      </th>
                      {data.rounds.map((r) => (
                        <th key={r.id} className="px-3 py-3 text-center">
                          {r.title}
                        </th>
                      ))}
                      <th className="px-3 py-3 text-center">Δ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {items.map((item) => (
                      <tr key={item.key}>
                        <td className="sticky left-0 z-10 bg-white px-4 py-2.5 font-medium text-slate-800 border-r border-slate-100">
                          {item.name}
                        </td>
                        {data.rounds.map((r) => {
                          const s = item.series.find((x) => x.roundId === r.id);
                          if (!s) {
                            return (
                              <td
                                key={r.id}
                                className="px-3 py-2.5 text-center text-slate-400"
                              >
                                —
                              </td>
                            );
                          }
                          const badge = RATING_BADGE[s.dominantRating];
                          return (
                            <td
                              key={r.id}
                              style={{ backgroundColor: badge.bg, color: badge.text }}
                              className="px-3 py-2.5 text-center font-bold border border-white/40"
                            >
                              {s.dominantRating} ({s.favorabilityScore ?? '—'})
                            </td>
                          );
                        })}
                        <td className="px-3 py-2.5 text-center font-semibold">
                          {item.delta === null
                            ? '—'
                            : item.delta > 0
                              ? `+${item.delta}`
                              : item.delta}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === 'scatter' && (
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <h2 className="text-base font-semibold text-slate-900">
                  Plano Histórico: Importancia vs. Gobernabilidad
                </h2>
                <p className="mb-4 text-xs text-slate-500">
                  Promedio consolidado de las {data.rounds.length} rondas · Centro
                  dinámico: <strong>({centerX}, {centerY})</strong>
                </p>
                <div className="h-[420px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart
                      margin={{ top: 20, right: 20, bottom: 30, left: 15 }}
                    >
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
                      <ZAxis type="number" dataKey="z" range={[80, 200]} />
                      <ReferenceLine
                        x={centerX}
                        stroke="#94a3b8"
                        strokeDasharray="4 4"
                      />
                      <ReferenceLine
                        y={centerY}
                        stroke="#94a3b8"
                        strokeDasharray="4 4"
                      />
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
                          style: { fill: '#0f172a', fontSize: 11, fontWeight: 700 },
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
                                Gobernabilidad: <strong>{p.x}</strong> · Importancia:{' '}
                                <strong>{p.y}</strong>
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
                          style={{ fontSize: 10, fontWeight: 600, fill: '#334155' }}
                        />
                        {scatterData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.color} />
                        ))}
                      </Scatter>
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </>
        )
      )}
    </div>
  );
}
