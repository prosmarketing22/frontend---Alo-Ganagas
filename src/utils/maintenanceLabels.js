// Etiquetas del registro técnico de mantenimiento (repartidor, configuración y reportes).

export const MAINTENANCE_RESULTS = {
  OK: { label: 'Todo OK', short: 'OK', tone: 'green', icon: 'checkCircleFilled' },
  CON_DEFECTO: { label: 'Con defectos', short: 'Con defectos', tone: 'amber', icon: 'alert' },
  INOPERATIVO: { label: 'Inoperativo', short: 'Inoperativo', tone: 'red', icon: 'xCircleFilled' }
};

export const MAINTENANCE_SEVERITIES = {
  LEVE: { label: 'Leve', tone: 'green' },
  MODERADO: { label: 'Moderado', tone: 'amber' },
  GRAVE: { label: 'Grave', tone: 'red' },
  CRITICO: { label: 'Crítico', tone: 'darkred' }
};

export const PHOTO_SLOTS = [
  { key: 'ANTES', label: 'Antes' },
  { key: 'PROBLEMA', label: 'Problema' },
  { key: 'DESPUES', label: 'Después' }
];

export const FIELD_MODES = {
  REQUIRED: 'Obligatorio',
  OPTIONAL: 'Opcional',
  HIDDEN: 'No se pide'
};

export const CHECKLIST_ITEM_TYPES = {
  TEXT: { label: 'Texto libre', hint: 'El técnico escribe la respuesta' },
  CHOICE: { label: 'Una u otra', hint: 'Marca una de dos respuestas' },
  SELECT: { label: 'Lista desplegable', hint: 'Elige de una lista' }
};

export const FOLLOW_UP_STATUS = {
  PENDIENTE: { label: 'Seguimiento pendiente', tone: 'amber' },
  ATENDIDO: { label: 'Seguimiento atendido', tone: 'green' }
};

export const formatMoney = (value) => `S/ ${(Number(value) || 0).toFixed(2)}`;

export const formatDuration = (minutes) => {
  const m = Number(minutes) || 0;
  if (m <= 0) return '—';
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `${h} h ${rest} min` : `${h} h`;
};

/** "2026-12-26" → "26/12/2026" sin pasar por Date (evita desfases de zona horaria). */
export const formatDateOnly = (value) => {
  if (!value) return '—';
  const text = String(value).slice(0, 10);
  const [y, m, d] = text.split('-');
  return y && m && d ? `${d}/${m}/${y}` : text;
};

/** Fecha (dd/mm/aaaa) de un timestamp, en hora de Lima. */
export const formatDateLima = (value) => {
  if (!value) return '—';
  return new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric'
  }).format(new Date(value));
};

export const formatDateTimeLima = (value) => {
  if (!value) return '—';
  return new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  }).format(new Date(value));
};
