import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Home, Save, Send } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useFeedback } from '../context/FeedbackContext';
import { api, getErrorMessage } from '../lib/api';
import type {
  EvaluationResponseItem,
  ExpertSector,
  RegnierRating,
  RoundMacroTrend,
} from '../types';

interface PublicEvaluationData {
  expert: {
    fullName: string;
    sector: ExpertSector;
    status: string;
  };
  round: {
    id: string;
    title: string;
    objective: string | null;
    startDate: string;
    endDate: string;
    macroTrends: RoundMacroTrend[];
  };
  responses: EvaluationResponseItem[];
}

const SECTOR_LABEL: Record<ExpertSector, string> = {
  PODER: 'Poder',
  COMUNIDAD: 'Comunidad',
  SABER: 'Saber',
  PRODUCTIVO: 'Productivo',
  AMBIENTAL: 'Ambiental',
};

const RATING_OPTIONS: {
  value: RegnierRating;
  label: string;
  desc: string;
  activeClass: string;
}[] = [
  {
    value: 'MP',
    label: 'MP',
    desc: 'Muy Probable',
    activeClass: 'bg-emerald-700 text-white border-emerald-700',
  },
  {
    value: 'P',
    label: 'P',
    desc: 'Probable',
    activeClass: 'bg-emerald-400 text-slate-900 border-emerald-400',
  },
  {
    value: 'D',
    label: 'D',
    desc: 'Duda',
    activeClass: 'bg-amber-300 text-slate-900 border-amber-400',
  },
  {
    value: 'IP',
    label: 'IP',
    desc: 'Improbable',
    activeClass: 'bg-rose-300 text-slate-900 border-rose-400',
  },
  {
    value: 'MIP',
    label: 'MIP',
    desc: 'Muy Improbable',
    activeClass: 'bg-red-600 text-white border-red-600',
  },
  {
    value: 'SR',
    label: 'SR',
    desc: 'Sin Respuesta',
    activeClass: 'bg-slate-300 text-slate-900 border-slate-400',
  },
];

const NUMERIC_SCALE = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

function getScaleButtonClass(val: number, selected: boolean): string {
  if (!selected) {
    return 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50';
  }
  if (val <= 3) {
    return 'border-rose-600 bg-rose-600 text-white';
  }
  if (val <= 6) {
    return 'border-amber-500 bg-amber-400 text-slate-900';
  }
  return 'border-emerald-600 bg-emerald-600 text-white';
}

type DraftMap = Record<
  string,
  {
    rating?: RegnierRating;
    importance?: number;
    governability?: number;
  }
>;

export function PublicEvaluatePage() {
  const { token } = useParams<{ token: string }>();
  const { toast, confirm } = useFeedback();
  const [data, setData] = useState<PublicEvaluationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [fatalError, setFatalError] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftMap>({});
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [highlightMissing, setHighlightMissing] = useState(false);

  const loadEvaluation = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setFatalError(null);
    try {
      const res = await api.get<PublicEvaluationData>(`/public/evaluate/${token}`);
      setData(res.data);
      const initial: DraftMap = {};
      for (const r of res.data.responses) {
        initial[r.roundTrendId] = {
          rating: r.rating,
          importance: r.importance,
          governability: r.governability,
        };
      }
      setDraft(initial);
    } catch (err) {
      setFatalError(getErrorMessage(err, 'No se pudo cargar la evaluación.'));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadEvaluation();
  }, [loadEvaluation]);

  const setField = (
    trendId: string,
    field: 'rating' | 'importance' | 'governability',
    value: RegnierRating | number,
  ) => {
    setDraft((prev) => ({
      ...prev,
      [trendId]: {
        ...prev[trendId],
        [field]: value,
      },
    }));
  };

  const buildCompletedItems = (): EvaluationResponseItem[] => {
    const items: EvaluationResponseItem[] = [];
    for (const [roundTrendId, val] of Object.entries(draft)) {
      if (val.rating && val.importance && val.governability) {
        items.push({
          roundTrendId,
          rating: val.rating,
          importance: val.importance,
          governability: val.governability,
        });
      }
    }
    return items;
  };

  const handleSaveDraft = async () => {
    if (!token) return;
    setSaving(true);
    try {
      const responses = buildCompletedItems();
      await api.put(`/public/evaluate/${token}/progress`, { responses });
      toast.success('Borrador guardado correctamente. Puedes continuar más tarde.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'No se pudo guardar el borrador'));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    if (!token || !data) return;

    const allTrends = data.round.macroTrends.flatMap((m) => m.roundTrends);
    const missingTrends = allTrends.filter((t) => {
      const d = draft[t.id];
      return !d?.rating || !d?.importance || !d?.governability;
    });

    if (missingTrends.length > 0) {
      setHighlightMissing(true);
      toast.error(
        `Faltan ${missingTrends.length} tendencia(s) por calificar. Se han resaltado en rojo.`,
      );
      const firstEl = document.getElementById(`trend-${missingTrends[0].id}`);
      firstEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const ok = await confirm({
      title: 'Enviar evaluación final',
      message:
        '¿Estás seguro de enviar tu evaluación final? Una vez enviada no podrás modificarla.',
      confirmText: 'Sí, enviar evaluación',
      variant: 'default',
    });
    if (!ok) return;

    setSubmitting(true);
    try {
      const responses = buildCompletedItems();
      await api.post(`/public/evaluate/${token}/submit`, { responses });
      toast.success('Evaluación enviada exitosamente.');
      setSubmitted(true);
    } catch (err) {
      toast.error(getErrorMessage(err, 'No se pudo enviar la evaluación final'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
      </div>
    );
  }

  if (fatalError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <AlertCircle className="mx-auto mb-3 h-10 w-10 text-amber-500" />
          <h1 className="text-lg font-bold text-slate-900">
            Instrumento no disponible
          </h1>
          <p className="mt-2 text-sm text-slate-600">{fatalError}</p>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-emerald-600" />
          <h1 className="text-xl font-bold text-slate-900">
            ¡Evaluación enviada con éxito!
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Muchas gracias por tu participación en{' '}
            <strong>{data?.round.title}</strong>. Tus respuestas han sido registradas
            en Prisma by GEMA.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
          >
            <Home className="h-4 w-4" />
            Ir al inicio
          </Link>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const allTrends = data.round.macroTrends.flatMap((m) => m.roundTrends);
  const completedCount = allTrends.filter((t) => {
    const d = draft[t.id];
    return Boolean(d?.rating && d?.importance && d?.governability);
  }).length;
  const progressPct =
    allTrends.length > 0 ? Math.round((completedCount / allTrends.length) * 100) : 0;

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <img
              src="/favicon.svg"
              alt="Prisma by GEMA"
              className="h-9 w-9 rounded-lg object-contain"
            />
            <div>
              <p className="text-sm font-semibold text-slate-900">Prisma by GEMA</p>
              <p className="text-xs text-slate-500">Ábaco de Régnier</p>
            </div>
          </div>

          <div className="text-right">
            <p className="text-sm font-medium text-slate-900">
              {data.expert.fullName}
            </p>
            <p className="text-xs text-slate-500">
              Sector: {SECTOR_LABEL[data.expert.sector]}
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 pt-6 sm:px-6">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h1 className="text-xl font-bold text-slate-900">{data.round.title}</h1>
          {data.round.objective && (
            <p className="mt-1 text-sm text-slate-600">{data.round.objective}</p>
          )}

          <div className="mt-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-600">
              <span>
                Progreso: {completedCount} de {allTrends.length} tendencias calificadas
              </span>
              <span>{progressPct}%</span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Legend */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 text-xs">
          <p className="mb-2.5 font-semibold text-slate-800">
            Convenciones del instrumento
          </p>
          <div className="flex flex-wrap gap-2">
            {RATING_OPTIONS.map((opt) => (
              <span
                key={opt.value}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-medium ${opt.activeClass}`}
              >
                <strong>{opt.label}</strong>: {opt.desc}
              </span>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-slate-700">
            <strong className="text-slate-800">Importancia / Gobernabilidad (1–9):</strong>
            <span className="rounded bg-rose-600 px-2 py-0.5 font-semibold text-white">
              1–3: Baja
            </span>
            <span className="rounded bg-amber-400 px-2 py-0.5 font-semibold text-slate-900">
              4–6: Media
            </span>
            <span className="rounded bg-emerald-600 px-2 py-0.5 font-semibold text-white">
              7–9: Alta
            </span>
          </div>
        </div>

        {/* MacroTrends & Trends */}
        <div className="space-y-6">
          {data.round.macroTrends.map((macro) => (
            <section
              key={macro.id}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white"
            >
              <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5">
                <h2 className="text-base font-semibold text-slate-900">
                  {macro.name}
                </h2>
                {macro.description && (
                  <p className="mt-1 text-sm text-slate-600">{macro.description}</p>
                )}
              </div>

              <div className="divide-y divide-slate-100">
                {macro.roundTrends.map((trend) => {
                  const current = draft[trend.id] ?? {};
                  const isMissing =
                    highlightMissing &&
                    (!current.rating ||
                      !current.importance ||
                      !current.governability);

                  return (
                    <div
                      key={trend.id}
                      id={`trend-${trend.id}`}
                      className={`space-y-3 p-5 transition-colors ${
                        isMissing ? 'bg-red-50/70 ring-2 ring-inset ring-red-400' : ''
                      }`}
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-slate-900">
                            {trend.name}
                          </h3>
                          {trend.shortName && (
                            <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                              {trend.shortName}
                            </span>
                          )}
                          {isMissing && (
                            <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                              Falta calificar
                            </span>
                          )}
                        </div>
                        {trend.description && (
                          <p className="mt-0.5 text-xs text-slate-500">
                            {trend.description}
                          </p>
                        )}
                      </div>

                      <div className="grid gap-4 lg:grid-cols-3">
                        {/* Rating */}
                        <div>
                          <p className="mb-1.5 text-xs font-medium text-slate-600">
                            Calificación (Ábaco)
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {RATING_OPTIONS.map((opt) => {
                              const selected = current.rating === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  title={opt.desc}
                                  onClick={() =>
                                    setField(trend.id, 'rating', opt.value)
                                  }
                                  className={`rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                                    selected
                                      ? opt.activeClass
                                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Importance */}
                        <div>
                          <p className="mb-1.5 text-xs font-medium text-slate-600">
                            Importancia (1–9)
                          </p>
                          <div className="flex flex-wrap gap-1">
                            {NUMERIC_SCALE.map((num) => {
                              const selected = current.importance === num;
                              return (
                                <button
                                  key={num}
                                  type="button"
                                  title={
                                    num <= 3 ? 'Baja' : num <= 6 ? 'Media' : 'Alta'
                                  }
                                  onClick={() =>
                                    setField(trend.id, 'importance', num)
                                  }
                                  className={`h-8 w-8 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${getScaleButtonClass(
                                    num,
                                    selected,
                                  )}`}
                                >
                                  {num}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Governability */}
                        <div>
                          <p className="mb-1.5 text-xs font-medium text-slate-600">
                            Gobernabilidad (1–9)
                          </p>
                          <div className="flex flex-wrap gap-1">
                            {NUMERIC_SCALE.map((num) => {
                              const selected = current.governability === num;
                              return (
                                <button
                                  key={num}
                                  type="button"
                                  title={
                                    num <= 3 ? 'Baja' : num <= 6 ? 'Media' : 'Alta'
                                  }
                                  onClick={() =>
                                    setField(trend.id, 'governability', num)
                                  }
                                  className={`h-8 w-8 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${getScaleButtonClass(
                                    num,
                                    selected,
                                  )}`}
                                >
                                  {num}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <button
            type="button"
            disabled={saving || submitting}
            onClick={handleSaveDraft}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Guardando...' : 'Guardar borrador'}
          </button>

          <button
            type="button"
            disabled={saving || submitting}
            onClick={handleSubmit}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
          >
            <Send className="h-4 w-4" />
            {submitting ? 'Enviando...' : 'Enviar evaluación final'}
          </button>
        </div>
      </main>
    </div>
  );
}
