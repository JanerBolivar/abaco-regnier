import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Edit2,
  Mail,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { DateTimePicker } from '../components/DateTimePicker';
import { useFeedback } from '../context/FeedbackContext';
import { api, getErrorMessage } from '../lib/api';
import type {
  ExpertInvitation,
  ExpertSector,
  InvitationStatus,
  RoundDetail,
  RoundMacroTrend,
  RoundStatus,
  RoundTrend,
} from '../types';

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

const INV_STATUS_BADGE: Record<InvitationStatus, { label: string; classes: string }> = {
  PENDING: { label: 'Pendiente', classes: 'bg-slate-100 text-slate-700' },
  IN_PROGRESS: { label: 'En progreso', classes: 'bg-amber-100 text-amber-800' },
  COMPLETED: { label: 'Completado', classes: 'bg-emerald-100 text-emerald-800' },
};

const ROUND_STATUS_BADGE: Record<RoundStatus, { label: string; classes: string }> = {
  DRAFT: { label: 'Borrador', classes: 'bg-slate-100 text-slate-700' },
  ACTIVE: { label: 'Activa', classes: 'bg-emerald-100 text-emerald-800' },
  CLOSED: { label: 'Cerrada', classes: 'bg-amber-100 text-amber-800' },
};

function toLocalInputValue(iso: string): string {
  const d = new Date(iso);
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

export function RoundDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast, confirm } = useFeedback();
  const [round, setRound] = useState<RoundDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'instrument' | 'experts' | 'settings'>(
    'instrument',
  );

  // Instrument modals
  const [macroModal, setMacroModal] = useState<{
    open: boolean;
    editing: RoundMacroTrend | null;
    name: string;
    description: string;
  }>({ open: false, editing: null, name: '', description: '' });

  const [trendModal, setTrendModal] = useState<{
    open: boolean;
    editing: RoundTrend | null;
    macroId: string;
    name: string;
    shortName: string;
    description: string;
  }>({
    open: false,
    editing: null,
    macroId: '',
    name: '',
    shortName: '',
    description: '',
  });

  // Experts state
  const [sectorFilter, setSectorFilter] = useState<string>('');
  const [expFullName, setExpFullName] = useState('');
  const [expEmail, setExpEmail] = useState('');
  const [expSector, setExpSector] = useState<ExpertSector>('PODER');
  const [expPosition, setExpPosition] = useState('');
  const [expExperience, setExpExperience] = useState('');
  const [addingExpert, setAddingExpert] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sendingInvites, setSendingInvites] = useState(false);

  // Settings state
  const [cfgTitle, setCfgTitle] = useState('');
  const [cfgObjective, setCfgObjective] = useState('');
  const [cfgStart, setCfgStart] = useState('');
  const [cfgEnd, setCfgEnd] = useState('');
  const [savingCfg, setSavingCfg] = useState(false);

  const fetchRound = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get<{ round: RoundDetail }>(`/rounds/${id}`);
      setRound(data.round);
      setCfgTitle(data.round.title);
      setCfgObjective(data.round.objective ?? '');
      setCfgStart(toLocalInputValue(data.round.startDate));
      setCfgEnd(toLocalInputValue(data.round.endDate));
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo cargar la ronda'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void fetchRound();
  }, [fetchRound]);

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Cargando detalle de la ronda...
      </div>
    );
  }

  if (!round) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
        {error ?? 'Ronda no encontrada'}
      </div>
    );
  }

  const isDraft = round.status === 'DRAFT';
  const isClosed = round.status === 'CLOSED';
  const badge = ROUND_STATUS_BADGE[round.status];

  const handleSaveMacro = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (macroModal.editing) {
        await api.patch(`/rounds/${round.id}/macro-trends/${macroModal.editing.id}`, {
          name: macroModal.name,
          description: macroModal.description || null,
        });
      } else {
        await api.post(`/rounds/${round.id}/macro-trends`, {
          name: macroModal.name,
          description: macroModal.description || null,
          order: round.roundMacroTrends.length + 1,
        });
      }
      setMacroModal({ open: false, editing: null, name: '', description: '' });
      await fetchRound();
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo guardar la macrotendencia'));
    }
  };

  const handleDeleteMacro = async (macroId: string) => {
    const ok = await confirm({
      title: 'Eliminar macrotendencia',
      message: '¿Eliminar esta macrotendencia y sus tendencias de la ronda?',
      confirmText: 'Eliminar',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/rounds/${round.id}/macro-trends/${macroId}`);
      toast.success('Macrotendencia eliminada.');
      await fetchRound();
    } catch (err) {
      toast.error(getErrorMessage(err, 'No se pudo eliminar la macrotendencia'));
    }
  };

  const handleSaveTrend = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (trendModal.editing) {
        await api.patch(`/rounds/${round.id}/trends/${trendModal.editing.id}`, {
          name: trendModal.name,
          shortName: trendModal.shortName || null,
          description: trendModal.description || null,
        });
      } else {
        await api.post(
          `/rounds/${round.id}/macro-trends/${trendModal.macroId}/trends`,
          {
            name: trendModal.name,
            shortName: trendModal.shortName || null,
            description: trendModal.description || null,
          },
        );
      }
      setTrendModal({
        open: false,
        editing: null,
        macroId: '',
        name: '',
        shortName: '',
        description: '',
      });
      await fetchRound();
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo guardar la tendencia'));
    }
  };

  const handleDeleteTrend = async (trendId: string) => {
    const ok = await confirm({
      title: 'Eliminar tendencia',
      message: '¿Eliminar esta tendencia de la ronda?',
      confirmText: 'Eliminar',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/rounds/${round.id}/trends/${trendId}`);
      toast.success('Tendencia eliminada.');
      await fetchRound();
    } catch (err) {
      toast.error(getErrorMessage(err, 'No se pudo eliminar la tendencia'));
    }
  };

  const handleAddExpert = async (e: FormEvent) => {
    e.preventDefault();
    setAddingExpert(true);
    setError(null);
    try {
      await api.post(`/rounds/${round.id}/experts`, {
        fullName: expFullName,
        email: expEmail,
        sector: expSector,
        position: expPosition || null,
        experience: expExperience || null,
      });
      setExpFullName('');
      setExpEmail('');
      setExpPosition('');
      setExpExperience('');
      await fetchRound();
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo agregar el experto'));
    } finally {
      setAddingExpert(false);
    }
  };

  const handleDeleteExpert = async (expertId: string) => {
    const ok = await confirm({
      title: 'Eliminar invitación',
      message: '¿Eliminar esta invitación de experto?',
      confirmText: 'Eliminar',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/rounds/${round.id}/experts/${expertId}`);
      toast.success('Invitación eliminada.');
      await fetchRound();
    } catch (err) {
      toast.error(getErrorMessage(err, 'No se pudo eliminar la invitación'));
    }
  };

  const handleCopyLink = async (inv: ExpertInvitation) => {
    const url = `${window.location.origin}/evaluate/${inv.token}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(inv.id);
    toast.success('Enlace único copiado al portapapeles.');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSendInvitations = async (expertId?: string) => {
    setSendingInvites(true);
    try {
      const { data } = await api.post<{ sentCount: number; simulated: boolean }>(
        `/rounds/${round.id}/experts/send-invitations`,
        expertId ? { expertId } : {},
      );
      if (data.sentCount === 0) {
        toast.info('No hay expertos pendientes por notificar.');
      } else if (data.simulated) {
        toast.info(
          `Se simularon ${data.sentCount} envío(s) en la consola del servidor.`,
        );
      } else {
        toast.success(
          `Se enviaron ${data.sentCount} invitación(es) por correo electrónico.`,
        );
      }
      await fetchRound();
    } catch (err) {
      toast.error(getErrorMessage(err, 'No se pudieron enviar las invitaciones'));
    } finally {
      setSendingInvites(false);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingCfg(true);
    try {
      await api.patch(`/rounds/${round.id}`, {
        title: cfgTitle,
        objective: cfgObjective || null,
        startDate: new Date(cfgStart).toISOString(),
        endDate: new Date(cfgEnd).toISOString(),
      });
      toast.success('Configuración actualizada correctamente.');
      await fetchRound();
    } catch (err) {
      toast.error(getErrorMessage(err, 'No se pudo actualizar la configuración'));
    } finally {
      setSavingCfg(false);
    }
  };

  const handleChangeStatus = async (nextStatus: RoundStatus) => {
    const isReopen = round.status === 'CLOSED' && nextStatus === 'ACTIVE';
    const ok = await confirm({
      title: isReopen
        ? 'Reabrir ronda'
        : nextStatus === 'ACTIVE'
          ? 'Activar ronda'
          : 'Cerrar ronda',
      message: isReopen
        ? '¿Reabrir esta ronda? Los expertos pendientes podrán volver a responder el instrumento.'
        : nextStatus === 'ACTIVE'
          ? '¿Activar esta ronda? El instrumento quedará en modo solo lectura y los expertos podrán responder.'
          : '¿Cerrar esta ronda? Los expertos ya no podrán enviar nuevas respuestas.',
      confirmText: isReopen
        ? 'Reabrir ronda'
        : nextStatus === 'ACTIVE'
          ? 'Activar ronda'
          : 'Cerrar ronda',
      variant: nextStatus === 'ACTIVE' ? 'default' : 'warning',
    });
    if (!ok) return;
    try {
      await api.patch(`/rounds/${round.id}`, { status: nextStatus });
      toast.success(
        `Estado actualizado a ${ROUND_STATUS_BADGE[nextStatus].label}.`,
      );
      await fetchRound();
    } catch (err) {
      toast.error(getErrorMessage(err, 'No se pudo cambiar el estado'));
    }
  };

  const handleDeleteRound = async () => {
    const firstConfirm = await confirm({
      title: '¿Eliminar esta ronda de evaluación?',
      message: `Se eliminará "${round.title}" junto con su instrumento personalizado, las ${round.invitations.length} invitaciones de expertos y todas las respuestas registradas.`,
      confirmText: 'Continuar',
      variant: 'danger',
    });
    if (!firstConfirm) return;

    const secondConfirm = await confirm({
      title: 'Confirmación definitiva',
      message:
        'Esta acción es irreversible y no se podrá recuperar la información ni los resultados históricos asociados. ¿Deseas eliminarla permanentemente?',
      confirmText: 'Sí, eliminar ronda',
      variant: 'danger',
    });
    if (!secondConfirm) return;

    try {
      await api.delete(`/rounds/${round.id}`);
      toast.success('Ronda eliminada permanentemente.');
      navigate('/rounds', { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err, 'No se pudo eliminar la ronda'));
    }
  };

  const filteredInvitations = sectorFilter
    ? round.invitations.filter((i) => i.sector === sectorFilter)
    : round.invitations;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/rounds"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver a Rondas
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900">{round.title}</h1>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.classes}`}
            >
              {badge.label}
            </span>
          </div>
          {round.objective && (
            <p className="text-sm text-slate-500">{round.objective}</p>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200 overflow-x-auto">
        {[
          { key: 'instrument', label: 'Instrumento' },
          {
            key: 'experts',
            label: `Expertos e Invitaciones (${round.invitations.length})`,
          },
          { key: 'settings', label: 'Configuración y Estado' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() =>
              setActiveTab(tab.key as 'instrument' | 'experts' | 'settings')
            }
            className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
              activeTab === tab.key
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Instrument */}
      {activeTab === 'instrument' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">
              {isDraft
                ? 'Personaliza las macrotendencias y tendencias exclusivas de esta ronda sin afectar el catálogo base.'
                : 'La ronda ya no está en borrador; el instrumento se muestra en modo solo lectura.'}
            </p>
            {isDraft && (
              <button
                type="button"
                onClick={() =>
                  setMacroModal({
                    open: true,
                    editing: null,
                    name: '',
                    description: '',
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Agregar macrotendencia
              </button>
            )}
          </div>

          {round.roundMacroTrends.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Esta ronda aún no tiene macrotendencias cargadas.
            </div>
          ) : (
            <div className="space-y-4">
              {round.roundMacroTrends.map((macro) => (
                <div
                  key={macro.id}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 px-5 py-3.5">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">
                        {macro.name}
                      </h3>
                      {macro.description && (
                        <p className="text-xs text-slate-500">{macro.description}</p>
                      )}
                    </div>
                    {isDraft && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setTrendModal({
                              open: true,
                              editing: null,
                              macroId: macro.id,
                              name: '',
                              shortName: '',
                              description: '',
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Tendencia
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setMacroModal({
                              open: true,
                              editing: macro,
                              name: macro.name,
                              description: macro.description ?? '',
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMacro(macro.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="divide-y divide-slate-100 border-t border-slate-200">
                    {macro.roundTrends.map((trend) => (
                      <div
                        key={trend.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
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
                          </div>
                          {trend.description && (
                            <p className="text-xs text-slate-500">
                              {trend.description}
                            </p>
                          )}
                        </div>

                        {isDraft && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setTrendModal({
                                  open: true,
                                  editing: trend,
                                  macroId: macro.id,
                                  name: trend.name,
                                  shortName: trend.shortName ?? '',
                                  description: trend.description ?? '',
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                              <Edit2 className="h-3 w-3" />
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTrend(trend.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2 py-1 text-xs text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Experts */}
      {activeTab === 'experts' && (
        <div className="space-y-6">
          {!isClosed && (
            <form
              onSubmit={handleAddExpert}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
            >
            <h3 className="text-sm font-semibold text-slate-900">
              Agregar experto invitado
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <input
                type="text"
                required
                value={expFullName}
                onChange={(e) => setExpFullName(e.target.value)}
                placeholder="Nombre completo *"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
              <input
                type="email"
                required
                value={expEmail}
                onChange={(e) => setExpEmail(e.target.value)}
                placeholder="Correo electrónico *"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
              <select
                value={expSector}
                onChange={(e) => setExpSector(e.target.value as ExpertSector)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              >
                {SECTORS.map((s) => (
                  <option key={s.value} value={s.value}>
                    Sector: {s.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={expPosition}
                onChange={(e) => setExpPosition(e.target.value)}
                placeholder="Cargo (opcional)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
              <input
                type="text"
                value={expExperience}
                onChange={(e) => setExpExperience(e.target.value)}
                placeholder="Experiencia (opcional)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={addingExpert}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                {addingExpert ? 'Agregando...' : 'Agregar experto'}
              </button>
            </div>
          </form>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSectorFilter('')}
                className={`rounded-full px-3 py-1 text-xs font-medium cursor-pointer ${
                  sectorFilter === ''
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Todos ({round.invitations.length})
              </button>
              {SECTORS.map((s) => {
                const count = round.invitations.filter(
                  (i) => i.sector === s.value,
                ).length;
                return (
                  <button
                    key={s.value}
                    type="button"
                    onClick={() => setSectorFilter(s.value)}
                    className={`rounded-full px-3 py-1 text-xs font-medium cursor-pointer ${
                      sectorFilter === s.value
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {s.label} ({count})
                  </button>
                );
              })}
            </div>

            {!isClosed && (
              <button
                type="button"
                disabled={sendingInvites || round.invitations.length === 0}
                onClick={() => handleSendInvitations()}
                className="inline-flex items-center gap-2 rounded-lg border border-emerald-600 bg-white px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-4 w-4" />
                {sendingInvites ? 'Enviando...' : 'Enviar invitaciones por correo'}
              </button>
            )}
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Experto</th>
                    <th className="px-4 py-3">Sector</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3">Correo</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredInvitations.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                        No hay expertos en esta vista.
                      </td>
                    </tr>
                  ) : (
                    filteredInvitations.map((inv) => {
                      const invBadge = INV_STATUS_BADGE[inv.status];
                      return (
                        <tr key={inv.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-900">{inv.fullName}</p>
                            <p className="text-xs text-slate-500">
                              {inv.email}
                              {inv.position ? ` · ${inv.position}` : ''}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-xs font-medium text-slate-700">
                            {SECTOR_LABEL[inv.sector]}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${invBadge.classes}`}
                            >
                              {invBadge.label}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-500">
                            {inv.emailSentAt
                              ? `Enviado ${new Date(inv.emailSentAt).toLocaleDateString('es-CO')}`
                              : 'Sin enviar'}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleCopyLink(inv)}
                                title="Copiar enlace único"
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                              >
                                {copiedId === inv.id ? (
                                  <>
                                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                                    Copiado
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3.5 w-3.5" />
                                    Enlace
                                  </>
                                )}
                              </button>
                              {inv.status !== 'COMPLETED' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleSendInvitations(inv.id)}
                                    title="Reenviar correo"
                                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-700 hover:bg-slate-100 cursor-pointer"
                                  >
                                    <Mail className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteExpert(inv.id)}
                                    title="Eliminar invitación"
                                    className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2 py-1 text-xs text-red-600 hover:bg-red-50 cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Settings */}
      {activeTab === 'settings' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleSaveSettings}
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-6"
          >
            <h3 className="text-base font-semibold text-slate-900">
              Datos de la ronda
            </h3>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Título
              </label>
              <input
                type="text"
                required
                disabled={isClosed}
                value={cfgTitle}
                onChange={(e) => setCfgTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Objetivo
              </label>
              <textarea
                rows={3}
                disabled={isClosed}
                value={cfgObjective}
                onChange={(e) => setCfgObjective(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Fecha inicio
                </label>
                <DateTimePicker
                  required
                  disabled={isClosed}
                  value={cfgStart}
                  onChange={setCfgStart}
                  rangeStart={cfgStart}
                  rangeEnd={cfgEnd}
                  minDate={new Date().toISOString()}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Fecha cierre
                </label>
                <DateTimePicker
                  required
                  disabled={isClosed}
                  value={cfgEnd}
                  onChange={setCfgEnd}
                  rangeStart={cfgStart}
                  rangeEnd={cfgEnd}
                  minDate={cfgStart || new Date().toISOString()}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingCfg || round.status === 'CLOSED'}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              {savingCfg ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </form>

          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="text-base font-semibold text-slate-900">
              Ciclo de vida de la ronda
            </h3>
            <p className="text-sm text-slate-600">
              Estado actual: <strong>{badge.label}</strong>
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              {round.status === 'DRAFT' && (
                <button
                  type="button"
                  onClick={() => handleChangeStatus('ACTIVE')}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  Activar ronda
                </button>
              )}
              {round.status === 'ACTIVE' && (
                <button
                  type="button"
                  onClick={() => handleChangeStatus('CLOSED')}
                  className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 cursor-pointer"
                >
                  Cerrar ronda
                </button>
              )}
              {round.status === 'CLOSED' && (
                <div className="space-y-3">
                  <p className="text-sm text-slate-500">
                    Esta ronda está cerrada. No se puede editar ni recibir respuestas
                    de expertos hasta que sea reabierta.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleChangeStatus('ACTIVE')}
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    Reabrir ronda
                  </button>
                </div>
              )}
            </div>

            <div className="mt-6 border-t border-slate-200 pt-5">
              <h4 className="text-sm font-semibold text-red-700">Zona de peligro</h4>
              <p className="mt-1 text-xs text-slate-500">
                Eliminar esta ronda borrará permanentemente su instrumento, expertos
                invitados y respuestas.
              </p>
              <button
                type="button"
                onClick={handleDeleteRound}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                Eliminar ronda
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MacroTrend Modal */}
      {macroModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {macroModal.editing ? 'Editar macrotendencia' : 'Nueva macrotendencia'}
              </h2>
              <button
                type="button"
                onClick={() =>
                  setMacroModal({ open: false, editing: null, name: '', description: '' })
                }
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
                  value={macroModal.name}
                  onChange={(e) =>
                    setMacroModal((p) => ({ ...p, name: e.target.value }))
                  }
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
                  value={macroModal.description}
                  onChange={(e) =>
                    setMacroModal((p) => ({ ...p, description: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setMacroModal({
                      open: false,
                      editing: null,
                      name: '',
                      description: '',
                    })
                  }
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Trend Modal */}
      {trendModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {trendModal.editing ? 'Editar tendencia' : 'Nueva tendencia'}
              </h2>
              <button
                type="button"
                onClick={() =>
                  setTrendModal((p) => ({ ...p, open: false }))
                }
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
                  value={trendModal.name}
                  onChange={(e) =>
                    setTrendModal((p) => ({ ...p, name: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Nombre corto *
                </label>
                <input
                  type="text"
                  required
                  value={trendModal.shortName}
                  onChange={(e) =>
                    setTrendModal((p) => ({ ...p, shortName: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Descripción (opcional)
                </label>
                <textarea
                  rows={3}
                  value={trendModal.description}
                  onChange={(e) =>
                    setTrendModal((p) => ({ ...p, description: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setTrendModal((p) => ({ ...p, open: false }))
                  }
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
