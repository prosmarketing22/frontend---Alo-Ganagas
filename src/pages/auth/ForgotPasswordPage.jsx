// ============================================================
// FORGOT PASSWORD PAGE - "¿Olvidaste tu contraseña?"
// El usuario escribe su correo; si está registrado se le envía un correo con
// un enlace único para crear una nueva contraseña (página /reset-password).
// Pública: web y APK.
// ============================================================
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { authService } from '../../services/authService';
import {
  AlertIcon, ArrowLeftIcon, ClockIcon, KeyIcon, MailCheckIcon
} from '../../components/auth/RecoveryIcons';
import '../../styles/components/login.css';
import '../../styles/components/passwordRecovery.css';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Cuenta regresiva en segundos (para "Reenviar correo"). */
const useCountdown = () => {
  const [seconds, setSeconds] = useState(0);
  const timerRef = useRef(null);

  useEffect(() => () => clearInterval(timerRef.current), []);

  const start = (value) => {
    clearInterval(timerRef.current);
    setSeconds(value);
    if (value <= 0) return;
    timerRef.current = setInterval(() => {
      setSeconds((s) => {
        if (s <= 1) {
          clearInterval(timerRef.current);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
  };

  return [seconds, start];
};

export const ForgotPasswordPage = () => {
  const location = useLocation();
  const [email, setEmail] = useState(typeof location.state?.email === 'string' ? location.state.email : '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null); // { message, code }
  const [sent, setSent] = useState(null);   // { email_masked, expires_minutes }
  const [resendInfo, setResendInfo] = useState(null);
  const [cooldown, startCooldown] = useCountdown();

  const request = async ({ isResend = false } = {}) => {
    const value = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(value)) {
      setError({ message: 'Ingresa un correo electrónico válido.' });
      return;
    }

    setLoading(true);
    setError(null);
    setResendInfo(null);
    const result = await authService.requestPasswordReset(value);
    setLoading(false);

    if (result.success) {
      setSent(result.data);
      startCooldown(result.data?.resend_after_seconds || 60);
      if (isResend) setResendInfo('Te enviamos un correo nuevo. El enlace anterior ya no funciona.');
      return;
    }

    if (result.code === 'RESEND_COOLDOWN' && result.retryAfter) startCooldown(result.retryAfter);
    setError({ message: result.error, code: result.code });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    request();
  };

  const useAnotherEmail = () => {
    setSent(null);
    setError(null);
    setResendInfo(null);
    startCooldown(0);
  };

  // --------------------------------------------------------
  // Correo enviado
  // --------------------------------------------------------
  if (sent) {
    return (
      <AuthLayout>
        <div className="recovery">
          <div className="recovery__badge recovery__badge--success">
            <MailCheckIcon size={34} strokeWidth={1.9} />
          </div>
          <h1 className="recovery__title">¡Revisa tu correo!</h1>
          <p className="recovery__subtitle">
            Enviamos un enlace de recuperación a<br />
            <strong className="recovery__email">{sent.email_masked}</strong>
          </p>

          <ol className="recovery__steps">
            <li><span>1</span><p>Abre el correo de <strong>Aló Ganagas</strong>.</p></li>
            <li><span>2</span><p>Presiona el botón <strong>Crear nueva contraseña</strong>.</p></li>
            <li><span>3</span><p>Escribe tu nueva contraseña dos veces y guárdala.</p></li>
          </ol>

          <div className="recovery__note">
            <ClockIcon size={18} />
            <p>
              El enlace vence en <strong>{sent.expires_minutes} minutos</strong> y solo se puede usar una vez.
              ¿No lo ves? Revisa la carpeta de <strong>Spam</strong> o <strong>Promociones</strong>.
            </p>
          </div>

          {resendInfo && <div className="recovery__alert recovery__alert--success">{resendInfo}</div>}
          {error && (
            <div className="recovery__alert recovery__alert--error" role="alert">
              <AlertIcon size={18} />
              <span>{error.message}</span>
            </div>
          )}

          <div className="recovery__actions">
            <Button
              variant="outline"
              fullWidth
              disabled={loading || cooldown > 0}
              onClick={() => request({ isResend: true })}
            >
              {loading
                ? 'Enviando…'
                : cooldown > 0 ? `Reenviar correo en ${cooldown} s` : 'Reenviar correo'}
            </Button>
            <Link to="/login" state={{ email: email.trim().toLowerCase() }} className="recovery__primary-link">
              Volver a iniciar sesión
            </Link>
            <button type="button" className="recovery__text-btn" onClick={useAnotherEmail}>
              Usar otro correo
            </button>
          </div>
        </div>
      </AuthLayout>
    );
  }

  // --------------------------------------------------------
  // Formulario
  // --------------------------------------------------------
  return (
    <AuthLayout>
      <div className="recovery">
        <Link to="/login" className="recovery__back">
          <ArrowLeftIcon size={18} />
          Volver a iniciar sesión
        </Link>

        <div className="recovery__badge">
          <KeyIcon size={32} strokeWidth={1.9} />
        </div>
        <h1 className="recovery__title">¿Olvidaste tu contraseña?</h1>
        <p className="recovery__subtitle">
          No te preocupes. Escribe el correo con el que te registraste y te enviaremos
          un enlace para crear una nueva contraseña.
        </p>

        <form className="login-form" onSubmit={handleSubmit} noValidate>
          {error && (
            <div className={`recovery__alert ${error.code === 'EMAIL_NOT_FOUND' ? 'recovery__alert--warning' : 'recovery__alert--error'}`} role="alert">
              <AlertIcon size={18} />
              <span>
                {error.message}
                {error.code === 'EMAIL_NOT_FOUND' && (
                  <>
                    {' '}
                    <Link to="/login?registro=1" className="recovery__inline-link">Crear una cuenta</Link>
                  </>
                )}
              </span>
            </div>
          )}

          <div className="login-form__group">
            <label htmlFor="recovery-email" className="login-form__label">
              Correo electrónico
            </label>
            <Input
              type="email"
              id="recovery-email"
              name="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError(null);
              }}
              placeholder="tu@email.com"
              disabled={loading}
              autoComplete="email"
              required
            />
          </div>

          <div className="login-form__actions">
            <Button type="submit" variant="primary" fullWidth disabled={loading || cooldown > 0}>
              {loading
                ? 'Verificando…'
                : cooldown > 0 ? `Espera ${cooldown} s` : 'Enviar enlace de recuperación'}
            </Button>
          </div>
        </form>

        <p className="recovery__footnote">
          Por tu seguridad, el enlace que te enviaremos es único y vence en 60 minutos.
        </p>
      </div>
    </AuthLayout>
  );
};

export default ForgotPasswordPage;
