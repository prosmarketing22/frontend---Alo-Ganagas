// ============================================================
// RESET PASSWORD PAGE - "Crea tu nueva contraseña"
// Se abre desde el enlace único del correo (/reset-password?token=...).
// Comprueba que el enlace siga vigente, pide la nueva contraseña dos veces
// y la guarda. Pública.
// ============================================================
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { authService } from '../../services/authService';
import {
  AlertIcon, ArrowLeftIcon, CheckCircleIcon, ClockIcon, LockIcon, SmartphoneIcon
} from '../../components/auth/RecoveryIcons';
import '../../styles/components/login.css';
import '../../styles/components/passwordRecovery.css';

const MIN_LENGTH = 6;

const INVALID_TITLES = {
  TOKEN_EXPIRED: 'El enlace venció',
  TOKEN_USED: 'Este enlace ya se usó',
  TOKEN_INACTIVE: 'Cuenta desactivada',
  TOKEN_INVALID: 'Enlace no válido'
};

const Requirement = ({ ok, children }) => (
  <li className={`recovery__req ${ok ? 'recovery__req--ok' : ''}`}>
    <span className="recovery__req-dot" aria-hidden="true">
      {ok ? <CheckCircleIcon size={16} strokeWidth={2.4} /> : null}
    </span>
    {children}
  </li>
);

export const ResetPasswordPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [status, setStatus] = useState(token ? 'checking' : 'invalid'); // checking | form | invalid | done
  const [info, setInfo] = useState(null);       // { first_name, email_masked, expires_at }
  const [invalid, setInvalid] = useState(token ? null : { code: 'TOKEN_INVALID', message: 'El enlace está incompleto. Ábrelo de nuevo desde el correo o solicita uno nuevo.' });
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [doneEmail, setDoneEmail] = useState('');

  useEffect(() => {
    if (!token) return undefined;
    let active = true;
    authService.validateResetToken(token).then((result) => {
      if (!active) return;
      if (result.success) {
        setInfo(result.data);
        setStatus('form');
      } else if (result.code === 'NETWORK') {
        setInvalid({ code: 'NETWORK', message: result.error });
        setStatus('invalid');
      } else {
        setInvalid({ code: result.code || 'TOKEN_INVALID', message: result.error });
        setStatus('invalid');
      }
    });
    return () => { active = false; };
  }, [token]);

  const checks = useMemo(() => ({
    length: password.length >= MIN_LENGTH,
    spaces: password.length > 0 && password.trim() === password,
    match: confirmation.length > 0 && password === confirmation
  }), [password, confirmation]);
  const canSubmit = checks.length && checks.spaces && checks.match;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (!canSubmit) {
      setError(!checks.length
        ? `La contraseña debe tener al menos ${MIN_LENGTH} caracteres.`
        : !checks.spaces
          ? 'La contraseña no puede empezar ni terminar con espacios.'
          : 'Las contraseñas no coinciden.');
      return;
    }

    setSaving(true);
    setError(null);
    const result = await authService.resetPassword(token, password, confirmation);
    setSaving(false);

    if (result.success) {
      setDoneEmail(result.data?.email || '');
      setStatus('done');
      return;
    }
    if (String(result.code || '').startsWith('TOKEN_')) {
      setInvalid({ code: result.code, message: result.error });
      setStatus('invalid');
      return;
    }
    setError(result.error);
  };

  // --------------------------------------------------------
  // Verificando el enlace
  // --------------------------------------------------------
  if (status === 'checking') {
    return (
      <AuthLayout>
        <div className="recovery recovery--center">
          <div className="recovery__spinner" aria-hidden="true" />
          <p className="recovery__subtitle">Verificando tu enlace…</p>
        </div>
      </AuthLayout>
    );
  }

  // --------------------------------------------------------
  // Enlace vencido, usado o inválido
  // --------------------------------------------------------
  if (status === 'invalid') {
    const isNetwork = invalid?.code === 'NETWORK';
    return (
      <AuthLayout>
        <div className="recovery">
          <div className={`recovery__badge ${invalid?.code === 'TOKEN_USED' ? 'recovery__badge--info' : 'recovery__badge--warning'}`}>
            {invalid?.code === 'TOKEN_EXPIRED' ? <ClockIcon size={34} strokeWidth={1.9} /> : <AlertIcon size={34} strokeWidth={1.9} />}
          </div>
          <h1 className="recovery__title">
            {isNetwork ? 'Sin conexión' : (INVALID_TITLES[invalid?.code] || INVALID_TITLES.TOKEN_INVALID)}
          </h1>
          <p className="recovery__subtitle">{invalid?.message}</p>
          <div className="recovery__actions">
            {isNetwork ? (
              <Button variant="primary" fullWidth onClick={() => window.location.reload()}>Reintentar</Button>
            ) : invalid?.code !== 'TOKEN_INACTIVE' && (
              <Button variant="primary" fullWidth onClick={() => navigate('/forgot-password')}>
                Solicitar un nuevo enlace
              </Button>
            )}
            <Link to="/login" className="recovery__primary-link">Volver a iniciar sesión</Link>
          </div>
        </div>
      </AuthLayout>
    );
  }

  // --------------------------------------------------------
  // Contraseña actualizada
  // --------------------------------------------------------
  if (status === 'done') {
    return (
      <AuthLayout>
        <div className="recovery">
          <div className="recovery__badge recovery__badge--success">
            <CheckCircleIcon size={36} strokeWidth={1.9} />
          </div>
          <h1 className="recovery__title">¡Contraseña actualizada!</h1>
          <p className="recovery__subtitle">
            Listo{info?.first_name ? `, ${info.first_name}` : ''}. Ya puedes iniciar sesión con tu nueva contraseña.
          </p>
          <div className="recovery__actions">
            <Button variant="primary" fullWidth onClick={() => navigate('/login', { replace: true, state: { email: doneEmail } })}>
              Iniciar sesión
            </Button>
          </div>
          <div className="recovery__note">
            <SmartphoneIcon size={18} />
            <p>
              ¿Usas la app <strong>Aló Ganagas</strong> en tu celular? Ábrela e ingresa con tu correo y tu nueva contraseña.
            </p>
          </div>
        </div>
      </AuthLayout>
    );
  }

  // --------------------------------------------------------
  // Formulario de nueva contraseña
  // --------------------------------------------------------
  return (
    <AuthLayout>
      <div className="recovery">
        <Link to="/login" className="recovery__back">
          <ArrowLeftIcon size={18} />
          Volver a iniciar sesión
        </Link>

        <div className="recovery__badge">
          <LockIcon size={32} strokeWidth={1.9} />
        </div>
        <h1 className="recovery__title">Crea tu nueva contraseña</h1>
        <p className="recovery__subtitle">
          {info?.first_name ? <>Hola, <strong>{info.first_name}</strong>. </> : null}
          Elige una contraseña nueva para tu cuenta{' '}
          <strong className="recovery__email">{info?.email_masked}</strong>
        </p>

        <form className="login-form" onSubmit={handleSubmit} noValidate>
          {error && (
            <div className="recovery__alert recovery__alert--error" role="alert">
              <AlertIcon size={18} />
              <span>{error}</span>
            </div>
          )}

          <div className="login-form__group">
            <label htmlFor="new-password" className="login-form__label">Nueva contraseña</label>
            <Input
              type="password"
              id="new-password"
              name="password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); if (error) setError(null); }}
              placeholder="Mínimo 6 caracteres"
              disabled={saving}
              autoComplete="new-password"
              error={touched && (!checks.length || !checks.spaces)}
              required
            />
          </div>

          <div className="login-form__group">
            <label htmlFor="confirm-password" className="login-form__label">Repite la nueva contraseña</label>
            <Input
              type="password"
              id="confirm-password"
              name="password_confirmation"
              value={confirmation}
              onChange={(e) => { setConfirmation(e.target.value); if (error) setError(null); }}
              placeholder="Escríbela otra vez"
              disabled={saving}
              autoComplete="new-password"
              error={(touched || confirmation.length >= password.length) && confirmation.length > 0 && !checks.match}
              required
            />
          </div>

          <ul className="recovery__reqs">
            <Requirement ok={checks.length}>Al menos {MIN_LENGTH} caracteres</Requirement>
            <Requirement ok={checks.match}>Ambas contraseñas coinciden</Requirement>
          </ul>

          <div className="login-form__actions">
            <Button type="submit" variant="primary" fullWidth disabled={saving}>
              {saving ? 'Guardando…' : 'Actualizar contraseña'}
            </Button>
          </div>
        </form>
      </div>
    </AuthLayout>
  );
};

export default ResetPasswordPage;
