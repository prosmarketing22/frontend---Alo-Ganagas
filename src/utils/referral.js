// Links de referido del cliente (única fuente para el inicio y "Mis Referidos").

// URL pública canónica del frontend para compartir links.
// En el APK (Capacitor) window.location.origin es "https://localhost", por eso
// se prioriza VITE_PUBLIC_WEB_URL inyectada en build-time. Fallback al dominio
// de producción para que un link compartido siempre sea válido aunque la
// variable no se haya definido en el entorno de build.
export const PUBLIC_WEB_URL = (
  (import.meta.env && import.meta.env.VITE_PUBLIC_WEB_URL) ||
  'https://aloganagas.com.pe'
).replace(/\/+$/, '');

/**
 * Link de registro con el código de referido: el login abre directamente la
 * pestaña de registro con el código ya cargado (LoginPage lee ?ref=).
 */
export const buildReferralLink = (code) =>
  `${PUBLIC_WEB_URL}/login?ref=${encodeURIComponent(code)}`;

export const buildReferralShareMessage = (code) =>
  '¡Hola! Te recomiendo la app de Aló Ganagas para hacer tus pedidos y ganar beneficios.\n\n' +
  `Regístrate con mi link de referido y ambos ganamos:\n${buildReferralLink(code)}\n\n` +
  `O usa mi código: ${code}`;

/**
 * wa.me sin número abre WhatsApp para elegir el contacto con el mensaje listo.
 * En el APK la navegación a un dominio externo se entrega al sistema (abre la
 * app de WhatsApp); en web se abre en otra pestaña.
 */
export const buildWhatsAppShareUrl = (message) =>
  `https://wa.me/?text=${encodeURIComponent(message)}`;

export const buildReferralWhatsAppUrl = (code) =>
  buildWhatsAppShareUrl(buildReferralShareMessage(code));
