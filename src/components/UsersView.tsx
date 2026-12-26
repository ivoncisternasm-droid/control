import React, { useState } from 'react';
import { RefreshCw, ShieldCheck, UserPlus, Users } from 'lucide-react';
import type { AppMode, UserProfile, UserRole } from '../types/finance';
import { generateSafeId } from '../utils/chileanFinance';

interface UsersViewProps {
  mode: AppMode;
  currentUser: UserProfile;
  users: UserProfile[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onChangeRole: (user: UserProfile, role: UserRole) => Promise<void>;
  onToggleActive: (user: UserProfile, active: boolean) => Promise<void>;
  onAddDemoUser: (user: UserProfile) => void;
  onSwitchDemoRole?: (role: UserRole) => void;
}

export const UsersView: React.FC<UsersViewProps> = ({
  mode,
  currentUser,
  users,
  loading,
  onRefresh,
  onChangeRole,
  onToggleActive,
  onAddDemoUser,
  onSwitchDemoRole,
}) => {
  const isAdmin = currentUser.role === 'admin';
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [demoName, setDemoName] = useState('');
  const [demoEmail, setDemoEmail] = useState('');
  const [demoRole, setDemoRole] = useState<UserRole>('user');

  const handleRoleChange = async (user: UserProfile, role: UserRole) => {
    setError(null);
    setBusyUid(user.uid);
    try {
      await onChangeRole(user, role);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No fue posible actualizar el rol.'
      );
    } finally {
      setBusyUid(null);
    }
  };

  const handleToggleActive = async (user: UserProfile) => {
    setError(null);
    setBusyUid(user.uid);
    try {
      await onToggleActive(user, !user.active);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No fue posible actualizar el estado del usuario.'
      );
    } finally {
      setBusyUid(null);
    }
  };

  const handleCreateDemoUser = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = demoName.trim();
    const cleanEmail = demoEmail.trim();
    if (!cleanName || !cleanEmail.includes('@')) {
      setError('Ingresa un nombre y un correo electrónico válido.');
      return;
    }
    setError(null);
    onAddDemoUser({
      uid: generateSafeId('demo_u'),
      displayName: cleanName,
      email: cleanEmail,
      photoURL: '',
      role: demoRole,
      active: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    setDemoName('');
    setDemoEmail('');
    setDemoRole('user');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Gestión de usuarios y roles
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Controla qué integrantes pueden administrar todo el equipo o únicamente sus propios proyectos.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => void onRefresh()}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Actualizar lista</span>
          </button>
        )}
      </div>

      {/* Tarjeta de perfil actual */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          {currentUser.photoURL ? (
            <img
              src={currentUser.photoURL}
              alt={currentUser.displayName}
              referrerPolicy="no-referrer"
              className="h-12 w-12 rounded-full object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-teal-50 border border-teal-200 text-teal-800 font-bold text-base">
              {currentUser.displayName.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-base font-bold text-slate-900 truncate">
              {currentUser.displayName}
            </p>
            <p className="text-xs text-slate-500 truncate">
              {currentUser.email} · Rol:{' '}
              <strong className={isAdmin ? 'text-teal-700' : 'text-slate-700'}>
                {isAdmin ? 'Administrador' : 'Usuario regular'}
              </strong>
            </p>
          </div>
        </div>

        {mode === 'demo' && onSwitchDemoRole && (
          <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1 shrink-0 self-start sm:self-center">
            <button
              type="button"
              onClick={() => onSwitchDemoRole('admin')}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                isAdmin ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Ver como Admin
            </button>
            <button
              type="button"
              onClick={() => onSwitchDemoRole('user')}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                !isAdmin ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Ver como Usuario
            </button>
          </div>
        )}
      </div>

      {/* Explicación clara de permisos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-teal-700" aria-hidden="true" />
            Rol Administrador
          </p>
          <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
            Visualiza, edita y elimina todos los proyectos de la PYME, puede modificar proyectos ya cerrados (Pagado / Completado) y asignar roles a otros usuarios.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Users className="h-4 w-4 text-slate-600" aria-hidden="true" />
            Rol Usuario regular
          </p>
          <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
            Crea y gestiona únicamente sus propios proyectos activos, registra abonos y exporta su resumen CSV. No tiene acceso al directorio de usuarios ni a proyectos cerrados.
          </p>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      )}

      {!isAdmin ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
          <p className="text-sm font-semibold text-slate-900">
            Acceso restringido al directorio de equipo
          </p>
          <p className="mt-1.5 text-xs text-slate-600 max-w-md mx-auto">
            Tu cuenta tiene rol <strong>Usuario regular</strong>. Solicita a un Administrador si necesitas permisos para administrar usuarios o ver proyectos de toda la empresa.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Usuarios registrados ({users.length})
              </h2>
              {mode === 'firebase' && (
                <span className="text-xs text-slate-500">
                  Sincronizado con Firestore
                </span>
              )}
            </div>

            {loading ? (
              <div className="p-5 space-y-3">
                <div className="h-14 rounded-xl bg-slate-100 animate-pulse" />
                <div className="h-14 rounded-xl bg-slate-100 animate-pulse" />
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {users.map((u) => {
                  const isSelf = u.uid === currentUser.uid;
                  const isBusy = busyUid === u.uid;
                  return (
                    <li
                      key={u.uid}
                      className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {u.displayName}
                          {isSelf ? ' (Tú)' : ''}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 truncate">
                          {u.email} · {u.active ? 'Activo' : 'Desactivado'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          aria-label={`Rol de ${u.displayName}`}
                          value={u.role}
                          disabled={isBusy || isSelf}
                          onChange={(e) =>
                            void handleRoleChange(u, e.target.value as UserRole)
                          }
                          className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 disabled:opacity-50"
                        >
                          <option value="admin">Administrador</option>
                          <option value="user">Usuario regular</option>
                        </select>

                        <button
                          type="button"
                          disabled={isBusy || isSelf}
                          onClick={() => void handleToggleActive(u)}
                          className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                        >
                          {u.active ? 'Desactivar' : 'Activar'}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {mode === 'demo' && (
            <form
              onSubmit={handleCreateDemoUser}
              className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
            >
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-teal-700" aria-hidden="true" />
                Agregar usuario de prueba (Modo Demo)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={demoName}
                  onChange={(e) => setDemoName(e.target.value)}
                  placeholder="Nombre completo"
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900"
                />
                <input
                  type="email"
                  value={demoEmail}
                  onChange={(e) => setDemoEmail(e.target.value)}
                  placeholder="correo@empresa.cl"
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900"
                />
                <select
                  value={demoRole}
                  onChange={(e) => setDemoRole(e.target.value as UserRole)}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="user">Usuario regular</option>
                  <option value="admin">Administrador</option>
                </select>
              </div>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                Agregar al equipo demo
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
