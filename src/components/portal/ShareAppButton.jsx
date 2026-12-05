import { isNativePlatform } from '../../utils/nativeFile';
import { buildReferralWhatsAppUrl } from '../../utils/referral';
import { WhatsAppLogo } from './WhatsAppLogo';
import './ShareAppButton.css';

const Chevron = () => (
  <svg className="share-app__chevron" viewBox="0 0 13 21" fill="none" aria-hidden="true">
    <path d="M2.6 2.4l8 8.1-8 8.1" stroke="currentColor" strokeWidth="2.9" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Botón verde "Compartir App por WhatsApp" del inicio del cliente (diseño 1.png).
 * Abre WhatsApp con el mensaje y el link de referido del cliente
 * (…/login?ref=CODIGO), para que quien se registre quede como su referido.
 *
 * Es un enlace real (como los botones de contacto): en el APK la navegación a
 * wa.me se entrega al sistema y abre la app de WhatsApp; en web, otra pestaña.
 * Si aún no se conoce el código, `onMissingCode` lleva a "Mis Referidos",
 * que lo consulta y también permite compartirlo.
 */
export const ShareAppButton = ({ referralCode, onMissingCode }) => {
  const content = (
    <>
      <WhatsAppLogo className="share-app__icon" />
      <span className="share-app__divider" aria-hidden="true" />
      <span className="share-app__label">Compartir App por WhatsApp</span>
      <Chevron />
    </>
  );

  if (!referralCode) {
    return (
      <div className="share-app">
        <button type="button" className="share-app__btn" onClick={onMissingCode}>
          {content}
        </button>
      </div>
    );
  }

  return (
    <div className="share-app">
      <a
        className="share-app__btn"
        href={buildReferralWhatsAppUrl(referralCode)}
        {...(isNativePlatform() ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
        aria-label="Compartir la app por WhatsApp con tu link de referido"
      >
        {content}
      </a>
    </div>
  );
};

export default ShareAppButton;
