import { isNativePlatform } from '../../utils/nativeFile';
import { buildTelUrl, buildWhatsAppUrl, formatPhoneDisplay } from '../../utils/businessHours';
import agentArt from '../../assets/portal/contact-agent.webp';
import './ContactButtons.css';

// Respaldo si aún no cargó la configuración (o falla la red): el cliente
// siempre puede contactar a Aló Ganagas.
const FALLBACK_NUMBER = '990242448';

// Destellos naranjas a los lados de "¡CONTÁCTANOS AHORA!"
const Sparks = ({ className }) => (
  <svg className={className} viewBox="0 0 17 31" fill="none" aria-hidden="true">
    <path d="M5.4 1.9l10.4 6.9M0.9 15h13.5M5.4 29.4L15.8 22.3" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
  </svg>
);

// Logo de WhatsApp (contorno blanco con auricular)
const WhatsAppIcon = () => (
  <svg className="contact-cta__icon contact-cta__icon--whatsapp" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="currentColor"
      d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"
    />
  </svg>
);

// Auricular de teléfono relleno (trazo grueso para redondear los extremos)
const PhoneIcon = () => (
  <svg className="contact-cta__icon contact-cta__icon--phone" viewBox="2 2 20 20" aria-hidden="true">
    <path
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
      d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"
    />
  </svg>
);

// Manito de "toca aquí" con destellos (la yema del índice está en 0,0)
const TapHand = () => (
  <svg className="contact-cta__tap" viewBox="-7.5 -7.5 25 29" fill="none" aria-hidden="true">
    <g stroke="#ffffff" strokeWidth="1.25" strokeLinecap="round" opacity="0.95">
      <path d="M0 -3V-6.6M2.12 -2.12L4.67 -4.67M3 0H6.6M-2.12 -2.12L-4.67 -4.67M-3 0H-6.6M-2.12 2.12L-4.67 4.67" />
    </g>
    <g transform="rotate(-18)">
      <path
        d="M-2.1 2.1A2.1 2.1 0 0 1 2.1 2.1L2.1 8.4A1.85 1.85 0 0 1 5.8 8.6L5.8 9.2A1.75 1.75 0 0 1 9.3 9.5L9.3 10.3A1.6 1.6 0 0 1 12.5 10.6L12.5 15C12.5 19 9.6 22 5.8 22L3.4 22C1.1 22 -0.6 21.2 -2 19.7L-7 14.4A1.85 1.85 0 0 1 -4.3 11.9L-2.1 14Z"
        fill="#ffffff"
        stroke="#0e1330"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <path d="M2.1 8.4V11.3M5.8 9.2V11.8M9.3 10.3V12.4" stroke="#0e1330" strokeWidth="0.85" strokeLinecap="round" />
    </g>
  </svg>
);

/**
 * Banner "¡CONTÁCTANOS AHORA!" del inicio del cliente (diseño 3.png):
 * asesora a la izquierda y botones WhatsApp / Llamar.
 * Los números los configura el GERENTE en Configuración > Horario y Atención.
 *
 * - Llamar: tel: -> abre el marcador con el número listo para llamar.
 * - WhatsApp: https://wa.me/51XXXXXXXXX -> abre el chat directamente.
 *   En el APK (Capacitor) la navegación a un dominio externo se entrega al
 *   sistema (abre la app de WhatsApp); en web se abre en otra pestaña.
 */
export const ContactButtons = ({ phoneNumber, whatsappNumber, whatsappMessage }) => {
  const phone = phoneNumber || FALLBACK_NUMBER;
  const whatsapp = whatsappNumber || FALLBACK_NUMBER;
  const telUrl = buildTelUrl(phone);
  const waUrl = buildWhatsAppUrl(whatsapp, whatsappMessage);
  const native = isNativePlatform();

  return (
    <div className="contact-cta">
      <div className="contact-cta__card">
        <img src={agentArt} alt="" className="contact-cta__agent" draggable="false" />

        <div className="contact-cta__body">
          <div className="contact-cta__headline">
            <Sparks className="contact-cta__sparks contact-cta__sparks--left" />
            <h2 className="contact-cta__title">¡CONTÁCTANOS AHORA!</h2>
            <Sparks className="contact-cta__sparks contact-cta__sparks--right" />
          </div>

          <p className="contact-cta__subtitle">Comunícate directamente con nuestro equipo</p>

          <div className="contact-cta__actions">
            <a
              className="contact-cta__btn contact-cta__btn--whatsapp"
              href={waUrl}
              {...(native ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
              aria-label={`Escribir a Aló Ganagas por WhatsApp al ${formatPhoneDisplay(whatsapp)}`}
            >
              <WhatsAppIcon />
              <span className="contact-cta__btn-text">
                <span className="contact-cta__btn-label">WhatsApp</span>
                <span className="contact-cta__btn-hint">Escríbenos</span>
              </span>
              <TapHand />
            </a>

            <span className="contact-cta__divider" aria-hidden="true" />

            <a
              className="contact-cta__btn contact-cta__btn--call"
              href={telUrl}
              aria-label={`Llamar a Aló Ganagas al ${formatPhoneDisplay(phone)}`}
            >
              <PhoneIcon />
              <span className="contact-cta__btn-text">
                <span className="contact-cta__btn-label">Llamar</span>
                <span className="contact-cta__btn-hint">Ahora</span>
              </span>
              <TapHand />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ContactButtons;
