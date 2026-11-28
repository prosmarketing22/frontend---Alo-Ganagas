import { isNativePlatform } from '../../utils/nativeFile';
import { buildTelUrl, buildWhatsAppUrl, formatPhoneDisplay } from '../../utils/businessHours';
import callArt from '../../assets/portal/contact-call.webp';
import whatsappArt from '../../assets/portal/contact-whatsapp.webp';
import './ContactButtons.css';

// Respaldo si aún no cargó la configuración (o falla la red): el cliente
// siempre puede contactar a Aló Ganagas.
const FALLBACK_NUMBER = '990242448';

/**
 * Botones "Llamar" y "WhatsApp" del inicio del cliente.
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
    <div className="contact-buttons">
      <a
        className="contact-buttons__card contact-buttons__card--call"
        href={telUrl}
        aria-label={`Llamar a Aló Ganagas al ${formatPhoneDisplay(phone)}`}
      >
        <img src={callArt} alt="" className="contact-buttons__art" draggable="false" />
        <span className="contact-buttons__sr">Llamar</span>
      </a>
      <a
        className="contact-buttons__card contact-buttons__card--whatsapp"
        href={waUrl}
        {...(native ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
        aria-label={`Escribir a Aló Ganagas por WhatsApp al ${formatPhoneDisplay(whatsapp)}`}
      >
        <img src={whatsappArt} alt="" className="contact-buttons__art" draggable="false" />
        <span className="contact-buttons__sr">WhatsApp</span>
      </a>
    </div>
  );
};

export default ContactButtons;
