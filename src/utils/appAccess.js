// ============================================================
// ACCESO A LA APP POR WHATSAPP - estados, etiquetas y plantillas
//
// No es una integración con WhatsApp: se abre WhatsApp con el mensaje escrito
// y el usuario confirma lo que ve. Por eso se distinguen:
//   mensaje PREPARADO  se abrió WhatsApp, nadie confirmó todavía
//   ENVIADO (✓)        WhatsApp recibió el mensaje en su plataforma
//   ENTREGADO (✓✓)     llegó al celular del cliente
//   cuenta ACTIVADA    el cliente ingresó a la App (lo registra el sistema)
//
// renderTemplate es copia de backend/utils/appAccessTemplate.js (vista previa):
// si cambias un marcador, cámbialo en ambos.
// ============================================================

/** Estado de App del cliente (columna "Estado de App") */
export const APP_STATUS = {
  SIN_ENVIAR: { label: 'Sin enviar', tone: 'gray', icon: 'clock', description: 'Todavía no se ha enviado el acceso.' },
  ACCESO_ENVIADO: { label: 'Acceso enviado', tone: 'amber', icon: 'send', description: 'WhatsApp confirmó la recepción del mensaje en su plataforma.' },
  CUENTA_ACTIVADA: { label: 'Cuenta activada', tone: 'green', icon: 'check', description: 'El cliente ya ingresó y activó su cuenta.' },
  ERROR_ENVIO: { label: 'Error de envío', tone: 'red', icon: 'close', description: 'No se pudo completar el envío.' }
};

export const APP_STATUS_OPTIONS = ['SIN_ENVIAR', 'ACCESO_ENVIADO', 'CUENTA_ACTIVADA', 'ERROR_ENVIO']
  .map((value) => ({ value, ...APP_STATUS[value] }));

/** Estado de cada mensaje (historial de envíos) */
export const SEND_STATUS = {
  PREPARADO: { label: 'Preparado', short: 'Sin confirmar', tone: 'sky', ticks: '', description: 'Se abrió WhatsApp con el mensaje; falta confirmar si se envió.' },
  ENVIADO: { label: 'Enviado', short: '✓ Enviado', tone: 'amber', ticks: '✓', description: 'WhatsApp recibió el mensaje (un check).' },
  ENTREGADO: { label: 'Entregado', short: '✓✓ Entregado', tone: 'green', ticks: '✓✓', description: 'El mensaje llegó al celular del cliente (doble check).' },
  ERROR: { label: 'Error', short: 'No se envió', tone: 'red', ticks: '', description: 'No se pudo enviar.' }
};

export const SEND_STATUS_OPTIONS = ['PREPARADO', 'ENVIADO', 'ENTREGADO', 'ERROR']
  .map((value) => ({ value, ...SEND_STATUS[value] }));

/** Motivos frecuentes de un envío fallido */
export const ERROR_REASONS = [
  'El número no tiene WhatsApp',
  'El número es incorrecto',
  'WhatsApp no se abrió en este equipo',
  'El cliente bloqueó el número de la empresa'
];

export const PASSWORD_MODE_LABELS = {
  KEEP: 'Contraseña del cliente',
  NEW: 'Generar una contraseña nueva',
  CUSTOM: 'Escribir su contraseña',
  NONE: 'No incluir la contraseña'
};

/** De dónde salió la contraseña guardada del cliente (customerPasswordVault.SOURCES) */
export const PASSWORD_SOURCE_LABELS = {
  CREACION: 'la registrada al crear el cliente',
  EDICION: 'actualizada al editar el cliente',
  REGISTRO: 'la que puso al registrarse en la App',
  INGRESO: 'la que usó al ingresar a la App',
  RESTABLECIMIENTO: 'la que cambió con «¿Olvidaste tu contraseña?»',
  ACCESO_APP: 'la del último acceso enviado',
  USUARIOS: 'cambiada por Gerencia en Usuarios'
};

// ------------------------------------------------------------
// Plantillas
// ------------------------------------------------------------

export const PLACEHOLDERS = [
  { key: 'NOMBRE DEL CLIENTE', label: '[NOMBRE DEL CLIENTE]', description: 'Nombre completo del cliente' },
  { key: 'NOMBRE', label: '[NOMBRE]', description: 'Solo el primer nombre' },
  { key: 'ENLACE DE DESCARGA', label: '[ENLACE DE DESCARGA]', description: 'Enlace para descargar la App' },
  { key: 'CREDENCIALES', label: '[CREDENCIALES]', description: 'Usuario y contraseña, uno por línea' },
  { key: 'USUARIO', label: '[USUARIO]', description: 'Correo con el que ingresa' },
  { key: 'CONTRASENA', label: '[CONTRASEÑA]', description: 'Contraseña de acceso' },
  { key: 'CODIGO DE REFERIDO', label: '[CÓDIGO DE REFERIDO]', description: 'Código para invitar a otros' }
];

const PLACEHOLDER_KEYS = new Set(PLACEHOLDERS.map((p) => p.key));
const PLACEHOLDER_REGEX = /\[([^[\]\n]{1,40})\]/g;
const PASSWORD_NOT_INCLUDED = 'la que ya tienes registrada';
const FORGOT_PASSWORD_HINT = '(Si no la recuerdas, toca «¿Olvidaste tu contraseña?» al ingresar)';

const normalizeKey = (text) => String(text || '')
  .normalize('NFD')
  .replace(/[̀-ͯ]/g, '')
  .replace(/\s+/g, ' ')
  .trim()
  .toUpperCase();

export const usedPlaceholders = (body) => {
  const found = new Set();
  String(body || '').replace(PLACEHOLDER_REGEX, (match, inner) => {
    const key = normalizeKey(inner);
    if (PLACEHOLDER_KEYS.has(key)) found.add(key);
    return match;
  });
  return found;
};

/** ¿La plantilla incluye las credenciales? (el backend no guarda una que no las tenga) */
export const includesCredentials = (body) => {
  const used = usedPlaceholders(body);
  return used.has('CREDENCIALES') || (used.has('USUARIO') && used.has('CONTRASENA'));
};

/** Marcadores escritos que el sistema no reconoce (para avisar en el editor) */
export const unknownPlaceholders = (body) => {
  const unknown = new Set();
  String(body || '').replace(PLACEHOLDER_REGEX, (match, inner) => {
    if (!PLACEHOLDER_KEYS.has(normalizeKey(inner))) unknown.add(match);
    return match;
  });
  return [...unknown];
};

const firstName = (fullName) => String(fullName || '').trim().split(/\s+/)[0] || '';

/**
 * Mensaje final. password = null → no se incluye la contraseña.
 * @param {string} body
 * @param {{ full_name, email, referral_code, download_url, password }} data
 */
export const renderTemplate = (body, data = {}) => {
  const hasPassword = Boolean(data.password);
  const passwordText = hasPassword ? data.password : PASSWORD_NOT_INCLUDED;
  const credentials = [
    `👤 Usuario: ${data.email || ''}`,
    `🔑 Contraseña: ${passwordText}`,
    ...(hasPassword ? [] : [FORGOT_PASSWORD_HINT])
  ].join('\n');

  const values = {
    'NOMBRE DEL CLIENTE': String(data.full_name || '').trim(),
    NOMBRE: firstName(data.full_name),
    'ENLACE DE DESCARGA': data.download_url || '',
    CREDENCIALES: credentials,
    USUARIO: data.email || '',
    CONTRASENA: passwordText,
    'CODIGO DE REFERIDO': data.referral_code || ''
  };

  return String(body || '').replace(PLACEHOLDER_REGEX, (match, inner) => {
    const key = normalizeKey(inner);
    return Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match;
  });
};

/** Datos de ejemplo para la vista previa del editor de plantillas */
export const SAMPLE_CUSTOMER = {
  full_name: 'María López Huamán',
  email: 'maria.lopez@gmail.com',
  referral_code: 'ALO1234',
  password: 'kmtr4827'
};

// ------------------------------------------------------------
// Celular
// ------------------------------------------------------------

/** Igual que el backend: 9 dígitos que empiezan con 9 → Perú (51…) */
export const toWhatsAppNumber = (value) => {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.length === 9 && digits.startsWith('9')) return `51${digits}`;
  if (digits.length >= 10 && digits.length <= 15) return digits;
  return null;
};

/** "51987654321" → "+51 987 654 321" */
export const formatWhatsAppNumber = (value) => {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('51')) {
    return `+51 ${digits.slice(2, 5)} ${digits.slice(5, 8)} ${digits.slice(8)}`;
  }
  if (digits.length === 9) return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
  return digits ? `+${digits}` : '';
};

/** WhatsApp Web (para quien no tiene la App de escritorio) */
export const buildWhatsAppWebUrl = (number, message) =>
  `https://web.whatsapp.com/send?phone=${number}&text=${encodeURIComponent(message || '')}`;

// ------------------------------------------------------------
// Fechas (hora de Lima)
// ------------------------------------------------------------

const dateTimeFormatter = new Intl.DateTimeFormat('es-PE', {
  timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric',
  hour: 'numeric', minute: '2-digit', hour12: true
});
const dateFormatter = new Intl.DateTimeFormat('es-PE', {
  timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric'
});

export const formatDateTime = (value) => (value ? dateTimeFormatter.format(new Date(value)) : '—');
export const formatDay = (value) => (value ? dateFormatter.format(new Date(value)) : '—');

// ------------------------------------------------------------
// Estado de App de una fila (listado de clientes / evento del socket)
// ------------------------------------------------------------

/** Campos app_* del listado de clientes (también los trae el aviso en vivo) */
export const APP_ACCESS_FIELDS = [
  'app_status', 'app_activated_at', 'app_last_send_id', 'app_last_send_status', 'app_last_prepared_at',
  'app_sent_at', 'app_delivered_at', 'app_failed_at', 'app_error_reason', 'app_attempts', 'app_pending_prepared_at'
];

export const pickAppAccess = (source = {}) =>
  Object.fromEntries(APP_ACCESS_FIELDS.map((key) => [key, source[key] ?? null]));
