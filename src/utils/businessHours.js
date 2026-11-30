// ============================================================
// BUSINESS HOURS - Utilidades del horario de atención.
// Todas las horas se interpretan en America/Lima (UTC-5, sin horario
// de verano), sin depender de la zona horaria del dispositivo.
// El horario usa la convención de Date#getDay: 0 = Domingo ... 6 = Sábado.
// ============================================================

const LIMA_OFFSET_MS = -5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const DAY_LABELS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const DAY_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

// Lunes primero (orden habitual en Perú)
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

const pad2 = (n) => String(n).padStart(2, '0');

export const timeToMinutes = (time) => {
  const [h, m] = String(time || '00:00').split(':').map(Number);
  return h * 60 + m;
};

export const minutesToTime = (minutes) => `${pad2(Math.floor(minutes / 60))}:${pad2(minutes % 60)}`;

/**
 * "07:00" -> "7:00 a. m."  |  "21:30" -> "9:30 p. m."
 */
export const formatTimeLabel = (time) => {
  const minutes = timeToMinutes(time);
  const h24 = Math.floor(minutes / 60);
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${pad2(minutes % 60)} ${h24 < 12 ? 'a. m.' : 'p. m.'}`;
};

/**
 * Partes de "ahora" en Lima a partir de un timestamp (ms).
 */
export const getLimaParts = (nowMs = Date.now()) => {
  const lima = new Date(nowMs + LIMA_OFFSET_MS);
  return {
    dateStr: `${lima.getUTCFullYear()}-${pad2(lima.getUTCMonth() + 1)}-${pad2(lima.getUTCDate())}`,
    day: lima.getUTCDay(),
    minutes: lima.getUTCHours() * 60 + lima.getUTCMinutes()
  };
};

const dateStrToUTC = (dateStr) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};

export const addDays = (dateStr, days) => {
  const next = new Date(dateStrToUTC(dateStr).getTime() + days * DAY_MS);
  return `${next.getUTCFullYear()}-${pad2(next.getUTCMonth() + 1)}-${pad2(next.getUTCDate())}`;
};

export const dayOfDateStr = (dateStr) => dateStrToUTC(dateStr).getUTCDay();

export const getDayConfig = (schedule, day) => (schedule || []).find((d) => d.day === day) || null;

/**
 * Estado actual de atención.
 * @returns {{ isOpen: boolean, today: object|null, nextOpen: object|null }}
 */
export const computeStatus = (schedule, nowMs = Date.now()) => {
  const now = getLimaParts(nowMs);
  const today = getDayConfig(schedule, now.day);
  const isOpen = Boolean(
    today && today.is_open &&
    now.minutes >= timeToMinutes(today.open_time) &&
    now.minutes < timeToMinutes(today.close_time)
  );

  let nextOpen = null;
  if (!isOpen) {
    for (let offset = 0; offset <= 7; offset++) {
      const dateStr = addDays(now.dateStr, offset);
      const conf = getDayConfig(schedule, dayOfDateStr(dateStr));
      if (!conf || !conf.is_open) continue;
      if (offset === 0 && timeToMinutes(conf.open_time) <= now.minutes) continue;
      nextOpen = { dateStr, day: conf.day, time: conf.open_time, daysFromToday: offset };
      break;
    }
  }

  return { isOpen, today, nextOpen };
};

/**
 * Texto de la próxima apertura: "Abrimos hoy a las 7:00 a. m.", "mañana", "el lunes".
 */
export const describeNextOpen = (nextOpen) => {
  if (!nextOpen) return 'Por ahora no tenemos horario de atención disponible.';
  const when = nextOpen.daysFromToday === 0
    ? 'hoy'
    : nextOpen.daysFromToday === 1
      ? 'mañana'
      : `el ${DAY_LABELS[nextOpen.day].toLowerCase()}`;
  return `Abrimos ${when} a las ${formatTimeLabel(nextOpen.time)}`;
};

/**
 * Resumen del horario semanal agrupando días consecutivos (lunes primero)
 * con el mismo horario: ["Lun – Sáb: 8:00 a. m. – 7:00 p. m.", "Dom: 9:00 a. m. – 1:00 p. m."].
 * Los días cerrados no aparecen.
 */
export const summarizeSchedule = (schedule) => {
  const groups = [];
  WEEK_ORDER.forEach((day) => {
    const conf = getDayConfig(schedule, day);
    const prev = groups[groups.length - 1];
    if (!conf || !conf.is_open) {
      if (prev) prev.closedAfter = true;
      return;
    }
    if (prev && !prev.closedAfter && prev.open === conf.open_time && prev.close === conf.close_time) {
      prev.last = day;
    } else {
      groups.push({ first: day, last: day, open: conf.open_time, close: conf.close_time, closedAfter: false });
    }
  });
  return groups.map((g) => {
    const days = g.first === g.last ? DAY_SHORT[g.first] : `${DAY_SHORT[g.first]} – ${DAY_SHORT[g.last]}`;
    return `${days}: ${formatTimeLabel(g.open)} – ${formatTimeLabel(g.close)}`;
  });
};

/**
 * Une dos frases sin duplicar el punto final ("7:00 a. m." + "Puedes…").
 */
export const joinSentences = (first, second) => {
  const a = String(first || '').trim();
  return `${a}${a.endsWith('.') ? '' : '.'} ${second}`;
};

/**
 * Horas disponibles (HH:MM) para un día: dentro de [apertura, cierre),
 * en intervalos de slotMinutes y, si es hoy, con al menos leadMinutes de anticipación.
 */
export const buildTimeSlots = (dayConf, dateStr, nowMs, { slotMinutes = 30, leadMinutes = 30 } = {}) => {
  if (!dayConf || !dayConf.is_open) return [];
  const open = timeToMinutes(dayConf.open_time);
  const close = timeToMinutes(dayConf.close_time);
  const now = getLimaParts(nowMs);

  let start = open;
  if (dateStr === now.dateStr) {
    const earliest = now.minutes + leadMinutes;
    if (earliest > open) {
      start = open + Math.ceil((earliest - open) / slotMinutes) * slotMinutes;
    }
  } else if (dateStr < now.dateStr) {
    return [];
  }

  const slots = [];
  for (let m = start; m < close; m += slotMinutes) slots.push(minutesToTime(m));
  return slots;
};

/**
 * Fechas que el cliente puede elegir (hoy + maxDaysAhead días), con sus horas.
 */
export const buildDateOptions = (schedule, nowMs, { maxDaysAhead = 7, slotMinutes = 30, leadMinutes = 30 } = {}) => {
  const now = getLimaParts(nowMs);
  const options = [];
  for (let offset = 0; offset <= maxDaysAhead; offset++) {
    const dateStr = addDays(now.dateStr, offset);
    const day = dayOfDateStr(dateStr);
    const conf = getDayConfig(schedule, day);
    const slots = buildTimeSlots(conf, dateStr, nowMs, { slotMinutes, leadMinutes });
    const [, m, d] = dateStr.split('-').map(Number);
    options.push({
      dateStr,
      day,
      label: offset === 0 ? 'Hoy' : offset === 1 ? 'Mañana' : DAY_SHORT[day],
      dayNumber: d,
      monthShort: MONTHS_SHORT[m - 1],
      isOpenDay: Boolean(conf && conf.is_open),
      slots
    });
  }
  return options;
};

/**
 * "sábado 29 de noviembre, 8:30 a. m."
 */
export const formatScheduleLabel = (dateStr, time) => {
  const [, m, d] = dateStr.split('-').map(Number);
  const day = dayOfDateStr(dateStr);
  return `${DAY_LABELS[day].toLowerCase()} ${d} de ${MONTHS[m - 1]}, ${formatTimeLabel(time)}`;
};

/**
 * ISO (UTC) guardado en orders.scheduled_at -> { dateStr, time } en Lima.
 */
export const isoToLimaSchedule = (iso) => {
  if (!iso) return null;
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return null;
  const parts = getLimaParts(ms);
  return { dateStr: parts.dateStr, time: minutesToTime(parts.minutes) };
};

/**
 * "sábado 29 de noviembre, 8:30 a. m." a partir del ISO guardado.
 */
export const formatScheduledAt = (iso) => {
  const s = isoToLimaSchedule(iso);
  return s ? formatScheduleLabel(s.dateStr, s.time) : '';
};

/**
 * Versión corta para tablas: "sáb 29/11 · 8:30 a. m."
 */
export const formatScheduledAtShort = (iso) => {
  const s = isoToLimaSchedule(iso);
  if (!s) return '';
  const [, m, d] = s.dateStr.split('-').map(Number);
  return `${DAY_SHORT[dayOfDateStr(s.dateStr)].toLowerCase()} ${pad2(d)}/${pad2(m)} · ${formatTimeLabel(s.time)}`;
};

/**
 * "jueves 26 de noviembre" para un "YYYY-MM-DD".
 */
export const formatDateLong = (dateStr) => {
  const [, m, d] = dateStr.split('-').map(Number);
  return `${DAY_LABELS[dayOfDateStr(dateStr)].toLowerCase()} ${d} de ${MONTHS[m - 1]}`;
};

/**
 * "Hoy" / "Mañana" / "Ayer" respecto a hoy en Lima, o null si es otro día.
 */
export const relativeDayLabel = (dateStr, nowMs = Date.now()) => {
  const today = getLimaParts(nowMs).dateStr;
  if (dateStr === today) return 'Hoy';
  if (dateStr === addDays(today, 1)) return 'Mañana';
  if (dateStr === addDays(today, -1)) return 'Ayer';
  return null;
};

/**
 * Datos de entrega de un pedido programado para mostrarlo en listas:
 * { dateStr, time, timeLabel, relative, dayShort: "Jue 26/11", isPast }
 */
export const describeScheduledAt = (iso, nowMs = Date.now()) => {
  const s = isoToLimaSchedule(iso);
  if (!s) return null;
  const [, m, d] = s.dateStr.split('-').map(Number);
  return {
    ...s,
    timeLabel: formatTimeLabel(s.time),
    relative: relativeDayLabel(s.dateStr, nowMs),
    dayShort: `${DAY_SHORT[dayOfDateStr(s.dateStr)]} ${pad2(d)}/${pad2(m)}`,
    isPast: new Date(iso).getTime() < nowMs
  };
};

/**
 * ¿Un pedido programado ya pasó su hora y todavía no sale a reparto?
 */
export const isScheduledOrderLate = (order, nowMs = Date.now()) => {
  const status = order?.order_status || order?.status;
  return Boolean(
    order?.scheduled_at &&
    !['ENTREGADO', 'CANCELADO', 'EN_CAMINO'].includes(status) &&
    new Date(order.scheduled_at).getTime() < nowMs
  );
};

/**
 * ¿La fecha/hora elegida sigue siendo futura? (el cliente pudo tardar en confirmar)
 */
export const isScheduleStillValid = (schedule, selection, nowMs, opts) => {
  if (!selection) return false;
  const conf = getDayConfig(schedule, dayOfDateStr(selection.dateStr));
  const slots = buildTimeSlots(conf, selection.dateStr, nowMs, { ...opts, leadMinutes: 0 });
  return slots.includes(selection.time);
};

// ------------------------------------------------------------
// Contacto
// ------------------------------------------------------------

const onlyDigits = (value) => String(value || '').replace(/\D/g, '');

/**
 * Número en formato internacional para Perú: 9 dígitos -> 51XXXXXXXXX.
 */
export const toInternationalNumber = (value) => {
  const digits = onlyDigits(value);
  if (digits.length === 9 && digits.startsWith('9')) return `51${digits}`;
  return digits;
};

export const buildWhatsAppUrl = (number, message = '') => {
  const intl = toInternationalNumber(number);
  if (!intl) return null;
  const text = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${intl}${text}`;
};

export const buildTelUrl = (number) => {
  const digits = onlyDigits(number);
  if (!digits) return null;
  return digits.length === 9 && digits.startsWith('9') ? `tel:+51${digits}` : `tel:${digits}`;
};

/**
 * "990242448" -> "990 242 448"
 */
export const formatPhoneDisplay = (value) => {
  const digits = onlyDigits(value);
  if (digits.length === 9) return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
  return digits;
};
