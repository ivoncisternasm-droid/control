import type { Payment, Project, UserProfile } from '../types/finance';
import { buildSampleDemoData } from '../utils/chileanFinance';

const KEYS = {
  projects: 'cajapro_demo_projects_v1',
  payments: 'cajapro_demo_payments_v1',
  users: 'cajapro_demo_users_v1',
  initialized: 'cajapro_demo_initialized_v1',
} as const;

export const DEMO_ADMIN_USER: UserProfile = {
  uid: 'demo_admin',
  email: 'admin.demo@cajapro.cl',
  displayName: 'Carolina Muñoz (Demo Admin)',
  photoURL: '',
  role: 'admin',
  active: true,
  createdAt: '2026-08-01T10:00:00Z',
  updatedAt: '2026-12-01T10:00:00Z',
};

const DEFAULT_DEMO_USERS: UserProfile[] = [
  DEMO_ADMIN_USER,
  {
    uid: 'demo_user_ventas',
    email: 'felipe.rojas@cajapro.cl',
    displayName: 'Felipe Rojas',
    photoURL: '',
    role: 'user',
    active: true,
    createdAt: '2026-09-10T10:00:00Z',
    updatedAt: '2026-11-12T10:00:00Z',
  },
  {
    uid: 'demo_user_op',
    email: 'camila.soto@cajapro.cl',
    displayName: 'Camila Soto',
    photoURL: '',
    role: 'user',
    active: true,
    createdAt: '2026-10-02T10:00:00Z',
    updatedAt: '2026-11-28T10:00:00Z',
  },
];

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignorar si almacenamiento local está lleno o restringido
  }
}

export function loadDemoState(): {
  projects: Project[];
  payments: Payment[];
  users: UserProfile[];
} {
  const initialized = localStorage.getItem(KEYS.initialized);
  if (!initialized) {
    const sample = buildSampleDemoData(DEMO_ADMIN_USER.uid);
    safeWrite(KEYS.projects, sample.projects);
    safeWrite(KEYS.payments, sample.payments);
    safeWrite(KEYS.users, DEFAULT_DEMO_USERS);
    localStorage.setItem(KEYS.initialized, '1');
    return {
      projects: sample.projects,
      payments: sample.payments,
      users: DEFAULT_DEMO_USERS,
    };
  }
  return {
    projects: safeRead<Project[]>(KEYS.projects, []),
    payments: safeRead<Payment[]>(KEYS.payments, []),
    users: safeRead<UserProfile[]>(KEYS.users, DEFAULT_DEMO_USERS),
  };
}

export function saveDemoProjects(projects: Project[]): void {
  safeWrite(KEYS.projects, projects);
}

export function saveDemoPayments(payments: Payment[]): void {
  safeWrite(KEYS.payments, payments);
}

export function saveDemoUsers(users: UserProfile[]): void {
  safeWrite(KEYS.users, users);
}

export function resetDemoSampleData(): {
  projects: Project[];
  payments: Payment[];
  users: UserProfile[];
} {
  const sample = buildSampleDemoData(DEMO_ADMIN_USER.uid);
  safeWrite(KEYS.projects, sample.projects);
  safeWrite(KEYS.payments, sample.payments);
  safeWrite(KEYS.users, DEFAULT_DEMO_USERS);
  localStorage.setItem(KEYS.initialized, '1');
  return {
    projects: sample.projects,
    payments: sample.payments,
    users: DEFAULT_DEMO_USERS,
  };
}
