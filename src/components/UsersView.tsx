import React, { useMemo, useState } from 'react';
import { RefreshCw, ShieldCheck, Trash2, UserPlus, Users } from 'lucide-react';
import type {
  AppMode,
  UserInvitation,
  UserProfile,
  UserRole,
} from '../types/finance';

interface UsersViewProps {
  mode: AppMode;
  currentUser: UserProfile;
  users: UserProfile[];
  invitations: UserInvitation[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onChangeRole: (user: UserProfile, role: UserRole) => Promise<void>;
  onToggleActive: (user: UserProfile, active: boolean) => Promise<void>;
  onAddUser: (name: string, email: string, role: UserRole) => Promise<void>;
  onChangeInvitationRole: (invite: UserInvitation, role: UserRole) => Promise<void>;
  onDeleteInvitation: (invite: UserInvitation) => Promise<void>;
  onSwitchDemoRole?: (role: UserRole) => void;
}

export const UsersView: React.FC<UsersViewProps> = ({
  mode,
  currentUser,
  users,
  invitations,
  loading,
  onRefresh,
  onChangeRole,
  onToggleActive,
  onAddUser,
  onChangeInvitationRole,
  onDeleteInvitation,
  onSwitchDemoRole,
}) => {
  const isAdmin = currentUser.role === 'admin';
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('user');
  const [adding, setAdding] = useState(false);

  const registeredEmails = useMemo(
    () => new Set(users.map((u) => u.email.trim().toLowerCase())),
    [users]
  );

  const pendingInvitations = useMemo(
    () => invitations.filter((inv) => !registeredEmails.has(inv.email.toLowerCase())),
    [invitations, registeredEmails]
  );

  const handleRoleChange = async (user: UserProfile, role: UserRole) => {
    setError(null);
    setSuccess(null);
    setBusyId(user.uid);
    try {
      await onChangeRole(user, role);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No fue posible actualizar el rol.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleActive = async (user: UserProfile) => {
    setError(null);
    setSuccess(null);
    setBusyId(user.uid);
    try {
      await onToggleActive(user, !user.active);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No fue posible actualizar el estado del usuario.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const cleanName = newName.trim();
    const cleanEmail = newEmail.trim().toLowerCase();

    if (cleanName.length < 2) {
      setError('Ingresa el nombre completo del usuario.');
      return;
    }
    if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      setError('Ingresa un correo electrónico válido (ej: nombre@gmail.com).');
      return;
    }
    if (
      registeredEmails.has(cleanEmail) ||
      invitations.some((i) => i.email.toLowerCase() === cleanEmail)
    ) {
      setError('Ese correo ya está registrado o invitado en el equipo.');
      return;
    }

    setAdding(true);
    try {
      await onAddUser(cleanName, cleanEmail, newRole);
      setNewName('');
      setNewEmail('');
      setNewRole('user');
      setSuccess(
        mode === 'firebase'
          ? `Se agregó a ${cleanName}. Cuando inicie sesión con Google usando ${cleanEmail} quedará vinculado al equipo.`
          : `Se agregó a ${cleanName} al equipo.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No fue posible agregar al usuario.'
      );
    } finally {
      setAdding(false);
    }
  };

  const handleInviteRoleChange = async (
    invite: UserInvitation,
    role: UserRole
  ) => {
    setError(null);
    setBusyId(invite.id);
    try {
      await onChangeInvitationRole(invite, role);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo cambiar el rol.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteInvite = async (invite: UserInvitation) => {
    setError(null);
    setBusyId(invite.id);
    try {
      await onDeleteInvitation(invite);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo eliminar la invitación.'
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Gestión de usuarios y roles
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Agrega integrantes por correo y asigna si serán Administrador o Usuario regular.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => void onRefresh()}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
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
            Visualiza, edita y elimina todos los proyectos de la PYME, puede modificar proyectos cerrados y agregar o gestionar usuarios.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Users className="h-4 w-4 text-slate-600" aria-hidden="true" />
            Rol Usuario regular
          </p>
          <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
            Crea y gestiona únicamente sus propios proyectos activos, registra abonos y exporta su resumen CSV.
          </p>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </p>
      )}

      {success && (
        <p
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {success}
        </p>
      )}

      {!isAdmin ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
          <p className="text-sm font-semibold text-slate-900">
            Acceso restringido al directorio de equipo
          </p>
          <p className="mt-1.5 text-xs text-slate-600 max-w-md mx-auto">
            Tu cuenta tiene rol <strong>Usuario regular</strong>. Solo un Administrador puede agregar usuarios o cambiar roles.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Formulario visible en Firebase y en Modo Local */}
          <form
            onSubmit={handleAddUser}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-teal-700" aria-hidden="true" />
                Agregar usuario
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {mode === 'firebase'
                  ? 'Pre-registra el correo de Google del nuevo integrante. Al iniciar sesión aparecerá activo en el equipo.'
                  : 'Agrega un nuevo integrante para probar roles en modo local.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nombre completo"
                aria-label="Nombre completo del usuario"
                className="min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="correo@gmail.com"
                aria-label="Correo electrónico del usuario"
                className="min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRole)}
                aria-label="Rol del nuevo usuario"
                className="min-h-[46px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              >
                <option value="user">Usuario regular</option>
                <option value="admin">Administrador</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={adding}
              className="min-h-[46px] w-full sm:w-auto rounded-xl bg-teal-700 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
            >
              {adding ? 'Agregando...' : 'Agregar usuario'}
            </button>
          </form>

          {/* Usuarios registrados */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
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
                  const isBusy = busyId === u.uid;
                  const matchingInvite = invitations.find(
                    (i) => i.email.toLowerCase() === u.email.toLowerCase()
                  );
                  const needsAdminApproval =
                    matchingInvite?.role === 'admin' && u.role !== 'admin';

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

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {needsAdminApproval && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleRoleChange(u, 'admin')}
                            className="min-h-[40px] rounded-xl bg-teal-50 border border-teal-200 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                          >
                            Aprobar como Admin
                          </button>
                        )}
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

          {/* Invitaciones pendientes (modo Firebase) */}
          {mode === 'firebase' && pendingInvitations.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="text-base font-bold text-slate-900">
                  Pendientes de primer ingreso ({pendingInvitations.length})
                </h2>
              </div>

              <ul className="divide-y divide-slate-100">
                {pendingInvitations.map((inv) => {
                  const isBusy = busyId === inv.id;
                  return (
                    <li
                      key={inv.id}
                      className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {inv.displayName}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 truncate">
                          {inv.email} · Pendiente de inicio de sesión con Google
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          aria-label={`Rol invitado de ${inv.displayName}`}
                          value={inv.role}
                          disabled={isBusy}
                          onChange={(e) =>
                            void handleInviteRoleChange(
                              inv,
                              e.target.value as UserRole
                            )
                          }
                          className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 disabled:opacity-50"
                        >
                          <option value="admin">Administrador</option>
                          <option value="user">Usuario regular</option>
                        </select>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDeleteInvite(inv)}
                          aria-label={`Eliminar invitación de ${inv.displayName}`}
                          className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-red-50 hover:text-red-700 disabled:opacity-40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
