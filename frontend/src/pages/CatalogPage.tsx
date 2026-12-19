import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Edit2,
  Plus,
  Power,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, getErrorMessage } from '../lib/api';
import type { MacroTrend, Trend } from '../types';

export function CatalogPage() {
  const { user } = useAuth();
  const canEdit = user?.role === 'ADMIN' || user?.role === 'TEACHER';

  const [macroTrends, setMacroTrends] = useState<MacroTrend[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  // MacroTrend modal
  const [macroModalOpen, setMacroModalOpen] = useState(false);
  const [editingMacro, setEditingMacro] = useState<MacroTrend | null>(null);
  const [macroName, setMacroName] = useState('');
  const [macroDescription, setMacroDescription] = useState('');
  const [savingMacro, setSavingMacro] = useState(false);

  // Trend modal
  const [trendModalOpen, setTrendModalOpen] = useState(false);
  const [editingTrend, setEditingTrend] = useState<Trend | null>(null);
  const [trendMacroId, setTrendMacroId] = useState('');
  const [trendName, setTrendName] = useState('');
  const [trendShortName, setTrendShortName] = useState('');
  const [trendDescription, setTrendDescription] = useState('');
  const [savingTrend, setSavingTrend] = useState(false);

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get<{ macroTrends: MacroTrend[] }>('/macro-trends');
      setMacroTrends(data.macroTrends);
      setExpandedIds((prev) => {
        const next = { ...prev };
        for (const m of data.macroTrends) {
          if (next[m.id] === undefined) next[m.id] = true;
        }
        return next;
      });
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo cargar el catálogo'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchCatalog();
  }, [fetchCatalog]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const openCreateMacro = () => {
    setEditingMacro(null);
    setMacroName('');
    setMacroDescription('');
    setMacroModalOpen(true);
  };

  const openEditMacro = (macro: MacroTrend) => {
    setEditingMacro(macro);
    setMacroName(macro.name);
    setMacroDescription(macro.description ?? '');
    setMacroModalOpen(true);
  };

  const handleSaveMacro = async (e: FormEvent) => {
    e.preventDefault();
    setSavingMacro(true);
    setError(null);
    try {
      if (editingMacro) {
        await api.patch(`/macro-trends/${editingMacro.id}`, {
          name: macroName,
          description: macroDescription || null,
        });
      } else {
        await api.post('/macro-trends', {
          name: macroName,
          description: macroDescription || null,
          order: macroTrends.length + 1,
        });
      }
      setMacroModalOpen(false);
      await fetchCatalog();
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo guardar la macrotendencia'));
    } finally {
      setSavingMacro(false);
    }
  };

  const handleToggleMacroActive = async (macro: MacroTrend) => {
    try {
      await api.patch(`/macro-trends/${macro.id}`, { isActive: !macro.isActive });
      await fetchCatalog();
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo cambiar el estado'));
    }
  };

  const openCreateTrend = (macroTrendId: string) => {
    setEditingTrend(null);
    setTrendMacroId(macroTrendId);
    setTrendName('');
    setTrendShortName('');
    setTrendDescription('');
    setTrendModalOpen(true);
  };

  const openEditTrend = (trend: Trend) => {
    setEditingTrend(trend);
    setTrendMacroId(trend.macroTrendId);
    setTrendName(trend.name);
    setTrendShortName(trend.shortName ?? '');
    setTrendDescription(trend.description ?? '');
    setTrendModalOpen(true);
  };

  const handleSaveTrend = async (e: FormEvent) => {
    e.preventDefault();
    setSavingTrend(true);
    setError(null);
    try {
      if (editingTrend) {
        await api.patch(`/trends/${editingTrend.id}`, {
          name: trendName,
          shortName: trendShortName || null,
          description: trendDescription || null,
        });
      } else {
        const parent = macroTrends.find((m) => m.id === trendMacroId);
        await api.post('/trends', {
          macroTrendId: trendMacroId,
          name: trendName,
          shortName: trendShortName || null,
          description: trendDescription || null,
          order: (parent?.trends.length ?? 0) + 1,
        });
      }
      setTrendModalOpen(false);
      await fetchCatalog();
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo guardar la tendencia'));
    } finally {
      setSavingTrend(false);
    }
  };

  const handleToggleTrendActive = async (trend: Trend) => {
    try {
      await api.patch(`/trends/${trend.id}`, { isActive: !trend.isActive });
      await fetchCatalog();
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo cambiar el estado de la tendencia'));
    }
  };

  const totalTrends = macroTrends.reduce((acc, m) => acc + m.trends.length, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Catálogo de Macrotendencias y Tendencias
          </h1>
          <p className="text-sm text-slate-500">
            {macroTrends.length} macrotendencias · {totalTrends} tendencias registradas
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={openCreateMacro}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Nueva macrotendencia
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Cargando catálogo...
        </div>
      ) : macroTrends.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No hay macrotendencias registradas.
        </div>
      ) : (
        <div className="space-y-4">
          {macroTrends.map((macro) => {
            const isExpanded = Boolean(expandedIds[macro.id]);
            return (
              <div
                key={macro.id}
                className={`overflow-hidden rounded-xl border bg-white transition-opacity ${
                  macro.isActive ? 'border-slate-200' : 'border-slate-200 opacity-70'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 px-5 py-4">
                  <button
                    type="button"
                    onClick={() => toggleExpand(macro.id)}
                    className="flex items-center gap-3 text-left cursor-pointer"
                  >
                    {isExpanded ? (
                      <ChevronDown className="h-5 w-5 text-slate-500" />
                    ) : (
                      <ChevronRight className="h-5 w-5 text-slate-500" />
                    )}
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-semibold text-slate-900">
                          {macro.name}
                        </h2>
                        <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-700">
                          {macro.trends.length}
                        </span>
                        {!macro.isActive && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                            Inactiva
                          </span>
                        )}
                      </div>
                      {macro.description && (
                        <p className="mt-0.5 text-xs text-slate-500">
                          {macro.description}
                        </p>
                      )}
                    </div>
                  </button>

                  {canEdit && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openCreateTrend(macro.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Tendencia
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditMacro(macro)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleMacroActive(macro)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Power className="h-3.5 w-3.5" />
                        {macro.isActive ? 'Desactivar' : 'Activar'}
                      </button>
                    </div>
                  )}
                </div>

                {isExpanded && (
                  <div className="divide-y divide-slate-100 border-t border-slate-200">
                    {macro.trends.length === 0 ? (
                      <p className="px-5 py-4 text-sm text-slate-400">
                        Sin tendencias registradas en esta macrotendencia.
                      </p>
                    ) : (
                      macro.trends.map((trend) => (
                        <div
                          key={trend.id}
                          className={`flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 ${
                            trend.isActive ? '' : 'bg-slate-50/50 opacity-65'
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium text-slate-800">
                                {trend.name}
                              </span>
                              {trend.shortName && (
                                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                                  {trend.shortName}
                                </span>
                              )}
                              {!trend.isActive && (
                                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                                  Inactiva
                                </span>
                              )}
                            </div>
                            {trend.description && (
                              <p className="mt-0.5 text-xs text-slate-500">
                                {trend.description}
                              </p>
                            )}
                          </div>

                          {canEdit && (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditTrend(trend)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                              >
                                <Edit2 className="h-3 w-3" />
                                Editar
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleTrendActive(trend)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                              >
                                <Power className="h-3 w-3" />
                                {trend.isActive ? 'Desactivar' : 'Activar'}
                              </button>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* MacroTrend Modal */}
      {macroModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editingMacro ? 'Editar macrotendencia' : 'Nueva macrotendencia'}
              </h2>
              <button
                type="button"
                onClick={() => setMacroModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMacro} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Nombre
                </label>
                <input
                  type="text"
                  required
                  value={macroName}
                  onChange={(e) => setMacroName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Descripción *
                </label>
                <textarea
                  rows={3}
                  required
                  value={macroDescription}
                  onChange={(e) => setMacroDescription(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMacroModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingMacro}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  {savingMacro ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Trend Modal */}
      {trendModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editingTrend ? 'Editar tendencia' : 'Nueva tendencia'}
              </h2>
              <button
                type="button"
                onClick={() => setTrendModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTrend} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Nombre
                </label>
                <input
                  type="text"
                  required
                  value={trendName}
                  onChange={(e) => setTrendName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Nombre corto / Código *
                </label>
                <input
                  type="text"
                  required
                  value={trendShortName}
                  onChange={(e) => setTrendShortName(e.target.value)}
                  placeholder="Ej. AdapAmb"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Descripción (opcional)
                </label>
                <textarea
                  rows={3}
                  value={trendDescription}
                  onChange={(e) => setTrendDescription(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTrendModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingTrend}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  {savingTrend ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
