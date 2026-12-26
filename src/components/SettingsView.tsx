import React, { useState } from 'react';
import { Database, LogOut, RotateCcw, Smartphone } from 'lucide-react';
import type { AppMode } from '../types/finance';
import { firebaseConfig, usingEnvOverride } from '../lib/firebase';
import { PWAInstallButton } from './PWAComponents';

interface SettingsViewProps {
  mode: AppMode;
  onLoadSampleProjects: () => Promise<void>;
  onSwitchToFirebase: () => void;
  onSwitchToDemo: () => void;
  onSignOut: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  mode,
  onLoadSampleProjects,
  onSwitchToFirebase,
  onSwitchToDemo,
  onSignOut,
}) => {
  const [seeding, setSeeding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const handleLoadSamples = async () => {
    setNotice(null);
    setSeeding(true);
    try {
      await onLoadSampleProjects();
      setNotice('Se cargaron los proyectos de ejemplo correctamente.');
    } catch (err) {
      setNotice(
        err instanceof Error ? err.message : 'No se pudieron cargar los datos de ejemplo.'
      );
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Configuración y PWA
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Estado de conexión, instalación en dispositivos móviles y despliegue en Vercel.
        </p>
      </div>

      {/* Instalación PWA */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <Smartphone className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Aplicación instalable (PWA)
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Instala CajaPro en tu teléfono Android, iPhone o computador para abrirla a pantalla completa y usarla con soporte offline.
            </p>
          </div>
        </div>
        <PWAInstallButton variant="card" />
      </div>

      {/* Estado de base de datos */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <Database className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900">
              Origen de datos:{' '}
              <span className="text-teal-700">
                {mode === 'firebase' ? 'Firebase Firestore' : 'Modo Demo Local'}
              </span>
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {mode === 'firebase'
                ? `Conectado al proyecto ${firebaseConfig.projectId}${
                    usingEnvOverride ? ' (variables VITE_FIREBASE_*)' : ' (configuración integrada)'
                  }.`
                : 'Los cambios se guardan localmente en tu navegador (localStorage).'}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <button
            type="button"
            disabled={seeding}
            onClick={() => void handleLoadSamples()}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>
              {seeding
                ? 'Cargando...'
                : mode === 'demo'
                  ? 'Restablecer datos demo PYME'
                  : 'Cargar 5 proyectos de ejemplo'}
            </span>
          </button>

          {mode === 'demo' ? (
            <button
              type="button"
              onClick={onSwitchToFirebase}
              className="min-h-[44px] inline-flex items-center justify-center rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Conectar con Google (Firebase)
            </button>
          ) : (
            <button
              type="button"
              onClick={onSwitchToDemo}
              className="min-h-[44px] inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Ir a Modo Demo Local
            </button>
          )}
        </div>

        {notice && (
          <p className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm text-slate-700">
            {notice}
          </p>
        )}
      </div>

      {/* Guía Vercel / GitHub */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-base font-bold text-slate-900">
          Variables para GitHub y Vercel
        </h2>
        <p className="text-sm text-slate-600">
          La aplicación incluye <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">.env.example</code>. Al desplegar en Vercel puedes definir estas variables de entorno para conectar tu propio proyecto Firebase:
        </p>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 font-mono text-xs text-slate-700 space-y-1 overflow-x-auto">
          <p>VITE_FIREBASE_API_KEY</p>
          <p>VITE_FIREBASE_AUTH_DOMAIN</p>
          <p>VITE_FIREBASE_PROJECT_ID</p>
          <p>VITE_FIREBASE_STORAGE_BUCKET</p>
          <p>VITE_FIREBASE_MESSAGING_SENDER_ID</p>
          <p>VITE_FIREBASE_APP_ID</p>
          <p>VITE_FIREBASE_DATABASE_ID</p>
          <p>VITE_ADMIN_EMAIL</p>
        </div>
      </div>

      {/* Cerrar sesión */}
      <div className="pt-1">
        <button
          type="button"
          onClick={() => void onSignOut()}
          className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-5 py-2.5 text-sm font-semibold text-red-800 hover:bg-red-100"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>{mode === 'firebase' ? 'Cerrar sesión' : 'Salir del modo demo'}</span>
        </button>
      </div>
    </div>
  );
};
