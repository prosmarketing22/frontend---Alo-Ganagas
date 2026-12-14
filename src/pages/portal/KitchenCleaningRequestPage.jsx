import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { OrderTopBar } from '../../components/portal/order/OrderChrome';
import { CheckCircleIcon, SprayIcon, StoveIcon } from '../../components/homeServices/HomeServiceIcons';
import { UiIcon } from '../../components/ui/UiIcon';
import { homeServiceService } from '../../services/homeServiceService';
import { prepareVoucherFile } from '../../utils/imageCompression';
import { formatDay, formatSoles, slotShort } from '../../utils/homeServiceLabels';
import beforeAfter from '../../assets/services/lavado-antes-despues.webp';
import './CreateOrderPage.css';
import './HomeServices.css';

const Radio = ({ checked }) => (
  <span className={`hsv-radio ${checked ? 'is-checked' : ''}`} aria-hidden="true"><span /></span>
);

/** Pantalla de éxito luego de enviar la solicitud */
const SuccessView = ({ request, onDetail, onHome }) => (
  <div className="hsv-success">
    <div className="hsv-success__icon" aria-hidden="true"><CheckCircleIcon size={56} strokeWidth={2.2} /></div>
    <h2>¡Solicitud enviada!</h2>
    <p>
      {request.requires_quote
        ? 'Revisaremos tu cocina y te contactaremos con el precio para confirmar el servicio.'
        : 'Te contactaremos para confirmar la fecha y el horario de tu lavado de cocina.'}
    </p>
    <div className="hsv-success__card">
      <div><span>Código</span><strong>{request.code}</strong></div>
      <div><span>Servicio</span><strong>{request.cleaning_type_label}</strong></div>
      <div><span>Cocina</span><strong>{request.kitchen_type_label}</strong></div>
      <div><span>Fecha deseada</span><strong>{formatDay(request.preferred_date)} · {slotShort(request.preferred_slot_label)}</strong></div>
      <div><span>Precio</span><strong>{request.final_price !== null ? formatSoles(request.final_price) : 'Por cotizar'}</strong></div>
    </div>
    <div className="hsv-actions">
      <button type="button" className="hsv-btn hsv-btn--primary" onClick={onDetail}>Ver mi solicitud</button>
      <button type="button" className="hsv-btn hsv-btn--outline" onClick={onHome}>Volver a Servicios</button>
    </div>
  </div>
);

/**
 * Solicitar Lavado de Cocina (diseño 9.png): tipo de cocina, tipo de limpieza, dirección,
 * fecha y horario, foto opcional, observaciones y precio estimado según las tarifas de Gerencia.
 */
export const KitchenCleaningRequestPage = () => {
  const navigate = useNavigate();
  const photoInput = useRef(null);
  const [catalog, setCatalog] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [form, setForm] = useState({
    kitchen_type: '',
    kitchen_type_other: '',
    cleaning_type: '',
    address_mode: 'registered',
    address: '',
    district: '',
    reference: '',
    preferred_date: '',
    preferred_slot: '',
    notes: ''
  });
  const [photo, setPhoto] = useState(null); // { file, preview }
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [showErrors, setShowErrors] = useState(false);
  const [created, setCreated] = useState(null);

  useEffect(() => {
    homeServiceService.getCatalog()
      .then((response) => {
        const data = response.data;
        setCatalog(data);
        setForm((prev) => ({
          ...prev,
          preferred_date: prev.preferred_date || data.min_date,
          preferred_slot: prev.preferred_slot || data.time_slots?.[0]?.code || '',
          address_mode: data.registered_address?.address ? 'registered' : 'other'
        }));
      })
      .catch((err) => setLoadError(err.message || 'No se pudo cargar el servicio'));
  }, []);

  useEffect(() => () => {
    if (photo?.preview) URL.revokeObjectURL(photo.preview);
  }, [photo]);

  const update = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const kitchen = catalog?.kitchen_types.find((k) => k.code === form.kitchen_type);
  const price = useMemo(() => {
    if (!catalog || !form.kitchen_type || !form.cleaning_type) return undefined;
    const value = catalog.rates?.[form.kitchen_type]?.[form.cleaning_type];
    return value === null || value === undefined ? null : Number(value);
  }, [catalog, form.kitchen_type, form.cleaning_type]);

  const errors = useMemo(() => {
    const list = {};
    if (!form.kitchen_type) list.kitchen = 'Selecciona el tipo de cocina';
    else if (kitchen?.needs_detail && form.kitchen_type_other.trim().length < 3) list.kitchen = 'Describe el tipo de cocina';
    if (!form.cleaning_type) list.cleaning = 'Selecciona el tipo de limpieza';
    if (form.address_mode === 'other' && form.address.trim().length < 5) list.address = 'Escribe la dirección donde se hará el lavado';
    if (!form.preferred_date) list.date = 'Selecciona la fecha';
    else if (catalog && (form.preferred_date < catalog.min_date || form.preferred_date > catalog.max_date)) {
      list.date = `Elige entre el ${formatDay(catalog.min_date)} y el ${formatDay(catalog.max_date)}`;
    }
    if (!form.preferred_slot) list.slot = 'Selecciona el horario';
    return list;
  }, [form, kitchen, catalog]);

  const handlePhoto = async (event) => {
    const original = event.target.files?.[0];
    event.target.value = '';
    if (!original) return;
    const file = await prepareVoucherFile(original, { maxDimension: 1600, quality: 0.8 });
    setPhoto((prev) => {
      if (prev?.preview) URL.revokeObjectURL(prev.preview);
      return { file, preview: URL.createObjectURL(file) };
    });
  };

  const removePhoto = () => {
    setPhoto((prev) => {
      if (prev?.preview) URL.revokeObjectURL(prev.preview);
      return null;
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setShowErrors(true);
    setError(null);
    if (Object.keys(errors).length > 0) {
      const first = document.querySelector('.hsv-block.has-error');
      first?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const data = new FormData();
    data.append('kitchen_type', form.kitchen_type);
    if (form.kitchen_type_other.trim()) data.append('kitchen_type_other', form.kitchen_type_other.trim());
    data.append('cleaning_type', form.cleaning_type);
    data.append('use_registered_address', form.address_mode === 'registered' ? 'true' : 'false');
    if (form.address_mode === 'other') {
      data.append('address', form.address.trim());
      data.append('district', form.district.trim());
      data.append('reference', form.reference.trim());
    }
    data.append('preferred_date', form.preferred_date);
    data.append('preferred_slot', form.preferred_slot);
    if (form.notes.trim()) data.append('notes', form.notes.trim());
    if (photo?.file) data.append('photo', photo.file, photo.file.name || 'cocina.jpg');

    setSubmitting(true);
    try {
      const response = await homeServiceService.createRequest(data);
      setCreated(response.data);
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err.message || 'No se pudo enviar la solicitud. Inténtalo de nuevo.');
    } finally {
      setSubmitting(false);
    }
  };

  const blockClass = (key) => `hsv-block ${showErrors && errors[key] ? 'has-error' : ''}`;
  const fieldError = (name) => (showErrors && errors[name] ? <p className="hsv-field-error"><UiIcon name="alert" size={14} /> {errors[name]}</p> : null);

  let content;
  if (loadError) {
    content = (
      <div className="hsv-empty">
        <p>{loadError}</p>
        <button type="button" className="hsv-btn hsv-btn--outline" onClick={() => window.location.reload()}>Reintentar</button>
      </div>
    );
  } else if (!catalog) {
    content = <div className="hsv-loading"><span className="hsv-spinner" /> Cargando…</div>;
  } else if (created) {
    content = (
      <SuccessView
        request={created}
        onDetail={() => navigate(`/portal/services/requests/${created.id}`, { replace: true })}
        onHome={() => navigate('/portal/services', { replace: true })}
      />
    );
  } else if (!catalog.is_enabled) {
    content = (
      <div className="hsv-empty">
        <StoveIcon size={40} />
        <p>El servicio de lavado de cocina no está disponible por ahora. Escríbenos por WhatsApp y te ayudamos.</p>
        <button type="button" className="hsv-btn hsv-btn--outline" onClick={() => navigate('/portal/services')}>Volver</button>
      </div>
    );
  } else {
    const registered = catalog.registered_address;
    content = (
      <form className="hsv-form" onSubmit={handleSubmit} noValidate>
        <header className="hsv-form__head">
          <span className="hsv-form__head-icon"><StoveIcon size={28} strokeWidth={2.1} /></span>
          <div>
            <h2>Solicitar Lavado de Cocina</h2>
            <p>Completa los datos y programa tu servicio.</p>
          </div>
        </header>

        {/* Tipo de cocina + foto de referencia (antes / después) */}
        <section className={`${blockClass('kitchen')} hsv-block--kitchen`}>
          <div className="hsv-kitchen">
            <div className="hsv-kitchen__options">
              <h3 className="hsv-block__title"><StoveIcon size={19} /> Tipo de cocina</h3>
              <div className="hsv-options" role="radiogroup" aria-label="Tipo de cocina">
                {catalog.kitchen_types.map((k) => (
                  <button
                    key={k.code}
                    type="button"
                    role="radio"
                    aria-checked={form.kitchen_type === k.code}
                    className={`hsv-option ${form.kitchen_type === k.code ? 'is-selected' : ''}`}
                    onClick={() => update('kitchen_type', k.code)}
                  >
                    <Radio checked={form.kitchen_type === k.code} />
                    <span className="hsv-option__label">{k.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <img className="hsv-kitchen__img" src={beforeAfter} alt="Cocina antes y después del lavado" />
          </div>
          {kitchen?.needs_detail && (
            <input
              className="hsv-input"
              type="text"
              maxLength={120}
              placeholder="Describe tu cocina (ej. cocina a leña, empotrada de 5 hornillas)"
              value={form.kitchen_type_other}
              onChange={(e) => update('kitchen_type_other', e.target.value)}
            />
          )}
          {fieldError('kitchen')}
        </section>

        {/* Tipo de limpieza */}
        <section className={blockClass('cleaning')}>
          <h3 className="hsv-block__title"><SprayIcon size={19} /> Tipo de limpieza</h3>
          <div className="hsv-options" role="radiogroup" aria-label="Tipo de limpieza">
            {catalog.cleaning_types.map((c) => (
              <button
                key={c.code}
                type="button"
                role="radio"
                aria-checked={form.cleaning_type === c.code}
                className={`hsv-option hsv-option--rich ${form.cleaning_type === c.code ? 'is-selected' : ''}`}
                onClick={() => update('cleaning_type', c.code)}
              >
                <Radio checked={form.cleaning_type === c.code} />
                <span className="hsv-option__text">
                  <span className="hsv-option__label">{c.label}</span>
                  {c.description && <span className="hsv-option__desc">{c.description}</span>}
                </span>
              </button>
            ))}
          </div>
          {fieldError('cleaning')}
        </section>

        {/* Dirección de atención */}
        <section className={blockClass('address')}>
          <h3 className="hsv-block__title"><UiIcon name="pin" size={18} /> Dirección de atención</h3>
          <div className="hsv-options">
            {registered?.address && (
              <button
                type="button"
                className={`hsv-option hsv-option--rich ${form.address_mode === 'registered' ? 'is-selected' : ''}`}
                onClick={() => update('address_mode', 'registered')}
              >
                <Radio checked={form.address_mode === 'registered'} />
                <span className="hsv-option__text">
                  <span className="hsv-option__label">Mi dirección registrada</span>
                  <span className="hsv-option__desc">{[registered.address, registered.district].filter(Boolean).join(' - ')}</span>
                </span>
              </button>
            )}
            <button
              type="button"
              className={`hsv-option hsv-option--rich ${form.address_mode === 'other' ? 'is-selected' : ''}`}
              onClick={() => update('address_mode', 'other')}
            >
              <Radio checked={form.address_mode === 'other'} />
              <span className="hsv-option__text">
                <span className="hsv-option__label">Otra dirección</span>
                <span className="hsv-option__desc">Para este servicio solamente</span>
              </span>
            </button>
          </div>
          {form.address_mode === 'other' && (
            <div className="hsv-address-fields">
              <input className="hsv-input" type="text" maxLength={300} placeholder="Dirección (calle, número, mz., lote)" value={form.address} onChange={(e) => update('address', e.target.value)} />
              <div className="hsv-grid-2">
                <input className="hsv-input" type="text" maxLength={100} placeholder="Distrito" value={form.district} onChange={(e) => update('district', e.target.value)} />
                <input className="hsv-input" type="text" maxLength={300} placeholder="Referencia" value={form.reference} onChange={(e) => update('reference', e.target.value)} />
              </div>
            </div>
          )}
          {fieldError('address')}
        </section>

        {/* Fecha y horario */}
        <section className={`${blockClass(errors.date ? 'date' : 'slot')} hsv-block--when`}>
          <div className="hsv-grid-2 hsv-when">
            <label className="hsv-field">
              <span className="hsv-field__label"><UiIcon name="calendar" size={17} /> Fecha deseada</span>
              <input
                className="hsv-input hsv-input--select"
                type="date"
                min={catalog.min_date}
                max={catalog.max_date}
                value={form.preferred_date}
                onChange={(e) => update('preferred_date', e.target.value)}
              />
            </label>
            <label className="hsv-field">
              <span className="hsv-field__label"><UiIcon name="clock" size={17} /> Horario preferido</span>
              <select className="hsv-input hsv-input--select" value={form.preferred_slot} onChange={(e) => update('preferred_slot', e.target.value)}>
                {catalog.time_slots.map((s) => (
                  <option key={s.code} value={s.code}>{s.label}</option>
                ))}
              </select>
              {catalog.time_slots.find((s) => s.code === form.preferred_slot)?.range && (
                <span className="hsv-field__hint">{catalog.time_slots.find((s) => s.code === form.preferred_slot).range}</span>
              )}
            </label>
          </div>
          {fieldError('date')}
          {fieldError('slot')}
        </section>

        {/* Foto (opcional) */}
        <section className="hsv-photo">
          <span className="hsv-photo__icon"><UiIcon name="camera" size={26} strokeWidth={1.9} /></span>
          <div className="hsv-photo__text">
            <strong>Fotografía de tu cocina <em>(opcional)</em></strong>
            <span>Puedes adjuntar una foto para una mejor atención.</span>
          </div>
          {photo ? (
            <div className="hsv-photo__thumb">
              <img src={photo.preview} alt="Foto de la cocina" />
              <button type="button" onClick={removePhoto} aria-label="Quitar foto"><UiIcon name="close" size={14} strokeWidth={2.6} /></button>
            </div>
          ) : (
            <button type="button" className="hsv-photo__add" onClick={() => photoInput.current?.click()} aria-label="Adjuntar foto de la cocina">
              <UiIcon name="plus" size={24} strokeWidth={2.4} />
            </button>
          )}
          <input ref={photoInput} type="file" accept="image/*" hidden onChange={handlePhoto} />
        </section>

        {/* Observaciones */}
        <section className="hsv-block">
          <h3 className="hsv-block__title"><UiIcon name="fileText" size={18} /> Observaciones adicionales</h3>
          <textarea
            className="hsv-input hsv-textarea"
            rows={3}
            maxLength={1000}
            placeholder="Ej.: la cocina tiene mucha grasa en el horno, hay que mover un mueble, tocar el timbre 2..."
            value={form.notes}
            onChange={(e) => update('notes', e.target.value)}
          />
        </section>

        {/* Precio */}
        <section className={`hsv-price ${price === null ? 'hsv-price--quote' : ''}`}>
          {price === undefined && (
            <>
              <span className="hsv-price__label">Precio estimado:</span>
              <span className="hsv-price__hint">Elige el tipo de cocina y de limpieza para ver el precio.</span>
            </>
          )}
          {price === null && (
            <>
              <span className="hsv-price__label">Precio por cotizar</span>
              <span className="hsv-price__hint">Revisaremos tu cocina y te diremos el precio antes de confirmar.</span>
            </>
          )}
          {typeof price === 'number' && (
            <>
              <span className="hsv-price__label">Precio estimado:</span>
              <strong className="hsv-price__value">{formatSoles(price)}</strong>
              {catalog.price_note && <span className="hsv-price__hint">{catalog.price_note}</span>}
            </>
          )}
        </section>

        {error && <div className="hsv-alert"><UiIcon name="alert" size={16} /> {error}</div>}

        <button type="submit" className="hsv-submit" disabled={submitting}>
          {submitting ? <span className="hsv-spinner hsv-spinner--light" /> : <CheckCircleIcon size={28} strokeWidth={2.3} />}
          {submitting ? 'Enviando…' : 'Solicitar Servicio'}
        </button>
      </form>
    );
  }

  return (
    <div className="of-page hsv-page">
      <OrderTopBar title={created ? 'Solicitud enviada' : 'Lavado de Cocina'} onBack={() => navigate('/portal/services')} />
      <main className="of-main hsv-main">{content}</main>
    </div>
  );
};

export default KitchenCleaningRequestPage;
