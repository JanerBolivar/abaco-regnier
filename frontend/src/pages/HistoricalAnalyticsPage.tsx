import { useCallback, useEffect, useState } from 'react';
import { ArrowDownRight, ArrowRight, ArrowUpRight, Filter, TrendingUp } from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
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
  '#059669',
  '#0284c7',
  '#d97706',
  '#7c3aed',
  '#dc2626',
  '#0d9488',
  '#4f46e5',
  '#db2777',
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
  const [level, setLevel] = useState<'macroTrends' | 'trends'>('macroTrends');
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

  const items = data
    ? level === 'macroTrends'
      ? data.macroTrends
      : data.trends
    : [];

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

        <div className="flex items-center gap-2 border-t border-slate-100 pt-3">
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
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    {items.slice(0, 8).map((item, idx) => (
                      <Line
                        key={item.key}
                        type="monotone"
                        dataKey={item.name}
                        stroke={LINE_COLORS[idx % LINE_COLORS.length]}
                        strokeWidth={2}
                        dot={{ r: 4 }}
                        connectNulls
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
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
        )
      )}
    </div>
  );
}
