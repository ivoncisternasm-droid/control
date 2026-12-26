import React, { useMemo, useState } from 'react';
import {
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import type { Project, ProjectStatus } from '../types/finance';
import {
  exportProjectsToCSV,
  formatCLP,
  formatDateCL,
  isClosedStatus,
} from '../utils/chileanFinance';

type StatusFilter = 'Todos' | ProjectStatus;

const FILTER_OPTIONS: StatusFilter[] = [
  'Todos',
  'Pendiente',
  'En ejecución',
  'Pagado parcial',
  'Completado',
  'Pagado',
];

function getStatusTextClass(status: ProjectStatus): string {
  switch (status) {
    case 'Pagado':
    case 'Completado':
      return 'text-emerald-700';
    case 'Pagado parcial':
      return 'text-amber-700';
    case 'En ejecución':
      return 'text-teal-700';
    default:
      return 'text-slate-600';
  }
}

interface ProjectsSectionProps {
  projects: Project[];
  loading: boolean;
  isAdmin: boolean;
  currentUid: string;
  onCreateProject: () => void;
  onEditProject: (project: Project) => void;
  onDeleteProject: (project: Project) => Promise<void>;
  onOpenPayments: (project: Project) => void;
}

export const ProjectsSection: React.FC<ProjectsSectionProps> = ({
  projects,
  loading,
  isAdmin,
  currentUid,
  onCreateProject,
  onEditProject,
  onDeleteProject,
  onOpenPayments,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('Todos');
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects
      .filter((p) => {
        if (statusFilter !== 'Todos' && p.status !== statusFilter) return false;
        if (!q) return true;
        return (
          p.institution.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          p.status.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.startDate.localeCompare(a.startDate));
  }, [projects, search, statusFilter]);

  const canModifyProject = (p: Project) =>
    isAdmin || (p.ownerId === currentUid && !isClosedStatus(p.status));

  const handleConfirmDelete = async () => {
    if (!projectToDelete) return;
    setDeleting(true);
    try {
      await onDeleteProject(projectToDelete);
      setProjectToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section aria-label="Gestión de proyectos" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Proyectos</h2>
          <p className="text-xs text-slate-500">
            {filtered.length} de {projects.length}{' '}
            {projects.length === 1 ? 'proyecto' : 'proyectos'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportProjectsToCSV(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Exportar CSV</span>
          </button>

          <button
            type="button"
            onClick={onCreateProject}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Nuevo proyecto</span>
          </button>
        </div>
      </div>

      {/* Buscador y filtros por estado */}
      <div className="space-y-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por institución, cliente o proyecto..."
            aria-label="Buscar proyectos"
            className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white pl-10 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div
          className="flex items-center gap-1 overflow-x-auto pb-1 no-scrollbar"
          role="tablist"
          aria-label="Filtrar por estado"
        >
          <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1">
            {FILTER_OPTIONS.map((option) => {
              const active = statusFilter === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(option)}
                  className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {option}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Estados: carga, vacío, lista móvil y tabla escritorio */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-20 rounded-2xl border border-slate-200 bg-white animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <p className="text-base font-semibold text-slate-900">
            {projects.length === 0
              ? 'Todavía no hay proyectos registrados'
              : 'No se encontraron proyectos con ese filtro'}
          </p>
          <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
            {projects.length === 0
              ? 'Agrega tu primer proyecto para calcular automáticamente neto, IVA 19%, ganancia neta y controlar abonos.'
              : 'Prueba limpiando el buscador o seleccionando otra pestaña de estado.'}
          </p>
          {projects.length === 0 && (
            <button
              type="button"
              onClick={onCreateProject}
              className="mt-5 inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Crear primer proyecto
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Vista tarjeta para móvil */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filtered.map((p) => {
              const editable = canModifyProject(p);
              const collectionPct =
                p.grossAmount > 0
                  ? Math.min(100, Math.round((p.totalPaid / p.grossAmount) * 100))
                  : 0;
              return (
                <article
                  key={p.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 leading-snug">
                        {p.institution}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500 truncate">
                        {p.name ? `${p.name} · ` : ''}
                        {formatDateCL(p.startDate)}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-semibold whitespace-nowrap shrink-0 ${getStatusTextClass(
                        p.status
                      )}`}
                    >
                      {p.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-2 border-t border-slate-100 text-xs">
                    <div>
                      <p className="text-slate-500">Valor Bruto</p>
                      <p className="font-mono font-semibold tabular-nums text-slate-900">
                        {formatCLP(p.grossAmount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Neto (sin IVA)</p>
                      <p className="font-mono font-semibold tabular-nums text-slate-800">
                        {formatCLP(p.netAmount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">IVA (19%)</p>
                      <p className="font-mono font-semibold tabular-nums text-slate-700">
                        {formatCLP(p.ivaAmount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Abonos ({p.paymentCount})</p>
                      <p className="font-mono font-semibold tabular-nums text-emerald-700">
                        {formatCLP(p.totalPaid)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Saldo pendiente</p>
                      <p
                        className={`font-mono font-semibold tabular-nums ${
                          p.balance === 0
                            ? 'text-emerald-700'
                            : p.balance < 0
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {formatCLP(p.balance)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Ganancia neta</p>
                      <p
                        className={`font-mono font-bold tabular-nums ${
                          p.profit >= 0 ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {formatCLP(p.profit)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end pt-1">
                    <span className="font-mono text-xs tabular-nums text-slate-500">
                      {collectionPct}% cobrado
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onOpenPayments(p)}
                      className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-50 border border-teal-200 px-3 py-2 text-xs font-semibold text-teal-800 transition hover:bg-teal-100"
                    >
                      <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Abonos</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditProject(p)}
                      disabled={!editable}
                      className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setProjectToDelete(p)}
                      disabled={!editable}
                      className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Eliminar</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Vista tabla para escritorio */}
          <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3.5">Institución / Proyecto</th>
                  <th className="px-3 py-3.5">Estado</th>
                  <th className="px-3 py-3.5 text-right">Bruto</th>
                  <th className="px-3 py-3.5 text-right">Neto</th>
                  <th className="px-3 py-3.5 text-right whitespace-nowrap">IVA (19%)</th>
                  <th className="px-3 py-3.5 text-right">Abonos</th>
                  <th className="px-3 py-3.5 text-right">Saldo</th>
                  <th className="px-3 py-3.5 text-right">Ganancia</th>
                  <th className="px-4 py-3.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((p) => {
                  const editable = canModifyProject(p);
                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="px-4 py-3.5 max-w-[260px]">
                        <p className="font-semibold text-slate-900 truncate">
                          {p.institution}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 truncate">
                          {p.name ? `${p.name} · ` : ''}
                          {formatDateCL(p.startDate)}
                        </p>
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${getStatusTextClass(
                            p.status
                          )}`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {formatCLP(p.grossAmount)}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatCLP(p.netAmount)}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatCLP(p.ivaAmount)}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                        {formatCLP(p.totalPaid)}
                      </td>
                      <td
                        className={`px-3 py-3.5 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                          p.balance === 0
                            ? 'text-emerald-700'
                            : p.balance < 0
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {formatCLP(p.balance)}
                      </td>
                      <td
                        className={`px-3 py-3.5 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                          p.profit >= 0 ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {formatCLP(p.profit)}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenPayments(p)}
                            className="min-h-[36px] inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                          >
                            <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Abonos</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditProject(p)}
                            disabled={!editable}
                            title={
                              editable
                                ? 'Editar proyecto'
                                : 'Solo un administrador puede editar proyectos cerrados'
                            }
                            aria-label={`Editar ${p.institution}`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-35"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setProjectToDelete(p)}
                            disabled={!editable}
                            title={
                              editable
                                ? 'Eliminar proyecto'
                                : 'Solo un administrador puede eliminar proyectos cerrados'
                            }
                            aria-label={`Eliminar ${p.institution}`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700 disabled:opacity-35"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Confirmación de eliminación */}
      {projectToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => !deleting && setProjectToDelete(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-slate-900">
              Eliminar proyecto
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              ¿Seguro que deseas eliminar{' '}
              <strong className="text-slate-900">
                {projectToDelete.institution}
              </strong>{' '}
              y sus {projectToDelete.paymentCount} abonos asociados? Esta acción no se puede deshacer.
            </p>
            <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setProjectToDelete(null)}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="min-h-[44px] rounded-xl bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deleting ? 'Eliminando...' : 'Sí, eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
