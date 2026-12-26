import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Project, ProjectFormValues, ProjectStatus } from '../types/finance';
import { PROJECT_STATUSES, SCHEMA_LIMITS } from '../types/finance';
import {
  calculateChileanTotals,
  formatCLP,
  formatNumberCL,
  getTodayISO,
  parseCLPInput,
} from '../utils/chileanFinance';

interface ProjectFormModalProps {
  isOpen: boolean;
  editingProject: Project | null;
  canEditClosedStatus: boolean;
  onClose: () => void;
  onSubmit: (values: ProjectFormValues) => Promise<void>;
}

export const ProjectFormModal: React.FC<ProjectFormModalProps> = ({
  isOpen,
  editingProject,
  canEditClosedStatus,
  onClose,
  onSubmit,
}) => {
  const [institution, setInstitution] = useState('');
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState(getTodayISO());
  const [grossAmount, setGrossAmount] = useState(0);
  const [investment, setInvestment] = useState(0);
  const [status, setStatus] = useState<ProjectStatus>('Pendiente');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingProject) {
      setInstitution(editingProject.institution);
      setName(editingProject.name);
      setStartDate(editingProject.startDate);
      setGrossAmount(editingProject.grossAmount);
      setInvestment(editingProject.investment);
      setStatus(editingProject.status);
    } else {
      setInstitution('');
      setName('');
      setStartDate(getTodayISO());
      setGrossAmount(0);
      setInvestment(0);
      setStatus('Pendiente');
    }
    setError(null);
  }, [isOpen, editingProject]);

  if (!isOpen) return null;

  const calc = calculateChileanTotals(grossAmount, investment);
  const isPositiveProfit = calc.profit >= 0;

  const availableStatuses = canEditClosedStatus
    ? PROJECT_STATUSES
    : PROJECT_STATUSES.filter((s) => s !== 'Pagado' && s !== 'Completado');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedInstitution = institution.trim();
    if (trimmedInstitution.length < SCHEMA_LIMITS.INSTITUTION_MIN) {
      setError('Ingresa el nombre de la institución o cliente (mínimo 2 caracteres).');
      return;
    }
    if (!SCHEMA_LIMITS.DATE_PATTERN.test(startDate)) {
      setError('Selecciona una fecha de inicio válida.');
      return;
    }
    if (grossAmount <= 0) {
      setError('El Valor Total Bruto debe ser mayor a $0.');
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        institution: trimmedInstitution,
        name: name.trim(),
        startDate,
        grossAmount: calc.grossAmount,
        investment: calc.investment,
        status,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No fue posible guardar el proyecto.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-5 sm:px-6 pt-3 pb-4">
          <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />
          <div className="flex items-center justify-between gap-4">
            <h2 id="project-modal-title" className="text-lg font-bold text-slate-900">
              {editingProject ? 'Editar proyecto' : 'Nuevo proyecto'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar formulario"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
          <div>
            <label htmlFor="proj-institution" className="block text-sm font-medium text-slate-700 mb-1.5">
              Institución o cliente <span className="text-red-600">*</span>
            </label>
            <input
              id="proj-institution"
              type="text"
              required
              maxLength={SCHEMA_LIMITS.INSTITUTION_MAX}
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="Ej: Municipalidad de Santiago"
              className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label htmlFor="proj-name" className="block text-sm font-medium text-slate-700 mb-1.5">
              Nombre o descripción breve <span className="text-slate-400 font-normal">(opcional)</span>
            </label>
            <input
              id="proj-name"
              type="text"
              maxLength={SCHEMA_LIMITS.PROJECT_NAME_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Renovación luminarias LED"
              className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="proj-date" className="block text-sm font-medium text-slate-700 mb-1.5">
                Fecha de inicio
              </label>
              <input
                id="proj-date"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label htmlFor="proj-status" className="block text-sm font-medium text-slate-700 mb-1.5">
                Estado del proyecto
              </label>
              <select
                id="proj-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              >
                {availableStatuses.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
                {!availableStatuses.includes(status) && (
                  <option value={status}>{status}</option>
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="proj-gross" className="block text-sm font-medium text-slate-700 mb-1.5">
                Valor total bruto (CLP) <span className="text-red-600">*</span>
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-500">
                  $
                </span>
                <input
                  id="proj-gross"
                  type="text"
                  inputMode="numeric"
                  required
                  value={grossAmount > 0 ? formatNumberCL(grossAmount) : ''}
                  onChange={(e) => setGrossAmount(parseCLPInput(e.target.value))}
                  placeholder="1.190.000"
                  className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white pl-8 pr-3.5 py-2.5 font-mono text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="proj-investment" className="block text-sm font-medium text-slate-700 mb-1.5">
                Inversión del proyecto (CLP)
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-500">
                  $
                </span>
                <input
                  id="proj-investment"
                  type="text"
                  inputMode="numeric"
                  value={investment > 0 ? formatNumberCL(investment) : ''}
                  onChange={(e) => setInvestment(parseCLPInput(e.target.value))}
                  placeholder="500.000"
                  className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white pl-8 pr-3.5 py-2.5 font-mono text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>
            </div>
          </div>

          {/* Desglose tributario en tiempo real (Chile IVA 19%) */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Desglose automático</span>
              <span>IVA Chile 19% incluido</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
              <div>
                <p className="text-xs text-slate-500">Neto (Bruto / 1,19)</p>
                <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
                  {formatCLP(calc.netAmount)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">IVA (19%)</p>
                <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
                  {formatCLP(calc.ivaAmount)}
                </p>
              </div>
              <div className="col-span-2 sm:col-span-1 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200">
                <p className="text-xs text-slate-500">Ganancia (Neto - Inversión)</p>
                <p
                  className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${
                    isPositiveProfit ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {formatCLP(calc.profit)}
                </p>
                <p
                  className={`text-[11px] font-medium ${
                    isPositiveProfit ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {isPositiveProfit ? 'Positiva' : 'Negativa'}
                  {calc.netAmount > 0 ? ` · Margen ${calc.marginPct}%` : ''}
                </p>
              </div>
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[48px] rounded-xl bg-teal-700 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
            >
              {saving
                ? 'Guardando...'
                : editingProject
                  ? 'Guardar cambios'
                  : 'Guardar proyecto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
