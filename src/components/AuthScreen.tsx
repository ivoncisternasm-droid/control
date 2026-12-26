import React from 'react';
import { ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { PWAInstallButton } from './PWAComponents';

interface AuthScreenProps {
  onGoogleLogin: () => Promise<void>;
  onEnterDemo: () => void;
  loading: boolean;
  error: string | null;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onGoogleLogin,
  onEnterDemo,
  loading,
  error,
}) => {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-5 py-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <img
            src="/icon.svg"
            alt="CajaPro"
            className="h-9 w-9 rounded-xl shrink-0"
          />
          <span className="text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap">
            CajaPro
          </span>
        </div>
        <PWAInstallButton variant="compact" />
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-5 pb-12 pt-4 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance]">
              Control financiero de proyectos PYME en pesos chilenos
            </h1>
            <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl">
              Calcula neto e IVA (19%) al instante, registra abonos parciales, controla saldos por cobrar y gestiona permisos de equipo desde tu teléfono o escritorio.
            </p>

            <ul className="mt-6 space-y-2.5 text-sm text-slate-700">
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-teal-700 shrink-0" aria-hidden="true" />
                <span>Cálculo automático Chile: Neto = Bruto / 1,19 e IVA 19%</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-teal-700 shrink-0" aria-hidden="true" />
                <span>Control de múltiples abonos con actualización automática de estado</span>
              </li>
              <li className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 text-teal-700 shrink-0" aria-hidden="true" />
                <span>Sincronización en Firebase Firestore con roles Administrador y Usuario</span>
              </li>
            </ul>

            <div className="mt-8 space-y-3 max-w-sm">
              <button
                type="button"
                onClick={onGoogleLogin}
                disabled={loading}
                className="flex min-h-[50px] w-full items-center justify-center gap-3 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-teal-800 active:scale-[0.99] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.18v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                <span>{loading ? 'Conectando...' : 'Continuar con Google (Firebase)'}</span>
              </button>

              <button
                type="button"
                onClick={onEnterDemo}
                disabled={loading}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 active:scale-[0.99] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                <span>Probar modo demo local</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {error && (
              <p
                role="alert"
                className="mt-4 max-w-sm rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                {error}
              </p>
            )}

            <p className="mt-4 text-xs text-slate-500 max-w-sm">
              En modo demo local los datos se guardan solo en tu navegador mediante localStorage para probar antes de desplegar en Vercel.
            </p>
          </div>

          <div className="lg:col-span-6 hidden sm:flex">
            <div className="relative w-full overflow-hidden rounded-3xl border border-slate-200 bg-slate-100 min-h-[360px] lg:min-h-[460px]">
              <img
                src="/src/assets/images/auth_hero_workspace_1798300551232.jpg"
                alt="Escritorio luminoso de oficina PYME"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/70 via-slate-900/15 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8 text-white">
                <p className="text-xs font-medium text-teal-100">
                  Chile · Moneda CLP · IVA 19%
                </p>
                <p className="mt-1 text-lg font-semibold leading-snug">
                  Cada proyecto con trazabilidad clara entre valor contratado, costos y abonos reales.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
