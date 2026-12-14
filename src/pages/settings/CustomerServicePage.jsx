// ============================================================
// CUSTOMER SERVICE PAGE - Horario de atención y canales de contacto
// Solo GERENTE. Lo configurado aquí lo ve el cliente en el portal/APK:
//  - Estado "Estamos atendiendo" / "Fuera de horario de atención"
//  - "Programar pedido" (fecha y hora dentro del horario)
//  - Botones de WhatsApp y Llamar
// ============================================================
import { useCallback, useEffect, useMemo, useState } from 'react';
import { customerServiceService } from '../../services/customerServiceService';
import { invalidateCustomerServiceCache } from '../../hooks/useCustomerService';
import {
  DAY_LABELS,
  WEEK_ORDER,
  computeStatus,
  describeNextOpen,
  joinSentences,
  formatTimeLabel,
  timeToMinutes,
  buildWhatsAppUrl,
  buildTelUrl,
  formatPhoneDisplay
} from '../../utils/businessHours';
import '../../styles/components/catalogs.css';
import './CustomerServicePage.css';

const COPY_PRESETS = [
  { key: 'all', label: 'Todos', days: [0, 1, 2, 3, 4, 5, 6] },
  { key: 'weekdays', label: 'Lun a Vie', days: [1, 2, 3, 4, 5] },
  { key: 'weekend', label: 'Sáb y Dom', days: [6, 0] }
];

// Tipos de producto del catálogo del cliente (mismas claves que products.product_type)
const CATALOG_TYPE_LABELS = {
  BALON_GAS: 'Balones de gas',
  BIDON_AGUA: 'Bidones de agua',
  ACCESORIO: 'Accesorios',
  LIMPIEZA_HOGAR: 'Limpieza del hogar'
};

const emptyForm = {
  schedule: [],
  phone_number: '',
  whatsapp_number: '',
  whatsapp_message: '',
  max_days_ahead: 7,
  catalog: [],
  delivery_eta: { min: 30, max: 60 }
};

const toForm = (data) => ({
  schedule: (data?.schedule || []).map((d) => ({ ...d })),
  phone_number: data?.phone_number || '',
  whatsapp_number: data?.whatsapp_number || '',
  whatsapp_message: data?.whatsapp_message || '',
  max_days_ahead: data?.max_days_ahead || 7,
  catalog: (data?.catalog?.categories || []).map((c) => ({ ...c })),
  delivery_eta: { min: data?.delivery_eta?.min ?? 30, max: data?.delivery_eta?.max ?? 60 }
});

const getDayError = (day) => {
  if (!day.is_open) return null;
  if (!day.open_time || !day.close_time) return 'Completa ambas horas';
  if (timeToMinutes(day.close_time) <= timeToMinutes(day.open_time)) {
    return 'El cierre debe ser posterior a la apertura';
  }
  return null;
};

const onlyDigits = (v) => String(v || '').replace(/\D/g, '');

export const CustomerServicePage = () => {
  const [form, setForm] = useState(emptyForm);
  const [saved, setSaved] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [copyFrom, setCopyFrom] = useState(null); // día origen del panel "Copiar a…"
  const [copyTargets, setCopyTargets] = useState([]);
  const [nowMs, setNowMs] = useState(Date.now());

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await customerServiceService.get();
      const next = toForm(res?.data);
      setForm(next);
      setSaved(next);
    } catch (err) {
      setError('No se pudo cargar la configuración: ' + (err.message || ''));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const isDirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(saved), [form, saved]);
  const status = useMemo(() => computeStatus(form.schedule, nowMs), [form.schedule, nowMs]);
  const dayErrors = useMemo(() => {
    const map = {};
    form.schedule.forEach((d) => { map[d.day] = getDayError(d); });
    return map;
  }, [form.schedule]);
  const hasDayErrors = Object.values(dayErrors).some(Boolean);
  const openDaysCount = form.schedule.filter((d) => d.is_open).length;

  const clearMessages = () => {
    setSuccess(null);
    setError(null);
  };

  const updateDay = (day, patch) => {
    clearMessages();
    setForm((prev) => ({
      ...prev,
      schedule: prev.schedule.map((d) => (d.day === day ? { ...d, ...patch } : d))
    }));
  };

  const updateField = (field, value) => {
    clearMessages();
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const moveCategory = (index, delta) => {
    clearMessages();
    setForm((prev) => {
      const next = [...prev.catalog];
      const target = index + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, catalog: next };
    });
  };

  const updateCategory = (type, patch) => {
    clearMessages();
    setForm((prev) => ({
      ...prev,
      catalog: prev.catalog.map((c) => (c.type === type ? { ...c, ...patch } : c))
    }));
  };

  const updateEta = (field, value) => {
    clearMessages();
    setForm((prev) => ({ ...prev, delivery_eta: { ...prev.delivery_eta, [field]: value === '' ? '' : Number(value) } }));
  };

  const openCopyPanel = (day) => {
    if (copyFrom === day) {
      setCopyFrom(null);
      return;
    }
    setCopyFrom(day);
    setCopyTargets([]);
  };

  const toggleCopyTarget = (day) => {
    setCopyTargets((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  };

  const applyPreset = (days) => {
    setCopyTargets(days.filter((d) => d !== copyFrom));
  };

  const applyCopy = () => {
    const source = form.schedule.find((d) => d.day === copyFrom);
    if (!source || copyTargets.length === 0) return;
    clearMessages();
    setForm((prev) => ({
      ...prev,
      schedule: prev.schedule.map((d) => (
        copyTargets.includes(d.day)
          ? { ...d, is_open: source.is_open, open_time: source.open_time, close_time: source.close_time }
          : d
      ))
    }));
    const names = WEEK_ORDER.filter((d) => copyTargets.includes(d)).map((d) => DAY_LABELS[d]).join(', ');
    setSuccess(`Horario de ${DAY_LABELS[copyFrom]} copiado a: ${names}. Recuerda guardar los cambios.`);
    setCopyFrom(null);
    setCopyTargets([]);
  };

  const handleSave = async () => {
    clearMessages();
    if (hasDayErrors) {
      setError('Revisa los días marcados en rojo antes de guardar.');
      return;
    }
    const phone = onlyDigits(form.phone_number);
    const whatsapp = onlyDigits(form.whatsapp_number);
    if (phone.length < 6 || phone.length > 15) {
      setError('Ingresa un número de llamadas válido (ej.: 990242448).');
      return;
    }
    if (whatsapp.length < 6 || whatsapp.length > 15) {
      setError('Ingresa un número de WhatsApp válido (ej.: 990242448).');
      return;
    }
    const days = Number(form.max_days_ahead);
    if (!Number.isInteger(days) || days < 1 || days > 30) {
      setError('Los días de anticipación deben estar entre 1 y 30.');
      return;
    }
    const etaMin = Number(form.delivery_eta.min);
    const etaMax = Number(form.delivery_eta.max);
    if (!Number.isInteger(etaMin) || !Number.isInteger(etaMax) || etaMin < 1 || etaMax > 600 || etaMin > etaMax) {
      setError('El tiempo estimado de entrega debe estar entre 1 y 600 minutos (el mínimo no puede superar al máximo).');
      return;
    }
    if (!form.catalog.some((c) => c.visible !== false)) {
      setError('Deja al menos una categoría visible en el catálogo del cliente.');
      return;
    }
    if (form.catalog.some((c) => !String(c.title || '').trim())) {
      setError('Cada categoría del catálogo necesita un título.');
      return;
    }

    setSaving(true);
    try {
      const res = await customerServiceService.update({
        schedule: form.schedule,
        phone_number: phone,
        whatsapp_number: whatsapp,
        whatsapp_message: form.whatsapp_message.trim(),
        max_days_ahead: days,
        catalog: {
          categories: form.catalog.map((c) => ({
            type: c.type,
            title: String(c.title || '').trim(),
            subtitle: String(c.subtitle || '').trim(),
            visible: c.visible !== false
          }))
        },
        delivery_eta: { min: etaMin, max: etaMax }
      });
      const next = toForm(res?.data);
      setForm(next);
      setSaved(next);
      invalidateCustomerServiceCache();
      setSuccess('Cambios guardados. Los clientes ya ven el nuevo horario y los nuevos números.');
    } catch (err) {
      setError('Error al guardar: ' + (err.message || 'intenta nuevamente'));
    } finally {
      setSaving(false);
    }
  };

  const whatsappTestUrl = buildWhatsAppUrl(form.whatsapp_number, form.whatsapp_message);
  const telTestUrl = buildTelUrl(form.phone_number);

  return (
    <div className="catalog-page cs-page">
      <div className="catalog-header">
        <div>
          <h1 className="catalog-title">Horario y Atención</h1>
          <p className="catalog-subtitle">
            Define el horario de atención día por día y los números de WhatsApp y llamadas
            que ve el cliente en la app.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="cs-page__state">Cargando configuración…</div>
      ) : saved.schedule.length === 0 ? (
        <div className="cs-page__state">
          <p>{error || 'No se pudo cargar la configuración.'}</p>
          <button type="button" className="cs-btn cs-btn--primary" onClick={load}>Reintentar</button>
        </div>
      ) : (
        <>
          {/* Vista previa del estado que ve el cliente */}
          <div className={`cs-status ${status.isOpen ? 'cs-status--open' : 'cs-status--closed'}`}>
            <div className="cs-status__text">
              <span className="cs-status__label">Así lo ve el cliente ahora (hora de Lima)</span>
              <strong className="cs-status__title">
                {status.isOpen ? '🟢 Estamos atendiendo' : '🔴 Fuera de horario de atención'}
              </strong>
              <span className="cs-status__detail">
                {status.isOpen
                  ? `Hoy hasta las ${formatTimeLabel(status.today.close_time)}`
                  : joinSentences(describeNextOpen(status.nextOpen), 'El cliente puede programar su pedido.')}
              </span>
            </div>
            {isDirty && <span className="cs-status__badge">Sin guardar</span>}
          </div>

          <div className="cs-grid">
            {/* ===== HORARIO SEMANAL ===== */}
            <section className="cs-card cs-card--schedule">
              <header className="cs-card__header">
                <div>
                  <h2 className="cs-card__title">Horario semanal</h2>
                  <p className="cs-card__hint">
                    {openDaysCount === 0
                      ? 'Todos los días están cerrados: los clientes solo verán "Fuera de horario".'
                      : `Atiendes ${openDaysCount} de 7 días. Usa "Copiar a…" para repetir un horario.`}
                  </p>
                </div>
              </header>

              <div className="cs-schedule">
                {WEEK_ORDER.map((dayNum) => {
                  const day = form.schedule.find((d) => d.day === dayNum);
                  if (!day) return null;
                  const dayError = dayErrors[dayNum];
                  const isCopySource = copyFrom === dayNum;
                  return (
                    <div key={dayNum} className={`cs-day${day.is_open ? '' : ' cs-day--closed'}${dayError ? ' cs-day--error' : ''}${isCopySource ? ' cs-day--copying' : ''}`}>
                      <div className="cs-day__row">
                        <span className="cs-day__name">{DAY_LABELS[dayNum]}</span>

                        <label className="cs-switch" title={day.is_open ? 'Abierto' : 'Cerrado'}>
                          <input
                            type="checkbox"
                            checked={day.is_open}
                            onChange={(e) => updateDay(dayNum, { is_open: e.target.checked })}
                            aria-label={`${DAY_LABELS[dayNum]}: ${day.is_open ? 'abierto' : 'cerrado'}`}
                          />
                          <span className="cs-switch__track"><span className="cs-switch__thumb" /></span>
                          <span className="cs-switch__label">{day.is_open ? 'Abierto' : 'Cerrado'}</span>
                        </label>

                        <div className="cs-day__times">
                          <label className="cs-time">
                            <span className="cs-time__label">Apertura</span>
                            <input
                              type="time"
                              value={day.open_time}
                              disabled={!day.is_open}
                              onChange={(e) => updateDay(dayNum, { open_time: e.target.value })}
                            />
                          </label>
                          <span className="cs-day__sep" aria-hidden="true">–</span>
                          <label className="cs-time">
                            <span className="cs-time__label">Cierre</span>
                            <input
                              type="time"
                              value={day.close_time}
                              disabled={!day.is_open}
                              onChange={(e) => updateDay(dayNum, { close_time: e.target.value })}
                            />
                          </label>
                        </div>

                        <button
                          type="button"
                          className={`cs-day__copy${isCopySource ? ' cs-day__copy--active' : ''}`}
                          onClick={() => openCopyPanel(dayNum)}
                          aria-expanded={isCopySource}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="9" y="9" width="13" height="13" rx="2" />
                            <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
                          </svg>
                          Copiar a…
                        </button>
                      </div>

                      {dayError && <p className="cs-day__error">{dayError}</p>}

                      {isCopySource && (
                        <div className="cs-copy">
                          <p className="cs-copy__title">
                            Copiar <strong>
                              {day.is_open
                                ? `${DAY_LABELS[dayNum]} (${day.open_time} – ${day.close_time})`
                                : `${DAY_LABELS[dayNum]} (cerrado)`}
                            </strong> a:
                          </p>
                          <div className="cs-copy__presets">
                            {COPY_PRESETS.map((p) => (
                              <button key={p.key} type="button" className="cs-chip cs-chip--ghost" onClick={() => applyPreset(p.days)}>
                                {p.label}
                              </button>
                            ))}
                          </div>
                          <div className="cs-copy__days">
                            {WEEK_ORDER.filter((d) => d !== dayNum).map((d) => (
                              <label key={d} className={`cs-chip${copyTargets.includes(d) ? ' cs-chip--selected' : ''}`}>
                                <input
                                  type="checkbox"
                                  checked={copyTargets.includes(d)}
                                  onChange={() => toggleCopyTarget(d)}
                                />
                                {DAY_LABELS[d]}
                              </label>
                            ))}
                          </div>
                          <div className="cs-copy__actions">
                            <button type="button" className="cs-btn cs-btn--ghost" onClick={() => setCopyFrom(null)}>
                              Cancelar
                            </button>
                            <button
                              type="button"
                              className="cs-btn cs-btn--primary"
                              onClick={applyCopy}
                              disabled={copyTargets.length === 0}
                            >
                              Aplicar a {copyTargets.length} día{copyTargets.length === 1 ? '' : 's'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <div className="cs-side">
              {/* ===== CANALES DE CONTACTO ===== */}
              <section className="cs-card">
                <header className="cs-card__header">
                  <div>
                    <h2 className="cs-card__title">Canales de contacto</h2>
                    <p className="cs-card__hint">Botones "WhatsApp" y "Llamar" del inicio del cliente.</p>
                  </div>
                </header>

                <label className="cs-field">
                  <span className="cs-field__label">
                    <span className="cs-field__icon cs-field__icon--wa" aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.42.25-.7.25-1.29.17-1.42-.07-.12-.27-.2-.57-.35zM12.04 21.5h-.01a9.45 9.45 0 01-4.82-1.32l-.35-.21-3.58.94.96-3.49-.23-.36a9.43 9.43 0 01-1.45-5.03c0-5.22 4.25-9.47 9.48-9.47 2.53 0 4.91.99 6.7 2.78a9.41 9.41 0 012.77 6.7c0 5.22-4.25 9.46-9.47 9.46zm8.06-17.53A11.33 11.33 0 0012.04.63C5.76.63.65 5.74.65 12.02c0 2.01.52 3.97 1.52 5.69L.55 23.63l6.05-1.59a11.37 11.37 0 005.43 1.38h.01c6.28 0 11.39-5.11 11.39-11.39 0-3.04-1.18-5.9-3.33-8.06z" /></svg>
                    </span>
                    Número de WhatsApp
                  </span>
                  <div className="cs-input-group">
                    <span className="cs-input-group__prefix">+51</span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      value={form.whatsapp_number}
                      maxLength={15}
                      onChange={(e) => updateField('whatsapp_number', onlyDigits(e.target.value))}
                      placeholder="990242448"
                    />
                  </div>
                </label>

                <label className="cs-field">
                  <span className="cs-field__label">Mensaje inicial de WhatsApp (opcional)</span>
                  <textarea
                    value={form.whatsapp_message}
                    maxLength={300}
                    rows={2}
                    onChange={(e) => updateField('whatsapp_message', e.target.value)}
                    placeholder="Hola Aló Ganagas, quisiera hacer un pedido."
                  />
                  <span className="cs-field__counter">{form.whatsapp_message.length}/300</span>
                </label>

                <label className="cs-field">
                  <span className="cs-field__label">
                    <span className="cs-field__icon cs-field__icon--call" aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.13.96.36 1.9.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0122 16.92z" /></svg>
                    </span>
                    Número para llamadas
                  </span>
                  <div className="cs-input-group">
                    <span className="cs-input-group__prefix">+51</span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      value={form.phone_number}
                      maxLength={15}
                      onChange={(e) => updateField('phone_number', onlyDigits(e.target.value))}
                      placeholder="990242448"
                    />
                  </div>
                </label>

                <div className="cs-test">
                  <span className="cs-test__label">Probar:</span>
                  {whatsappTestUrl && (
                    <a className="cs-test__link cs-test__link--wa" href={whatsappTestUrl} target="_blank" rel="noopener noreferrer">
                      WhatsApp {formatPhoneDisplay(form.whatsapp_number)}
                    </a>
                  )}
                  {telTestUrl && (
                    <a className="cs-test__link" href={telTestUrl}>
                      Llamar {formatPhoneDisplay(form.phone_number)}
                    </a>
                  )}
                </div>
              </section>

              {/* ===== PEDIDOS PROGRAMADOS ===== */}
              <section className="cs-card">
                <header className="cs-card__header">
                  <div>
                    <h2 className="cs-card__title">Pedidos programados</h2>
                    <p className="cs-card__hint">
                      El cliente elige fecha y hora dentro del horario de atención, en intervalos de 30 minutos.
                    </p>
                  </div>
                </header>
                <label className="cs-field cs-field--inline">
                  <span className="cs-field__label">Días máximos de anticipación</span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={form.max_days_ahead}
                    onChange={(e) => updateField('max_days_ahead', e.target.value === '' ? '' : Number(e.target.value))}
                  />
                </label>
                <div className="cs-eta">
                  <span className="cs-field__label">Tiempo estimado de "Entrega lo antes posible"</span>
                  <div className="cs-eta__inputs">
                    <input
                      type="number"
                      min={1}
                      max={600}
                      value={form.delivery_eta.min}
                      onChange={(e) => updateEta('min', e.target.value)}
                      aria-label="Minutos mínimos"
                    />
                    <span>a</span>
                    <input
                      type="number"
                      min={1}
                      max={600}
                      value={form.delivery_eta.max}
                      onChange={(e) => updateEta('max', e.target.value)}
                      aria-label="Minutos máximos"
                    />
                    <span>min</span>
                  </div>
                  <small className="cs-eta__preview">
                    El cliente verá: "Entrega lo antes posible (Tiempo estimado: {form.delivery_eta.min || '?'} - {form.delivery_eta.max || '?'} min)"
                  </small>
                </div>
              </section>
            </div>
          </div>

          {/* ===== CATÁLOGO DEL CLIENTE ===== */}
          <section className="cs-card cs-catalog">
            <header className="cs-card__header">
              <div>
                <h2 className="cs-card__title">Catálogo de "Hacer Pedido"</h2>
                <p className="cs-card__hint">
                  Ordena qué tipo de producto ve primero el cliente al hacer su pedido. Si dejas la descripción
                  vacía, se arma sola con los productos activos (marcas, tipos y capacidades).
                </p>
              </div>
            </header>
            <ol className="cs-catalog__list">
              {form.catalog.map((category, index) => (
                <li key={category.type} className={`cs-catalog__item ${category.visible === false ? 'is-hidden' : ''}`}>
                  <span className="cs-catalog__pos">{index + 1}</span>
                  <div className="cs-catalog__move">
                    <button type="button" onClick={() => moveCategory(index, -1)} disabled={index === 0} aria-label={`Subir ${CATALOG_TYPE_LABELS[category.type]}`}>▲</button>
                    <button type="button" onClick={() => moveCategory(index, 1)} disabled={index === form.catalog.length - 1} aria-label={`Bajar ${CATALOG_TYPE_LABELS[category.type]}`}>▼</button>
                  </div>
                  <div className="cs-catalog__fields">
                    <span className="cs-catalog__type">{CATALOG_TYPE_LABELS[category.type] || category.type}</span>
                    <label className="cs-field">
                      <span className="cs-field__label">Título</span>
                      <input
                        value={category.title}
                        maxLength={40}
                        onChange={(e) => updateCategory(category.type, { title: e.target.value })}
                      />
                    </label>
                    <label className="cs-field">
                      <span className="cs-field__label">Descripción (opcional)</span>
                      <input
                        value={category.subtitle}
                        maxLength={80}
                        placeholder="Automática según los productos"
                        onChange={(e) => updateCategory(category.type, { subtitle: e.target.value })}
                      />
                    </label>
                  </div>
                  <label className="cs-chip cs-catalog__visible">
                    <input
                      type="checkbox"
                      checked={category.visible !== false}
                      onChange={(e) => updateCategory(category.type, { visible: e.target.checked })}
                    />
                    {category.visible !== false ? 'Visible' : 'Oculta'}
                  </label>
                </li>
              ))}
            </ol>
          </section>

          {error && <div className="cs-msg cs-msg--error" role="alert">{error}</div>}
          {success && <div className="cs-msg cs-msg--success" role="status">{success}</div>}

          <div className="cs-actions">
            <button
              type="button"
              className="cs-btn cs-btn--ghost"
              onClick={() => { clearMessages(); setForm(saved); setCopyFrom(null); }}
              disabled={!isDirty || saving}
            >
              Descartar cambios
            </button>
            <button
              type="button"
              className="cs-btn cs-btn--primary cs-btn--lg"
              onClick={handleSave}
              disabled={saving || !isDirty}
            >
              {saving ? 'Guardando…' : 'Guardar cambios'}
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export default CustomerServicePage;
