import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  FolderKanban,
  LayoutDashboard,
  Plus,
  Settings,
  Users,
} from 'lucide-react';
import type {
  AppMode,
  NavTab,
  Payment,
  PaymentFormValues,
  Project,
  ProjectFormValues,
  UserInvitation,
  UserProfile,
  UserRole,
} from './types/finance';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
import {
  DEMO_ADMIN_USER,
  loadDemoState,
  resetDemoSampleData,
  saveDemoPayments,
  saveDemoProjects,
  saveDemoUsers,
} from './lib/demoStorage';
import {
  addPaymentAtomic,
  createInvitationInFirestore,
  createProjectInFirestore,
  deleteInvitationInFirestore,
  deletePaymentAtomic,
  deleteProjectInFirestore,
  ensureUserProfile,
  fetchAllUsersForAdmin,
  fetchInvitationsForAdmin,
  seedSampleProjectsIntoFirestore,
  toggleUserActiveInFirestore,
  updateInvitationRoleInFirestore,
  updateProjectInFirestore,
  updateUserRoleAtomic,
} from './services/firestoreService';
import {
  calculateChileanTotals,
  generateSafeId,
  isClosedStatus,
  resolveAutoStatus,
} from './utils/chileanFinance';
import { AuthScreen } from './components/AuthScreen';
import { DashboardSummary } from './components/DashboardSummary';
import { ProjectsSection } from './components/ProjectsSection';
import { ProjectFormModal } from './components/ProjectFormModal';
import { PaymentsModal } from './components/PaymentsModal';
import { UsersView } from './components/UsersView';
import { SettingsView } from './components/SettingsView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAComponents';

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Resumen', icon: LayoutDashboard },
  { id: 'projects', label: 'Proyectos', icon: FolderKanban },
  { id: 'users', label: 'Usuarios', icon: Users },
  { id: 'settings', label: 'Ajustes', icon: Settings },
];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [mode, setMode] = useState<AppMode | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);

  const [allDemoPayments, setAllDemoPayments] = useState<Payment[]>([]);
  const [activePayments, setActivePayments] = useState<Payment[]>([]);
  const [paymentsLoading, setPaymentsLoading] = useState(false);

  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [invitationsList, setInvitationsList] = useState<UserInvitation[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);

  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [paymentsProjectId, setPaymentsProjectId] = useState<string | null>(null);

  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Suscripción a Firebase Auth
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          await fbUser.getIdToken();
          const profile = await ensureUserProfile({
            uid: fbUser.uid,
            email: fbUser.email,
            displayName: fbUser.displayName,
            photoURL: fbUser.photoURL,
            emailVerified: fbUser.emailVerified,
          });
          setCurrentUser(profile);
          setMode('firebase');
          setActiveTab('dashboard');
          setAuthError(null);
        } catch (err) {
          let detail = '';
          if (err instanceof Error) {
            try {
              const parsed = JSON.parse(err.message) as { error?: string };
              detail = parsed.error || err.message;
            } catch {
              detail = err.message;
            }
          }
          setAuthError(
            detail
              ? `Error de Firebase al cargar tu perfil: ${detail}`
              : 'No fue posible cargar tu perfil de usuario en Firestore.'
          );
          setCurrentUser(null);
          setMode(null);
        }
      } else {
        setCurrentUser((prev) => (prev?.uid.startsWith('demo_') ? prev : null));
        setMode((prev) => (prev === 'demo' ? 'demo' : null));
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const isAdmin = currentUser?.role === 'admin';
  const currentUid = currentUser?.uid || '';

  // Sincronización en tiempo real de proyectos (Firestore o Demo)
  useEffect(() => {
    if (!authReady || !currentUser || !mode) return;

    if (mode === 'demo') {
      const state = loadDemoState();
      setProjects(state.projects);
      setAllDemoPayments(state.payments);
      setUsersList(state.users);
      setProjectsLoading(false);
      return;
    }

    setProjectsLoading(true);
    const colRef = collection(db, 'projects');
    const q = isAdmin
      ? query(colRef, limit(100))
      : query(colRef, where('ownerId', '==', currentUid), limit(100));

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list: Project[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          return {
            id: docSnap.id,
            ownerId: String(d.ownerId || ''),
            institution: String(d.institution || ''),
            name: String(d.name || ''),
            startDate: String(d.startDate || ''),
            grossAmount: Number(d.grossAmount || 0),
            netAmount: Number(d.netAmount || 0),
            ivaAmount: Number(d.ivaAmount || 0),
            investment: Number(d.investment || 0),
            profit: Number(d.profit || 0),
            totalPaid: Number(d.totalPaid || 0),
            balance: Number(d.balance || 0),
            paymentCount: Number(d.paymentCount || 0),
            status: (d.status as Project['status']) || 'Pendiente',
          };
        });
        setProjects(list);
        setProjectsLoading(false);
      },
      (error) => {
        setProjectsLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'projects');
      }
    );

    return unsub;
  }, [authReady, mode, currentUid, isAdmin, currentUser]);

  // Cargar directorio de usuarios e invitaciones cuando Admin abre la pestaña Usuarios
  const loadUsersDirectory = useCallback(async () => {
    if (!currentUser || currentUser.role !== 'admin') return;
    if (mode === 'demo') {
      setUsersList(loadDemoState().users);
      setInvitationsList([]);
      return;
    }
    setUsersLoading(true);
    try {
      const [list, invites] = await Promise.all([
        fetchAllUsersForAdmin(),
        fetchInvitationsForAdmin(),
      ]);
      setUsersList(list);
      setInvitationsList(invites);
    } finally {
      setUsersLoading(false);
    }
  }, [currentUser, mode]);

  useEffect(() => {
    if (activeTab === 'users' && isAdmin && mode === 'firebase') {
      void loadUsersDirectory();
    }
  }, [activeTab, isAdmin, mode, loadUsersDirectory]);

  // Sincronización de abonos del proyecto abierto
  const paymentsProject = useMemo(
    () => projects.find((p) => p.id === paymentsProjectId) || null,
    [projects, paymentsProjectId]
  );

  useEffect(() => {
    if (!paymentsProjectId || !mode) {
      setActivePayments([]);
      return;
    }

    if (mode === 'demo') {
      setActivePayments(
        allDemoPayments.filter((pay) => pay.projectId === paymentsProjectId)
      );
      setPaymentsLoading(false);
      return;
    }

    setPaymentsLoading(true);
    const path = `projects/${paymentsProjectId}/payments`;
    const q = query(collection(db, 'projects', paymentsProjectId, 'payments'), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: Payment[] = snap.docs.map((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          return {
            id: docSnap.id,
            projectId: String(d.projectId || paymentsProjectId),
            ownerId: String(d.ownerId || ''),
            amount: Number(d.amount || 0),
            date: String(d.date || ''),
            method: (d.method as Payment['method']) || 'Transferencia',
            note: String(d.note || ''),
          };
        });
        setActivePayments(list);
        setPaymentsLoading(false);
      },
      (error) => {
        setPaymentsLoading(false);
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsub;
  }, [paymentsProjectId, mode, allDemoPayments]);

  // Acciones de autenticación y modo demo
  const handleGoogleLogin = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      setActiveTab('dashboard');
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      const host = typeof window !== 'undefined' ? window.location.hostname : '';

      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Cerraste la ventana de Google antes de terminar.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          `Dominio no autorizado (${host}). Agrégalo en Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Tu navegador bloqueó la ventana emergente de Google. Permite ventanas emergentes e intenta de nuevo.');
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError('El inicio de sesión con Google no está activado en Firebase Console → Authentication → Sign-in method.');
      } else if (code === 'auth/invalid-api-key') {
        setAuthError('La clave API de Firebase es inválida. Revisa las variables VITE_FIREBASE_* en Vercel.');
      } else {
        const msg = err instanceof Error ? err.message : String(err);
        setAuthError(`Error al iniciar sesión con Google${code ? ` (${code})` : ''}: ${msg}`);
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEnterDemo = () => {
    const state = loadDemoState();
    setProjects(state.projects);
    setAllDemoPayments(state.payments);
    setUsersList(state.users);
    setCurrentUser(DEMO_ADMIN_USER);
    setMode('demo');
    setAuthError(null);
    setActiveTab('dashboard');
  };

  const handleSignOut = async () => {
    setPaymentsProjectId(null);
    setProjectModalOpen(false);
    if (mode === 'firebase') {
      await firebaseSignOut(auth);
    }
    setCurrentUser(null);
    setMode(null);
    setProjects([]);
    setAllDemoPayments([]);
    setUsersList([]);
  };

  // Acciones CRUD de proyectos
  const handleSaveProject = async (values: ProjectFormValues) => {
    if (!currentUser) return;

    if (mode === 'demo') {
      const calc = calculateChileanTotals(values.grossAmount, values.investment);
      let updated: Project[];
      if (editingProject) {
        updated = projects.map((p) =>
          p.id === editingProject.id
            ? {
                ...p,
                institution: values.institution,
                name: values.name,
                startDate: values.startDate,
                ...calc,
                balance: calc.grossAmount - p.totalPaid,
                status: values.status,
              }
            : p
        );
        showToast('Proyecto actualizado en modo demo.');
      } else {
        const newProj: Project = {
          id: generateSafeId('demo_prj'),
          ownerId: currentUser.uid,
          institution: values.institution,
          name: values.name,
          startDate: values.startDate,
          ...calc,
          totalPaid: 0,
          balance: calc.grossAmount,
          paymentCount: 0,
          status: values.status,
        };
        updated = [newProj, ...projects];
        showToast('Proyecto guardado en modo demo.');
      }
      setProjects(updated);
      saveDemoProjects(updated);
      return;
    }

    if (editingProject) {
      await updateProjectInFirestore(editingProject, values);
      showToast('Proyecto actualizado en Firestore.');
    } else {
      await createProjectInFirestore(currentUser.uid, values);
      showToast('Proyecto guardado en Firestore.');
    }
  };

  const handleDeleteProject = async (project: Project) => {
    if (mode === 'demo') {
      const nextProjects = projects.filter((p) => p.id !== project.id);
      const nextPayments = allDemoPayments.filter((pay) => pay.projectId !== project.id);
      setProjects(nextProjects);
      setAllDemoPayments(nextPayments);
      saveDemoProjects(nextProjects);
      saveDemoPayments(nextPayments);
      if (paymentsProjectId === project.id) setPaymentsProjectId(null);
      showToast('Proyecto eliminado.');
      return;
    }

    await deleteProjectInFirestore(project.id);
    if (paymentsProjectId === project.id) setPaymentsProjectId(null);
    showToast('Proyecto eliminado de Firestore.');
  };

  // Acciones de abonos
  const handleAddPayment = async (project: Project, values: PaymentFormValues) => {
    if (!currentUser) return;

    if (mode === 'demo') {
      const newPay: Payment = {
        id: generateSafeId('demo_pay'),
        projectId: project.id,
        ownerId: currentUser.uid,
        amount: values.amount,
        date: values.date,
        method: values.method,
        note: values.note,
      };
      const newTotalPaid = project.totalPaid + values.amount;
      const newBalance = project.grossAmount - newTotalPaid;
      const newStatus = resolveAutoStatus(project.status, project.grossAmount, newTotalPaid);

      const nextPayments = [newPay, ...allDemoPayments];
      const nextProjects = projects.map((p) =>
        p.id === project.id
          ? {
              ...p,
              totalPaid: newTotalPaid,
              balance: newBalance,
              paymentCount: p.paymentCount + 1,
              status: newStatus,
            }
          : p
      );
      setAllDemoPayments(nextPayments);
      setProjects(nextProjects);
      saveDemoPayments(nextPayments);
      saveDemoProjects(nextProjects);
      showToast(
        newStatus === 'Pagado'
          ? 'Abono registrado · Proyecto marcado como Pagado.'
          : 'Abono registrado correctamente.'
      );
      return;
    }

    await addPaymentAtomic(project, currentUser.uid, values);
    const nextTotal = project.totalPaid + values.amount;
    showToast(
      nextTotal >= project.grossAmount
        ? 'Abono registrado · Proyecto marcado como Pagado.'
        : 'Abono registrado en Firestore.'
    );
  };

  const handleDeletePayment = async (project: Project, payment: Payment) => {
    if (mode === 'demo') {
      const newTotalPaid = Math.max(0, project.totalPaid - payment.amount);
      const newBalance = project.grossAmount - newTotalPaid;
      const newStatus = resolveAutoStatus(project.status, project.grossAmount, newTotalPaid);
      const nextPayments = allDemoPayments.filter((p) => p.id !== payment.id);
      const nextProjects = projects.map((p) =>
        p.id === project.id
          ? {
              ...p,
              totalPaid: newTotalPaid,
              balance: newBalance,
              paymentCount: Math.max(0, p.paymentCount - 1),
              status: newStatus,
            }
          : p
      );
      setAllDemoPayments(nextPayments);
      setProjects(nextProjects);
      saveDemoPayments(nextPayments);
      saveDemoProjects(nextProjects);
      showToast('Abono eliminado.');
      return;
    }

    await deletePaymentAtomic(project, payment);
    showToast('Abono eliminado de Firestore.');
  };

  // Acciones de usuarios y roles
  const handleChangeRole = async (target: UserProfile, role: UserRole) => {
    if (!currentUser) return;
    if (mode === 'demo') {
      const next = usersList.map((u) => (u.uid === target.uid ? { ...u, role } : u));
      setUsersList(next);
      saveDemoUsers(next);
      showToast(`Rol actualizado a ${role === 'admin' ? 'Administrador' : 'Usuario regular'}.`);
      return;
    }

    await updateUserRoleAtomic(target, role, currentUser.uid);
    setUsersList((prev) => prev.map((u) => (u.uid === target.uid ? { ...u, role } : u)));
    showToast('Rol actualizado en Firestore.');
  };

  const handleToggleUserActive = async (target: UserProfile, active: boolean) => {
    if (mode === 'demo') {
      const next = usersList.map((u) => (u.uid === target.uid ? { ...u, active } : u));
      setUsersList(next);
      saveDemoUsers(next);
      showToast(active ? 'Usuario activado.' : 'Usuario desactivado.');
      return;
    }

    await toggleUserActiveInFirestore(target, active);
    setUsersList((prev) => prev.map((u) => (u.uid === target.uid ? { ...u, active } : u)));
    showToast(active ? 'Usuario activado.' : 'Usuario desactivado.');
  };

  const handleAddUser = async (
    displayName: string,
    email: string,
    role: UserRole
  ) => {
    if (!currentUser) return;
    if (mode === 'demo') {
      const newUser: UserProfile = {
        uid: generateSafeId('demo_u'),
        displayName,
        email,
        photoURL: '',
        role,
        active: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const next = [...usersList, newUser];
      setUsersList(next);
      saveDemoUsers(next);
      showToast('Usuario agregado al equipo.');
      return;
    }

    const invite = await createInvitationInFirestore(
      currentUser.uid,
      displayName,
      email,
      role
    );
    setInvitationsList((prev) => [invite, ...prev]);
    showToast('Usuario agregado en Firestore.');
  };

  const handleChangeInvitationRole = async (
    invite: UserInvitation,
    role: UserRole
  ) => {
    await updateInvitationRoleInFirestore(invite.id, invite.displayName, role);
    setInvitationsList((prev) =>
      prev.map((i) => (i.id === invite.id ? { ...i, role } : i))
    );
    showToast('Rol de invitación actualizado.');
  };

  const handleDeleteInvitation = async (invite: UserInvitation) => {
    await deleteInvitationInFirestore(invite.id);
    setInvitationsList((prev) => prev.filter((i) => i.id !== invite.id));
    showToast('Invitación eliminada.');
  };

  const handleSwitchDemoRole = (role: UserRole) => {
    if (!currentUser) return;
    setCurrentUser({ ...currentUser, role });
    showToast(
      role === 'admin'
        ? 'Vista cambiada a Administrador.'
        : 'Vista cambiada a Usuario regular.'
    );
  };

  const handleLoadSamples = async () => {
    if (!currentUser) return;
    if (mode === 'demo') {
      const reset = resetDemoSampleData();
      setProjects(reset.projects);
      setAllDemoPayments(reset.payments);
      setUsersList(reset.users);
      showToast('Datos demo restablecidos.');
      return;
    }
    await seedSampleProjectsIntoFirestore(currentUser.uid);
    showToast('Se cargaron 5 proyectos de ejemplo en Firestore.');
  };

  const canMutatePayments = paymentsProject
    ? isAdmin ||
      (paymentsProject.ownerId === currentUid &&
        !isClosedStatus(paymentsProject.status))
    : false;

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <img
            src="/icon.svg"
            alt="CajaPro"
            className="h-12 w-12 rounded-2xl mx-auto"
          />
          <p className="text-sm font-medium text-slate-600">Cargando CajaPro...</p>
        </div>
      </div>
    );
  }

  if (!mode || !currentUser) {
    return (
      <>
        <AuthScreen
          onGoogleLogin={handleGoogleLogin}
          onEnterDemo={handleEnterDemo}
          loading={authLoading}
          error={authError}
        />
        <OfflineIndicator />
      </>
    );
  }

  const visibleProjects =
    mode === 'demo' && !isAdmin
      ? projects.filter((p) => p.ownerId === currentUid)
      : projects;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Barra lateral escritorio */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white">
        <div className="px-6 py-5 border-b border-slate-200 flex items-center gap-2.5">
          <img
            src="/icon.svg"
            alt="CajaPro"
            className="h-8 w-8 rounded-lg shrink-0"
          />
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            CajaPro
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Navegación principal">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`w-full min-h-[44px] flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  active
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <PWAInstallButton variant="card" />
          <div className="px-1">
            <p className="text-sm font-semibold text-slate-900 truncate">
              {currentUser.displayName}
            </p>
            <p className="text-xs text-slate-500 truncate">
              {isAdmin ? 'Administrador' : 'Usuario regular'} ·{' '}
              {mode === 'firebase' ? 'Firebase' : 'Demo local'}
            </p>
          </div>
        </div>
      </aside>

      {/* Cabecera compacta móvil / tablet */}
      <header className="lg:hidden sticky top-0 z-30 h-14 pt-safe bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/icon.svg"
            alt="CajaPro"
            className="h-7 w-7 rounded-lg shrink-0"
          />
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap truncate">
            CajaPro
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton variant="compact" />
          <button
            type="button"
            onClick={() => {
              setEditingProject(null);
              setProjectModalOpen(true);
            }}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Nuevo</span>
          </button>
        </div>
      </header>

      {/* Contenido principal */}
      <main className="flex-1 lg:pl-64 pb-24 lg:pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-6">
          {mode === 'demo' && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
              <span>
                Estás en <strong>Modo Demo Local</strong> (datos en localStorage).
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className="font-semibold underline hover:text-amber-950"
              >
                Configurar Firebase
              </button>
            </div>
          )}

          {activeTab === 'dashboard' && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                    Resumen financiero
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    Cifras en pesos chilenos (CLP) · IVA 19% incluido ·{' '}
                    {isAdmin ? 'Vista completa de la PYME' : 'Tus proyectos asignados'}
                  </p>
                </div>
              </div>

              <DashboardSummary
                projects={visibleProjects}
                loading={projectsLoading}
              />

              <div className="pt-2">
                <ProjectsSection
                  projects={visibleProjects}
                  loading={projectsLoading}
                  isAdmin={isAdmin}
                  currentUid={currentUid}
                  onCreateProject={() => {
                    setEditingProject(null);
                    setProjectModalOpen(true);
                  }}
                  onEditProject={(p) => {
                    setEditingProject(p);
                    setProjectModalOpen(true);
                  }}
                  onDeleteProject={handleDeleteProject}
                  onOpenPayments={(p) => setPaymentsProjectId(p.id)}
                />
              </div>
            </>
          )}

          {activeTab === 'projects' && (
            <div className="space-y-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                  Gestión de proyectos
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Edita montos, controla abonos parciales y exporta el resumen a Excel (CSV).
                </p>
              </div>
              <ProjectsSection
                projects={visibleProjects}
                loading={projectsLoading}
                isAdmin={isAdmin}
                currentUid={currentUid}
                onCreateProject={() => {
                  setEditingProject(null);
                  setProjectModalOpen(true);
                }}
                onEditProject={(p) => {
                  setEditingProject(p);
                  setProjectModalOpen(true);
                }}
                onDeleteProject={handleDeleteProject}
                onOpenPayments={(p) => setPaymentsProjectId(p.id)}
              />
            </div>
          )}

          {activeTab === 'users' && (
            <UsersView
              mode={mode}
              currentUser={currentUser}
              users={usersList}
              invitations={invitationsList}
              loading={usersLoading}
              onRefresh={loadUsersDirectory}
              onChangeRole={handleChangeRole}
              onToggleActive={handleToggleUserActive}
              onAddUser={handleAddUser}
              onChangeInvitationRole={handleChangeInvitationRole}
              onDeleteInvitation={handleDeleteInvitation}
              onSwitchDemoRole={mode === 'demo' ? handleSwitchDemoRole : undefined}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              mode={mode}
              onLoadSampleProjects={handleLoadSamples}
              onSwitchToFirebase={() => {
                setMode(null);
                setCurrentUser(null);
                void handleGoogleLogin();
              }}
              onSwitchToDemo={handleEnterDemo}
              onSignOut={handleSignOut}
            />
          )}
        </div>
      </main>

      {/* Navegación inferior fija para móvil (thumb zone) */}
      <nav
        aria-label="Navegación móvil"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4 h-16 pb-safe"
      >
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition ${
                active ? 'text-teal-700' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modales */}
      <ProjectFormModal
        isOpen={projectModalOpen}
        editingProject={editingProject}
        canEditClosedStatus={isAdmin}
        onClose={() => {
          setProjectModalOpen(false);
          setEditingProject(null);
        }}
        onSubmit={handleSaveProject}
      />

      <PaymentsModal
        project={paymentsProject}
        payments={activePayments}
        loadingPayments={paymentsLoading}
        canMutate={canMutatePayments}
        onClose={() => setPaymentsProjectId(null)}
        onAddPayment={handleAddPayment}
        onDeletePayment={handleDeletePayment}
      />

      {/* Toast no intrusivo */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
