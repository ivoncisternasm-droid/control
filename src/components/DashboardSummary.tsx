import React, { useMemo } from 'react';
import type { Project, ProjectStatus } from '../types/finance';
import { formatCLP } from '../utils/chileanFinance';

interface DashboardSummaryProps {
  projects: Project[];
  loading: boolean;
}

export const DashboardSummary: React.FC<DashboardSummaryProps> = ({
  projects,
  loading,
}) => {
  const stats = useMemo(() => {
    let gross = 0;
    let net = 0;
    let iva = 0;
    let paid = 0;
    let balance = 0;
    let investment = 0;
    let profit = 0;

    const statusCounts: Record<ProjectStatus, number> = {
      Pendiente: 0,
      'En ejecución': 0,
      'Pagado parcial': 0,
      Completado: 0,
      Pagado: 0,
    };

    for (const p of projects) {
      gross += p.grossAmount;
      net += p.netAmount;
      iva += p.ivaAmount;
      paid += p.totalPaid;
      balance += p.balance;
      investment += p.investment;
      profit += p.profit;
      statusCounts[p.status] = (statusCounts[p.status] || 0) + 1;
    }

    const collectionPct = gross > 0 ? Math.min(100, Math.round((paid / gross) * 100)) : 0;
    const marginPct = net > 0 ? Math.round((profit / net) * 100) : 0;

    return {
      gross,
      net,
      iva,
      paid,
      balance,
      investment,
      profit,
      collectionPct,
      marginPct,
      statusCounts,
    };
  }, [projects]);

  if (loading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[1, 2, 3, 4, 5, 6, 7].map((i) => (
          <div
            key={i}
            className="h-24 rounded-2xl border border-slate-200 bg-white animate-pulse"
          />
        ))}
      </div>
    );
  }

  return (
    <section aria-label="Resumen financiero general" className="space-y-4">
      {/* Dos indicadores principales de mayor jerarquía */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            Total Bruto Contratado
          </p>
          <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-slate-900">
            {formatCLP(stats.gross)}
          </p>
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs text-slate-600 mb-1.5">
              <span>Avance de cobranza</span>
              <span className="font-mono font-semibold tabular-nums text-teal-700">
                {stats.collectionPct}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-teal-600 transition-transform duration-300 origin-left"
                style={{ transform: `scaleX(${stats.collectionPct / 100})` }}
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Ganancia Neta Acumulada
            </p>
            <p
              className={`mt-1.5 font-mono text-2xl sm:text-3xl font-bold tracking-tight tabular-nums ${
                stats.profit >= 0 ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {formatCLP(stats.profit)}
            </p>
          </div>
          <p className="mt-4 text-xs text-slate-600">
            {stats.profit >= 0 ? 'Resultado positivo' : 'Resultado negativo'}
            {' · '}
            Margen sobre neto:{' '}
            <span className="font-mono font-semibold tabular-nums">
              {stats.marginPct}%
            </span>
          </p>
        </div>
      </div>

      {/* Resto de los 7 KPI solicitados */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Total Neto</p>
          <p className="mt-1 font-mono text-base sm:text-lg font-bold tabular-nums text-slate-900">
            {formatCLP(stats.net)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Total IVA (19%)</p>
          <p className="mt-1 font-mono text-base sm:text-lg font-bold tabular-nums text-slate-900">
            {formatCLP(stats.iva)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Total Recaudado</p>
          <p className="mt-1 font-mono text-base sm:text-lg font-bold tabular-nums text-emerald-700">
            {formatCLP(stats.paid)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Saldo por Cobrar</p>
          <p
            className={`mt-1 font-mono text-base sm:text-lg font-bold tabular-nums ${
              stats.balance === 0
                ? 'text-emerald-700'
                : stats.balance < 0
                  ? 'text-red-700'
                  : 'text-amber-700'
            }`}
          >
            {formatCLP(stats.balance)}
          </p>
        </div>

        <div className="col-span-2 lg:col-span-1 rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Inversión Total</p>
          <p className="mt-1 font-mono text-base sm:text-lg font-bold tabular-nums text-slate-900">
            {formatCLP(stats.investment)}
          </p>
        </div>
      </div>

      {/* Resumen limpio por estado */}
      {projects.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 px-1">
          <span>
            Pendientes:{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {stats.statusCounts.Pendiente}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            En ejecución:{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {stats.statusCounts['En ejecución']}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Pagado parcial:{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {stats.statusCounts['Pagado parcial']}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Pagados / Completados:{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {stats.statusCounts.Pagado + stats.statusCounts.Completado}
            </strong>
          </span>
        </div>
      )}
    </section>
  );
};
