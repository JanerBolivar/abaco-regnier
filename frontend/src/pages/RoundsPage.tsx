import { FormEvent, useCallback, useEffect, useState } from 'react';
import { BarChart3, Calendar, ChevronLeft, ChevronRight, Plus, Search, Users, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { DateTimePicker } from '../components/DateTimePicker';
import { api, getErrorMessage } from '../lib/api';
import type { RoundStatus, RoundSummary } from '../types';

const STATUS_BADGE: Record<RoundStatus, { label: string; classes: string }> = {
  DRAFT: { label: 'Borrador', classes: 'bg-slate-100 text-slate-700' },
  ACTIVE: { label: 'Activa', classes: 'bg-emerald-100 text-emerald-800' },
  CLOSED: { label: 'Cerrada', classes: 'bg-amber-100 text-amber-800' },
};

export function RoundsPage() {
  const navigate = useNavigate();
  const [rounds, setRounds] = useState<RoundSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [page, setPage] = useState(1);
  const pageSize = 6;

  const [showModal, setShowModal] = useState(false);
  const [title, setTitle] = useState('');
  const [objective, setObjective] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loadBaseCatalog, setLoadBaseCatalog] = useState(true);
  const [creating, setCreating] = useState(false);

  const fetchRounds = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get<{ rounds: RoundSummary[] }>('/rounds');
      setRounds(data.rounds);
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudieron cargar las rondas'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchRounds();
  }, [fetchRounds]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      await api.post('/rounds', {
        title,
        objective: objective || null,
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(endDate).toISOString(),
        loadBaseCatalog,
      });
      setShowModal(false);
      setTitle('');
      setObjective('');
      setStartDate('');
      setEndDate('');
      setLoadBaseCatalog(true);
      await fetchRounds();
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo crear la ronda'));
    } finally {
      setCreating(false);
    }
  };

  const filteredRounds = rounds.filter((r) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      r.title.toLowerCase().includes(q) ||
      (r.objective?.toLowerCase().includes(q) ?? false);
    const matchesStatus = !statusFilter || r.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalPages = Math.max(1, Math.ceil(filteredRounds.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedRounds = filteredRounds.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  return (
    <div className="flex min-h-[calc(100vh-7.5rem)] flex-col justify-between gap-6">
      <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Rondas de Evaluación</h1>
          <p className="text-sm text-slate-500">
            Crea rondas prospectivas, personaliza su instrumento e invita expertos.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Nueva ronda
        </button>
      </div>

      {/* Search & Filter */}
      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar ronda por título u objetivo..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
        >
          <option value="">Todos los estados</option>
          <option value="DRAFT">Borrador</option>
          <option value="ACTIVE">Activa</option>
          <option value="CLOSED">Cerrada</option>
        </select>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Cargando rondas...
        </div>
      ) : filteredRounds.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No se encontraron rondas con los filtros actuales.
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {paginatedRounds.map((round) => {
            const badge = STATUS_BADGE[round.status];
            const progress =
              round.counts.totalExperts > 0
                ? Math.round(
                    (round.counts.completedExperts / round.counts.totalExperts) * 100,
                  )
                : 0;

            return (
              <div
                key={round.id}
                onClick={() => navigate(`/rounds/${round.id}`)}
                className="group flex cursor-pointer flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-shadow hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-lg font-semibold text-slate-900 group-hover:text-emerald-700">
                      {round.title}
                    </h2>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.classes}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  {round.objective && (
                    <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">
                      {round.objective}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" />
                      {new Date(round.startDate).toLocaleDateString('es-CO')} —{' '}
                      {new Date(round.endDate).toLocaleDateString('es-CO')}
                    </span>
                    <span>
                      {round.counts.macroTrends} macrotendencias · {round.counts.trends}{' '}
                      tendencias
                    </span>
                  </div>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-4">
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Users className="h-3.5 w-3.5 text-slate-400" />
                      {round.counts.completedExperts} / {round.counts.totalExperts} expertos
                      respondieron
                    </span>
                    <div className="flex items-center gap-3">
                      <Link
                        to={`/rounds/${round.id}/results`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-emerald-700"
                      >
                        <BarChart3 className="h-3.5 w-3.5" />
                        Resultados
                      </Link>
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                        Gestionar
                        <ChevronRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
          </div>
        </>
      )}
      </div>

      {!loading && filteredRounds.length > 0 && (
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
          <span>
            Mostrando {paginatedRounds.length} de {filteredRounds.length} rondas
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Anterior
            </button>
            <span className="font-medium text-slate-800">
              Página {safePage} de {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              Siguiente
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Nueva ronda de evaluación
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Título de la ronda
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ej. Corte Enero 2027"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Objetivo (opcional)
                </label>
                <textarea
                  rows={2}
                  value={objective}
                  onChange={(e) => setObjective(e.target.value)}
                  placeholder="Describe el propósito de esta ronda..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Fecha de inicio
                  </label>
                  <DateTimePicker
                    required
                    value={startDate}
                    onChange={setStartDate}
                    rangeStart={startDate}
                    rangeEnd={endDate}
                    minDate={new Date().toISOString()}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Fecha de cierre
                  </label>
                  <DateTimePicker
                    required
                    value={endDate}
                    onChange={setEndDate}
                    rangeStart={startDate}
                    rangeEnd={endDate}
                    minDate={startDate || new Date().toISOString()}
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={loadBaseCatalog}
                  onChange={(e) => setLoadBaseCatalog(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                Cargar catálogo base de macrotendencias y tendencias
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  {creating ? 'Creando...' : 'Crear ronda'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
