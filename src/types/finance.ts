export type UserRole = 'admin' | 'user';

export type ProjectStatus =
  | 'Pendiente'
  | 'En ejecución'
  | 'Pagado parcial'
  | 'Completado'
  | 'Pagado';

export type PaymentMethod =
  | 'Transferencia'
  | 'Efectivo'
  | 'Tarjeta'
  | 'Cheque'
  | 'Webpay'
  | 'Otro';

export const PROJECT_STATUSES: ProjectStatus[] = [
  'Pendiente',
  'En ejecución',
  'Pagado parcial',
  'Completado',
  'Pagado',
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'Transferencia',
  'Efectivo',
  'Tarjeta',
  'Cheque',
  'Webpay',
  'Otro',
];

/**
 * Límites y expresiones sincronizados verbatim con firebase-blueprint.json
 */
export const SCHEMA_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  ID_MAX: 128,
  EMAIL_MIN: 3,
  EMAIL_MAX: 160,
  DISPLAY_NAME_MIN: 1,
  DISPLAY_NAME_MAX: 120,
  PHOTO_URL_MAX: 500,
  INSTITUTION_MIN: 2,
  INSTITUTION_MAX: 140,
  PROJECT_NAME_MAX: 160,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  AMOUNT_MAX: 99_999_999_999,
  NOTE_MAX: 200,
} as const;

export const BOOTSTRAPPED_ADMIN_EMAIL =
  (import.meta.env.VITE_ADMIN_EMAIL as string | undefined)?.trim() ||
  'ivon.cisternas.m@gmail.com';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  role: UserRole;
  active: boolean;
  createdAt?: string | number;
  updatedAt?: string | number;
}

export interface UserInvitation {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  invitedBy: string;
  createdAt?: string | number;
  updatedAt?: string | number;
}

export interface Project {
  id: string;
  ownerId: string;
  institution: string;
  name: string;
  startDate: string;
  grossAmount: number;
  netAmount: number;
  ivaAmount: number;
  investment: number;
  profit: number;
  totalPaid: number;
  balance: number;
  paymentCount: number;
  status: ProjectStatus;
  createdAt?: string | number;
  updatedAt?: string | number;
}

export interface Payment {
  id: string;
  projectId: string;
  ownerId: string;
  amount: number;
  date: string;
  method: PaymentMethod;
  note: string;
  createdAt?: string | number;
}

export interface ProjectFormValues {
  institution: string;
  name: string;
  startDate: string;
  grossAmount: number;
  investment: number;
  status: ProjectStatus;
}

export interface PaymentFormValues {
  amount: number;
  date: string;
  method: PaymentMethod;
  note: string;
}

export type AppMode = 'firebase' | 'demo';
export type NavTab = 'dashboard' | 'projects' | 'users' | 'settings';
