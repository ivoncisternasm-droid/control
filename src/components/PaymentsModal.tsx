import React, { useEffect, useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import type { Payment, PaymentFormValues, PaymentMethod, Project } from '../types/finance';
import { PAYMENT_METHODS, SCHEMA_LIMITS } from '../types/finance';
import {
  formatCLP,
  formatDateCL,
  formatNumberCL,
  getTodayISO,
  isClosedStatus,
  parseCLPInput,
} from '../utils/chileanFinance';

interface PaymentsModalProps {
  project: Project | null;
  payments: Payment[];
  loadingPayments: boolean;
  canMutate: boolean;
  onClose: () => void;
  onAddPayment: (project: Project, values: PaymentFormValues) => Promise<void>;
  onDeletePayment: (project: Project, payment: Payment) => Promise<void>;
}

export const PaymentsModal: React.FC<PaymentsModalProps> = ({
  project,
  payments,
  loadingPayments,
  canMutate,
  onClose,
  onAddPayment,
  onDeletePayment,
}) => {
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(getTodayISO());
  const [method, setMethod] = useState<PaymentMethod>('Transferencia');
  const [note, setNote] = useState('');
  const [confirmOverpay, setConfirmOverpay] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!project) return;
    setAmount(project.balance > 0 ? project.balance : 0);
    setDate(getTodayISO());
    setMethod('Transferencia');
    setNote('');
    setConfirmOverpay(false);
    setConfirmDeleteId(null);
    setError(null);
  }, [project]);

  if (!project) return null;

  const isClosed = isClosedStatus(project.status);
  const projectedBalance = project.balance - amount;
  const wouldOverpay = amount > 0 && projectedBalance < 0;
  const progressPct =
    project.grossAmount > 0
      ? Math.min(100, Math.round((project.totalPaid / project.grossAmount) * 100))
      : 0;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (amount <= 0) {
      setError('Ingresa un monto de abono mayor a $0.');
      return;
    }
    if (wouldOverpay && !confirmOverpay) {
      setError(
        `Este abono deja un saldo negativo de ${formatCLP(projectedBalance)}. Marca la casilla de confirmación si deseas continuar.`
      );
      return;
    }
    setSaving(true);
    try {
      await onAddPayment(project, {
        amount,
        date,
        method,
        note: note.trim(),
      });
      setAmount(0);
      setNote('');
      setConfirmOverpay(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No fue posible registrar el abono.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (payment: Payment) => {
    setError(null);
    setDeletingId(payment.id);
    try {
      await onDeletePayment(project, payment);
      setConfirmDeleteId(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No fue posible eliminar el abono.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  const sortedPayments = [...payments].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payments-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-5 sm:px-6 pt-3 pb-4">
          <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 id="payments-modal-title" className="text-lg font-bold text-slate-900 truncate">
                {project.institution}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {project.name ? `${project.name} · ` : ''}
                Inicio {formatDateCL(project.startDate)} · Estado: {project.status}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar abonos"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-6">
          {/* Resumen financiero del proyecto */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <p className="text-[11px] text-slate-500">Valor Bruto</p>
                <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-900">
                  {formatCLP(project.grossAmount)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <p className="text-[11px] text-slate-500">Total Abonado</p>
                <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-emerald-700">
                  {formatCLP(project.totalPaid)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <p className="text-[11px] text-slate-500">Saldo Pendiente</p>
                <p
                  className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${
                    project.balance === 0
                      ? 'text-emerald-700'
                      : project.balance < 0
                        ? 'text-red-700'
                        : 'text-amber-700'
                  }`}
                >
                  {formatCLP(project.balance)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <p className="text-[11px] text-slate-500">Ganancia Neta</p>
                <p
                  className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${
                    project.profit >= 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {formatCLP(project.profit)}
                </p>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs text-slate-600 mb-1.5">
                <span>Progreso de recaudación</span>
                <span className="font-mono font-semibold tabular-nums">{progressPct}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-teal-600 transition-transform duration-300 origin-left"
                  style={{ transform: `scaleX(${progressPct / 100})` }}
                />
              </div>
              <p className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
                Neto {formatCLP(project.netAmount)} · IVA {formatCLP(project.ivaAmount)} · Inversión {formatCLP(project.investment)}
              </p>
            </div>
          </div>

          {/* Formulario nuevo abono */}
          {canMutate ? (
            <form onSubmit={handleAdd} className="space-y-4 border-t border-slate-200 pt-5">
              <h3 className="text-sm font-bold text-slate-900">Registrar nuevo abono</h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label htmlFor="pay-amount" className="block text-xs font-medium text-slate-700 mb-1">
                    Monto (CLP)
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500">
                      $
                    </span>
                    <input
                      id="pay-amount"
                      type="text"
                      inputMode="numeric"
                      value={amount > 0 ? formatNumberCL(amount) : ''}
                      onChange={(e) => {
                        setAmount(parseCLPInput(e.target.value));
                        setConfirmOverpay(false);
                      }}
                      placeholder="500.000"
                      className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pl-7 pr-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="pay-date" className="block text-xs font-medium text-slate-700 mb-1">
                    Fecha
                  </label>
                  <input
                    id="pay-date"
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>

                <div>
                  <label htmlFor="pay-method" className="block text-xs font-medium text-slate-700 mb-1">
                    Medio de pago
                  </label>
                  <select
                    id="pay-method"
                    value={method}
                    onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="pay-note" className="block text-xs font-medium text-slate-700 mb-1">
                  Nota o referencia <span className="text-slate-400 font-normal">(opcional)</span>
                </label>
                <input
                  id="pay-note"
                  type="text"
                  maxLength={SCHEMA_LIMITS.NOTE_MAX}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ej: Transferencia banco Estado, factura #142"
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              {amount > 0 && !wouldOverpay && (
                <p className="text-xs text-slate-600">
                  Saldo después del abono:{' '}
                  <span className="font-mono font-semibold tabular-nums text-slate-900">
                    {formatCLP(projectedBalance)}
                  </span>
                  {projectedBalance === 0 && (
                    <span className="text-emerald-700 font-medium">
                      {' '}· El proyecto pasará automáticamente a Pagado.
                    </span>
                  )}
                </p>
              )}

              {wouldOverpay && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 space-y-2">
                  <p className="flex items-start gap-2 text-xs font-medium text-amber-900">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
                    <span>
                      Advertencia: Este abono supera el saldo pendiente ({formatCLP(project.balance)}) y dejaría el saldo en{' '}
                      <strong className="font-mono tabular-nums">{formatCLP(projectedBalance)}</strong>.
                    </span>
                  </p>
                  <label className="flex items-center gap-2 text-xs text-amber-900 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={confirmOverpay}
                      onChange={(e) => setConfirmOverpay(e.target.checked)}
                      className="h-4 w-4 rounded border-amber-400 text-amber-700 focus:ring-amber-600"
                    />
                    <span>Confirmo que deseo registrar este monto sobre el saldo pendiente.</span>
                  </label>
                </div>
              )}

              {error && (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={saving || amount <= 0 || (wouldOverpay && !confirmOverpay)}
                className="min-h-[46px] w-full sm:w-auto rounded-xl bg-teal-700 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-50"
              >
                {saving ? 'Registrando abono...' : 'Registrar abono'}
              </button>
            </form>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
              {isClosed
                ? 'Este proyecto está cerrado (Pagado / Completado). Solo un Administrador puede modificar sus abonos.'
                : 'No tienes permisos para modificar los abonos de este proyecto.'}
            </div>
          )}

          {/* Historial de abonos */}
          <div className="border-t border-slate-200 pt-5">
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              Historial de abonos ({sortedPayments.length})
            </h3>

            {loadingPayments ? (
              <div className="space-y-2.5">
                <div className="h-14 rounded-xl bg-slate-100 animate-pulse" />
                <div className="h-14 rounded-xl bg-slate-100 animate-pulse" />
              </div>
            ) : sortedPayments.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
                Aún no hay abonos registrados para este proyecto.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {sortedPayments.map((pay) => (
                  <li
                    key={pay.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 bg-white hover:bg-slate-50 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                        {formatCLP(pay.amount)}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 truncate">
                        {formatDateCL(pay.date)} · {pay.method}
                        {pay.note ? ` · ${pay.note}` : ''}
                      </p>
                    </div>

                    {canMutate && (
                      <div className="shrink-0 flex items-center gap-1.5">
                        {confirmDeleteId === pay.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleDelete(pay)}
                              disabled={deletingId === pay.id}
                              className="min-h-[36px] rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                            >
                              {deletingId === pay.id ? '...' : 'Confirmar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[36px] rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                              No
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(pay.id)}
                            aria-label="Eliminar abono"
                            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-red-50 hover:text-red-700 transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
