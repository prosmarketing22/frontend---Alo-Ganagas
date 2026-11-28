// ============================================================
// ACCESO RÁPIDO - SOLO DESARROLLO LOCAL
// Se renderiza únicamente cuando import.meta.env.DEV es true
// (npm run dev). En `vite build` (web y APK) Vite reemplaza la
// condición por `false` y este módulo queda fuera del bundle,
// así que las credenciales nunca llegan a producción.
// ============================================================

const QUICK_USERS = [
  { label: 'Gerente', email: 'gerente@aloganagas.pe', modifier: 'gerente' },
  { label: 'Base', email: 'base@aloganagas.pe', modifier: 'base' },
  { label: 'Repartidor', email: 'repartidor@aloganagas.pe', modifier: 'repartidor' },
  { label: 'Cliente', email: 'cliente@aloganagas.pe', modifier: 'cliente' },
];

const QUICK_PASSWORD = '123456';

export const DevQuickLogin = ({ onSelect, disabled }) => (
  <div className="login-form__quick-access">
    <p className="login-form__quick-access-title">Acceso rápido · solo local</p>
    <div className="login-form__quick-access-buttons">
      {QUICK_USERS.map(({ label, email, modifier }) => (
        <button
          key={email}
          type="button"
          className={`login-form__quick-btn login-form__quick-btn--${modifier}`}
          onClick={() => onSelect({ email, password: QUICK_PASSWORD })}
          disabled={disabled}
          title={email}
        >
          {label}
        </button>
      ))}
    </div>
  </div>
);
