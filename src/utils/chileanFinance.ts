import type { Payment, Project, ProjectStatus } from '../types/finance';
import { SCHEMA_LIMITS } from '../types/finance';

const IVA_FACTOR = 1.19;

const clpFormatter = new Intl.NumberFormat('es-CL', {
  style: 'currency',
  currency: 'CLP',
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

const integerFormatter = new Intl.NumberFormat('es-CL', {
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

export function formatCLP(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return clpFormatter.format(safe);
}

export function formatNumberCL(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return integerFormatter.format(safe);
}

export function parseCLPInput(raw: string): number {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return 0;
  const parsed = Number.parseInt(digits, 10);
  if (!Number.isFinite(parsed)) return 0;
  return Math.min(Math.max(0, parsed), SCHEMA_LIMITS.AMOUNT_MAX);
}

export function formatDateCL(isoDate: string): string {
  if (!isoDate || !SCHEMA_LIMITS.DATE_PATTERN.test(isoDate)) return isoDate || '—';
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Cálculos oficiales tributarios Chile (IVA 19% incluido en valor bruto)
 * Neto = redondeo(Bruto / 1.19)
 * IVA = Bruto - Neto
 * Ganancia = Neto - Inversión
 */
export function calculateChileanTotals(grossAmount: number, investment: number) {
  const gross = Math.max(0, Math.round(grossAmount || 0));
  const inv = Math.max(0, Math.round(investment || 0));
  const net = Math.round(gross / IVA_FACTOR);
  const iva = gross - net;
  const profit = net - inv;
  const marginPct = net > 0 ? Math.round((profit / net) * 100) : 0;

  return {
    grossAmount: gross,
    netAmount: net,
    ivaAmount: iva,
    investment: inv,
    profit,
    marginPct,
  };
}

/**
 * Determina el estado automático del proyecto al registrar o eliminar abonos
 */
export function resolveAutoStatus(
  currentStatus: ProjectStatus,
  grossAmount: number,
  totalPaid: number
): ProjectStatus {
  if (totalPaid >= grossAmount && grossAmount > 0) {
    return 'Pagado';
  }
  if (totalPaid > 0) {
    return 'Pagado parcial';
  }
  if (currentStatus === 'Pagado' || currentStatus === 'Pagado parcial') {
    return 'Pendiente';
  }
  return currentStatus;
}

export function isClosedStatus(status: ProjectStatus): boolean {
  return status === 'Pagado' || status === 'Completado';
}

export function generateSafeId(prefix = 'id'): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12) || 'id';
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/[^a-zA-Z0-9]/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return `${cleanPrefix}_${rand}`;
}

export function exportProjectsToCSV(projects: Project[]): void {
  const headers = [
    'Institución / Cliente',
    'Proyecto / Descripción',
    'Fecha Inicio',
    'Estado',
    'Valor Bruto (CLP)',
    'Valor Neto (CLP)',
    'IVA 19% (CLP)',
    'Inversión (CLP)',
    'Ganancia Neta (CLP)',
    'Total Abonado (CLP)',
    'Saldo Pendiente (CLP)',
    'Cantidad Abonos',
  ];

  const escapeCell = (value: string | number) => {
    const str = String(value ?? '');
    if (/[;"\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = projects.map((p) =>
    [
      p.institution,
      p.name,
      p.startDate,
      p.status,
      p.grossAmount,
      p.netAmount,
      p.ivaAmount,
      p.investment,
      p.profit,
      p.totalPaid,
      p.balance,
      p.paymentCount,
    ]
      .map(escapeCell)
      .join(';')
  );

  // BOM UTF-8 para compatibilidad total con Excel en español (Chile)
  const csvContent = `\uFEFF${headers.join(';')}\r\n${rows.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `cajapro-proyectos-${getTodayISO()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function buildSampleDemoData(ownerId: string): {
  projects: Project[];
  payments: Payment[];
} {
  const p1Calc = calculateChileanTotals(4_760_000, 1_850_000);
  const p2Calc = calculateChileanTotals(2_380_000, 1_120_000);
  const p3Calc = calculateChileanTotals(1_785_000, 640_000);
  const p4Calc = calculateChileanTotals(1_190_000, 1_180_000);
  const p5Calc = calculateChileanTotals(3_570_000, 1_450_000);

  const projects: Project[] = [
    {
      id: 'demo_proj_munisantiago',
      ownerId,
      institution: 'Ilustre Municipalidad de Providencia',
      name: 'Mantención eléctrica centro cultural',
      startDate: '2026-10-12',
      ...p1Calc,
      totalPaid: 2_380_000,
      balance: p1Calc.grossAmount - 2_380_000,
      paymentCount: 2,
      status: 'Pagado parcial',
    },
    {
      id: 'demo_proj_clinicaandes',
      ownerId,
      institution: 'Clínica Los Andes SpA',
      name: 'Implementación red de datos piso 3',
      startDate: '2026-09-20',
      ...p2Calc,
      totalPaid: 2_380_000,
      balance: 0,
      paymentCount: 2,
      status: 'Pagado',
    },
    {
      id: 'demo_proj_colegiovalpo',
      ownerId,
      institution: 'Colegio San Ignacio Valparaíso',
      name: 'Renovación luminarias LED patio',
      startDate: '2026-11-04',
      ...p3Calc,
      totalPaid: 0,
      balance: p3Calc.grossAmount,
      paymentCount: 0,
      status: 'En ejecución',
    },
    {
      id: 'demo_proj_constructora',
      ownerId,
      institution: 'Constructora Cordillera Ltda.',
      name: 'Auditoría técnica de faena norte',
      startDate: '2026-11-18',
      ...p4Calc,
      totalPaid: 0,
      balance: p4Calc.grossAmount,
      paymentCount: 0,
      status: 'Pendiente',
    },
    {
      id: 'demo_proj_universidad',
      ownerId,
      institution: 'Universidad Técnica del Sur',
      name: 'Habilitación laboratorio de robótica',
      startDate: '2026-08-28',
      ...p5Calc,
      totalPaid: 3_570_000,
      balance: 0,
      paymentCount: 3,
      status: 'Completado',
    },
  ];

  const payments: Payment[] = [
    {
      id: 'demo_pay_1',
      projectId: 'demo_proj_munisantiago',
      ownerId,
      amount: 1_500_000,
      date: '2026-10-15',
      method: 'Transferencia',
      note: 'Anticipo inicial 30% OC-4510',
    },
    {
      id: 'demo_pay_2',
      projectId: 'demo_proj_munisantiago',
      ownerId,
      amount: 880_000,
      date: '2026-11-08',
      method: 'Transferencia',
      note: 'Estado de pago N°1 aprobado',
    },
    {
      id: 'demo_pay_3',
      projectId: 'demo_proj_clinicaandes',
      ownerId,
      amount: 1_190_000,
      date: '2026-09-25',
      method: 'Transferencia',
      note: 'Anticipo factura electrónica 128',
    },
    {
      id: 'demo_pay_4',
      projectId: 'demo_proj_clinicaandes',
      ownerId,
      amount: 1_190_000,
      date: '2026-10-22',
      method: 'Cheque',
      note: 'Saldo final contra recepción conforme',
    },
    {
      id: 'demo_pay_5',
      projectId: 'demo_proj_universidad',
      ownerId,
      amount: 1_200_000,
      date: '2026-09-02',
      method: 'Transferencia',
      note: 'Cuota 1 materiales',
    },
    {
      id: 'demo_pay_6',
      projectId: 'demo_proj_universidad',
      ownerId,
      amount: 1_200_000,
      date: '2026-09-29',
      method: 'Transferencia',
      note: 'Cuota 2 avance 70%',
    },
    {
      id: 'demo_pay_7',
      projectId: 'demo_proj_universidad',
      ownerId,
      amount: 1_170_000,
      date: '2026-10-18',
      method: 'Webpay',
      note: 'Cierre y entrega final',
    },
  ];

  return { projects, payments };
}
