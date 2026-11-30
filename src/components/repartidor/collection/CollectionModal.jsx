import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { collectionService } from '../../../services/collectionService';
import { customerService } from '../../../services/customerService';
import { prepareVoucherFile } from '../../../utils/imageCompression';
import { DEFAULT_PAYMENT_BEHAVIOR } from '../../../utils/customerProfile';
import { PaymentBehaviorPicker } from '../../customers/PaymentBehaviorPicker';
import { CbIcon } from './CollectionIcons';
import { CollectionIdentity, CollectionStats } from './CollectionCustomerCard';
import {
  FISE_METHODS, methodLabel, money, newRequestKey, round2, unitLabel
} from './collectionUtils';
import {
  MIXED_METHOD, createMixedRows, mixedRowsTotal, nextFreeMixedMethod, mixedMethodsForRow,
  sanitizeMoneyInput, getMixedPaymentErrors, serializeMixedRows
} from '../../../utils/mixedPayment';
import '../../../styles/components/collection.css';

/** Selector de cantidad con (−) y (+): nunca baja de 0 ni supera lo pendiente. */
const Stepper = ({ value, max, onChange, label }) => (
  <div className="cb-stepper" role="group" aria-label={label}>
    <button type="button" onClick={() => onChange(Math.max(0, value - 1))} disabled={value <= 0} aria-label={`Restar ${label}`}>
      <CbIcon name="minus" size={20} strokeWidth={2.6} />
    </button>
    <output aria-live="polite">{value}</output>
    <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`Sumar ${label}`}>
      <CbIcon name="plus" size={20} strokeWidth={2.6} />
    </button>
  </div>
);

/** Devolución de un tipo de envase: debe / devuelve / seguirá debiendo. */
const ContainerSection = ({ number, tone, icon, pending, value, onChange, plural, sectionRef, focused }) => {
  const after = pending - value;
  return (
    <section ref={sectionRef} className={`cb-sec cb-sec--${tone} ${pending === 0 ? 'cb-sec--disabled' : ''} ${focused ? 'cb-sec--focus' : ''}`}>
      <header className="cb-sec__head">
        <span className="cb-sec__badge"><CbIcon name={icon} size={20} strokeWidth={1.9} /></span>
        <h3>{number}. Devolución de {plural} <small>(vacíos)</small></h3>
      </header>
      {pending === 0 ? (
        <p className="cb-sec__empty">El cliente no debe {plural}.</p>
      ) : (
        <>
          <div className="cb-sec__row">
            <span className="cb-sec__label">Pendientes: <b>{unitLabel(pending, 'unid.', 'unid.')}</b></span>
            <Stepper value={value} max={pending} onChange={onChange} label={plural} />
          </div>
          <div className="cb-trio">
            <div><span>Debe</span><b>{pending}</b></div>
            <div className="cb-trio__in"><span>Devuelve</span><b>{value}</b></div>
            <div className={after > 0 ? 'cb-trio__left' : 'cb-trio__ok'}><span>Seguirá debiendo</span><b>{after}</b></div>
          </div>
          {value > 0 && value === pending && <p className="cb-sec__hint">Devuelve todos sus {plural}.</p>}
        </>
      )}
    </section>
  );
};

/** Comprobante de pago (foto de la cámara o imagen de la galería). */
const VoucherPicker = ({ method, file, preview, onPick, onRemove, required = true }) => {
  const cameraRef = useRef(null);
  const galleryRef = useRef(null);
  const handle = async (e) => {
    const raw = e.target.files?.[0];
    e.target.value = '';
    if (!raw) return;
    onPick(method, await prepareVoucherFile(raw));
  };
  return (
    <div className="cb-voucher">
      <span className="cb-field__label">
        Comprobante de {methodLabel(method)} {required ? <em>*</em> : <small className="cb-field__optional">(opcional)</small>}
      </span>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={handle} />
      <input ref={galleryRef} type="file" accept="image/*,application/pdf" hidden onChange={handle} />
      {file ? (
        <div className="cb-voucher__done">
          {preview && file.type?.startsWith('image/') ? <img src={preview} alt={`Comprobante ${methodLabel(method)}`} /> : <CbIcon name="note" size={26} />}
          <span>{file.name}</span>
          <button type="button" onClick={() => onRemove(method)} aria-label="Quitar comprobante"><CbIcon name="trash" size={16} /></button>
        </div>
      ) : (
        <div className="cb-voucher__actions">
          <button type="button" onClick={() => cameraRef.current?.click()}><CbIcon name="camera" size={17} /> Tomar foto</button>
          <button type="button" onClick={() => galleryRef.current?.click()}><CbIcon name="image" size={17} /> {required ? 'Galería' : 'Adjuntar archivo'}</button>
        </div>
      )}
    </div>
  );
};

/** Repartidor sugerido para Gerencia/Base: el asignado al cobro o el único con caja abierta. */
const suggestedCollector = (d) => {
  const open = (d.deliverymen || []).filter((x) => x.has_open_register);
  const assigned = open.find((x) => x.id === d.customer?.assigned_to);
  if (assigned) return String(assigned.id);
  return open.length === 1 ? String(open[0].id) : '';
};

/**
 * COBRO Y DEVOLUCIÓN — dinero, balones vacíos y bidones vacíos en una sola operación.
 * @param {boolean} staff  Gerencia/Base: registran a nombre del repartidor que cobró o recogió
 * @param {'money'|'balloons'|'bidons'|null} focus  Sección que se resalta al abrir (botón usado)
 * @param {boolean} canRateBehavior  Gerencia califica el comportamiento de pago al cobrar
 */
export const CollectionModal = ({
  customerId, currentUserId, onClose, onRegistered, staff = false, focus = null, canRateBehavior = false
}) => {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('EFECTIVO');
  const [mixed, setMixed] = useState(() => createMixedRows(['EFECTIVO', 'YAPE']));
  const [fiseDni, setFiseDni] = useState('');
  const [vouchers, setVouchers] = useState({});
  const [previews, setPreviews] = useState({});
  const [balloons, setBalloons] = useState(0);
  const [bidons, setBidons] = useState(0);
  const [warehouseId, setWarehouseId] = useState('');
  const [collectorId, setCollectorId] = useState('');
  const [behavior, setBehavior] = useState(DEFAULT_PAYMENT_BEHAVIOR);
  const [behaviorSuggestion, setBehaviorSuggestion] = useState(null);
  const [notes, setNotes] = useState('');
  const [showNotes, setShowNotes] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [done, setDone] = useState(null);
  const requestKey = useRef(newRequestKey());
  const previewsRef = useRef(previews);
  previewsRef.current = previews;
  const moneyRef = useRef(null);
  const balloonsRef = useRef(null);
  const bidonsRef = useRef(null);
  const amountRef = useRef(null);
  const focusedOnce = useRef(false);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const response = await (staff ? collectionService.getStaffCustomer(customerId) : collectionService.getCustomer(customerId));
      const d = response.data;
      setData(d);
      const mainWarehouse = d.warehouses.find((w) => w.is_main) || d.warehouses[0];
      setWarehouseId(mainWarehouse ? String(mainWarehouse.id) : '');
      setMixed(createMixedRows(d.payment_methods));
      if (staff) {
        setCollectorId(suggestedCollector(d));
        setBehavior(d.customer.payment_behavior || DEFAULT_PAYMENT_BEHAVIOR);
      }
    } catch (error) {
      setLoadError(error.message || 'No se pudo cargar el cliente');
    }
  }, [customerId, staff]);

  useEffect(() => { load(); }, [load]);

  // Sugerencia de calificación según su historial de pagos (solo quien puede calificar)
  useEffect(() => {
    if (!staff || !canRateBehavior) return;
    customerService.getCreditLedger(customerId)
      .then((response) => setBehaviorSuggestion(response.data?.suggestion || null))
      .catch(() => setBehaviorSuggestion(null));
  }, [staff, canRateBehavior, customerId]);

  // Llevar a la vista la sección del botón usado (Cobrar, Recojo de balón, Recojo de bidón)
  useEffect(() => {
    if (!data || !focus || focusedOnce.current) return;
    focusedOnce.current = true;
    const target = { money: moneyRef, balloons: balloonsRef, bidons: bidonsRef }[focus]?.current;
    requestAnimationFrame(() => {
      target?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      if (focus === 'money') amountRef.current?.focus({ preventScroll: true });
    });
  }, [data, focus]);

  // Bloquear el scroll de fondo y cerrar con Escape. En captura y sin propagar: si hay otro modal
  // debajo (p. ej. "Ver detalle" de Gerencia), Escape cierra solo este.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      if (!submitting) onClose();
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey, true);
    };
  }, [onClose, submitting]);

  useEffect(() => () => Object.values(previewsRef.current).forEach((url) => url && URL.revokeObjectURL(url)), []);

  const customer = data?.customer;
  const debt = round2(customer?.pending_debt || 0);
  const pendingBalloons = customer?.balloons_pending || 0;
  const pendingBidons = customer?.bidons_pending || 0;
  const deliverymen = data?.deliverymen || [];
  const openDeliverymen = deliverymen.filter((d) => d.has_open_register);
  const collector = deliverymen.find((d) => String(d.id) === String(collectorId)) || null;
  const assignedOther = !staff && customer?.assigned_to && customer.assigned_to !== currentUserId;
  const canCharge = staff
    ? debt > 0 && openDeliverymen.length > 0
    : debt > 0 && data?.has_open_register && !assignedOther;
  const methods = data?.payment_methods || ['EFECTIVO'];

  const mixedTotal = mixedRowsTotal(mixed);
  const charge = !canCharge ? 0 : (method === MIXED_METHOD ? mixedTotal : round2(Number(amount) || 0));

  // Métodos que llevan comprobante en esta operación (el efectivo no)
  const voucherMethods = useMemo(() => {
    if (charge <= 0) return [];
    if (method === MIXED_METHOD) return mixed.filter((p) => Number(p.amount) > 0 && p.method !== 'EFECTIVO').map((p) => p.method);
    return method === 'EFECTIVO' ? [] : [method];
  }, [charge, method, mixed]);
  // El repartidor siempre adjunta el comprobante; Gerencia/Base solo el del vale FISE
  const voucherRequired = useCallback((m) => !staff || FISE_METHODS.includes(m), [staff]);

  const moneyErrors = useMemo(() => {
    const list = [];
    if (charge <= 0) return list;
    if (charge > debt + 0.009) list.push(`El monto supera la deuda pendiente (${money(debt)})`);
    if (method === MIXED_METHOD) list.push(...getMixedPaymentErrors(mixed));
    if (FISE_METHODS.includes(method) && fiseDni.length !== 8) list.push('Ingresa el DNI (8 dígitos) del beneficiario FISE');
    voucherMethods.forEach((m) => { if (voucherRequired(m) && !vouchers[m]) list.push(`Adjunta el comprobante de ${methodLabel(m)}`); });
    if (staff && !collector) list.push('Selecciona el repartidor que recibió el pago');
    if (staff && collector && !collector.has_open_register) list.push(`${collector.full_name} tiene la caja cerrada: no puede recibir cobros a su nombre`);
    return list;
  }, [charge, debt, method, mixed, fiseDni, voucherMethods, voucherRequired, vouchers, staff, collector]);

  const nothingToDo = charge <= 0 && balloons === 0 && bidons === 0;
  const canSubmit = !nothingToDo && moneyErrors.length === 0 && !submitting;

  const pickVoucher = (m, file) => {
    setPreviews((prev) => {
      if (prev[m]) URL.revokeObjectURL(prev[m]);
      return { ...prev, [m]: file.type?.startsWith('image/') ? URL.createObjectURL(file) : null };
    });
    setVouchers((prev) => ({ ...prev, [m]: file }));
  };
  const removeVoucher = (m) => {
    setPreviews((prev) => {
      if (prev[m]) URL.revokeObjectURL(prev[m]);
      const { [m]: _gone, ...rest } = prev;
      return rest;
    });
    setVouchers((prev) => {
      const { [m]: _gone, ...rest } = prev;
      return rest;
    });
  };

  const setMixedRow = (index, patch) => setMixed((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const addMixedRow = () => {
    const free = nextFreeMixedMethod(methods, mixed);
    if (free) setMixed((prev) => [...prev, { method: free, amount: '' }]);
  };

  const handleAmount = (value) => {
    const clean = sanitizeMoneyInput(value);
    if (clean !== null) setAmount(clean);
  };

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setSubmitError(null);
    const form = new FormData();
    form.append('customer_id', String(customerId));
    form.append('request_key', requestKey.current);
    form.append('amount', charge > 0 ? charge.toFixed(2) : '0');
    if (charge > 0) {
      form.append('payment_method', method);
      if (method === MIXED_METHOD) {
        form.append('mixed_payment_details', JSON.stringify(serializeMixedRows(mixed)));
      }
      if (FISE_METHODS.includes(method)) form.append('fise_dni', fiseDni);
      voucherMethods.forEach((m) => { if (vouchers[m]) form.append(`voucher_${m}`, vouchers[m]); });
      if (staff && canRateBehavior && behavior && behavior !== customer.payment_behavior) {
        form.append('payment_behavior', behavior);
      }
    }
    if (staff && collectorId) form.append('collected_by', collectorId);
    form.append('balloons_returned', String(balloons));
    form.append('bidons_returned', String(bidons));
    if (balloons + bidons > 0 && warehouseId) form.append('warehouse_id', warehouseId);
    if (notes.trim()) form.append('notes', notes.trim());

    try {
      const response = await (staff ? collectionService.registerStaff(form) : collectionService.register(form));
      setDone(response.data);
      requestKey.current = newRequestKey();
      onRegistered?.(response.data);
    } catch (error) {
      setSubmitError(error.message || 'No se pudo registrar la operación. Inténtalo de nuevo.');
    } finally {
      setSubmitting(false);
    }
  };

  const debtAfter = round2(debt - charge);

  const body = () => {
    if (loadError) {
      return (
        <div className="cb-state">
          <CbIcon name="alert" size={30} />
          <p>{loadError}</p>
          <button type="button" className="cb-btn-soft" onClick={load}>Reintentar</button>
        </div>
      );
    }
    if (!data) return <div className="cb-state"><span className="cb-spinner" /><p>Cargando cliente…</p></div>;

    if (done) {
      const byOther = staff && done.collected_by !== done.user_id_registration;
      return (
        <div className="cb-done">
          <span className="cb-done__icon"><CbIcon name="check" size={36} strokeWidth={3} /></span>
          <h3>{done.duplicate ? 'Esta operación ya estaba registrada' : '¡Operación registrada!'}</h3>
          <p className="cb-done__number">{done.operation_number}</p>
          <ul className="cb-done__list">
            <li><CbIcon name="wallet" size={18} /><span>Cobrado</span><b>{done.amount > 0 ? `${money(done.amount)} · ${methodLabel(done.payment_method)}` : 'Sin cobro'}</b></li>
            <li><CbIcon name="balloon" size={18} /><span>Balones recibidos</span><b>{done.balloons_returned}</b></li>
            <li><CbIcon name="bidon" size={18} /><span>Bidones recibidos</span><b>{done.bidons_returned}</b></li>
            {staff && <li><CbIcon name="user" size={18} /><span>{byOther ? 'Repartidor' : 'Recibido en'}</span><b>{byOther ? done.collected_by_name : 'Oficina'}</b></li>}
          </ul>
          <div className="cb-done__after">
            <span>El cliente queda debiendo</span>
            <b>{money(done.debt_after)} · {unitLabel(done.balloons_after, 'balón', 'balones')} · {unitLabel(done.bidons_after, 'bidón', 'bidones')}</b>
          </div>
          {done.amount > 0 && (
            <p className="cb-done__hint">
              {staff
                ? `El cobro quedó en la caja de ${done.collected_by_name} y en el historial de créditos.`
                : 'El cobro ya está en tu caja y en el historial de créditos.'}
            </p>
          )}
        </div>
      );
    }

    return (
      <>
        <section className="cb-modal__customer">
          <CollectionIdentity customer={customer} phoneLink />
          <CollectionStats debt={debt} balloons={pendingBalloons} bidons={pendingBidons} />
        </section>

        {!staff && debt > 0 && !data.has_open_register && (
          <div className="cb-alert cb-alert--amber">
            <CbIcon name="alert" size={18} />
            <span><b>Tu caja está cerrada.</b> Ábrela en “Mi Caja” para cobrar. Las devoluciones de envases sí puedes registrarlas.</span>
          </div>
        )}
        {!staff && debt > 0 && assignedOther && (
          <div className="cb-alert cb-alert--gray">
            <CbIcon name="alert" size={18} />
            <span>El cobro de este cliente está asignado a <b>{customer.assigned_to_name}</b>. Solo puedes recibir envases.</span>
          </div>
        )}
        {staff && debt > 0 && openDeliverymen.length === 0 && (
          <div className="cb-alert cb-alert--amber">
            <CbIcon name="alert" size={18} />
            <span><b>Ningún repartidor tiene la caja abierta.</b> El cobro entra a la caja del repartidor que recibió el dinero: debe abrirla primero. Las devoluciones sí puedes registrarlas.</span>
          </div>
        )}
        {staff && debt > 0 && customer.assigned_to_name && (
          <div className="cb-alert cb-alert--gray">
            <CbIcon name="user" size={18} />
            <span>El cobro está asignado a <b>{customer.assigned_to_name}</b>. Si cobras a nombre de otro repartidor y el cliente queda sin deuda, la asignación se cancela.</span>
          </div>
        )}

        {/* ===== Repartidor (Gerencia/Base) ===== */}
        {staff && (
          <label className="cb-field cb-field--inline cb-collector">
            <span className="cb-field__label">
              <CbIcon name="user" size={16} /> Repartidor que cobró o recogió {charge > 0 && <em>*</em>}
            </span>
            <span className="cb-select">
              <CbIcon name="user" size={18} />
              <select value={collectorId} onChange={(e) => setCollectorId(e.target.value)} aria-label="Repartidor que cobró o recogió">
                <option value="">{charge > 0 ? 'Selecciona un repartidor' : 'Recibido en oficina (sin repartidor)'}</option>
                {deliverymen.map((d) => (
                  <option key={d.id} value={d.id}>{d.full_name}{d.has_open_register ? ' · caja abierta' : ' — caja cerrada'}</option>
                ))}
              </select>
              <CbIcon name="chevronDown" size={18} />
            </span>
            <span className="cb-field__hint">El dinero entra a la caja de este repartidor (debe tenerla abierta). Los envases pueden quedar recibidos en oficina.</span>
          </label>
        )}

        {/* ===== 1. Cobro de deuda ===== */}
        <section ref={moneyRef} className={`cb-sec cb-sec--money ${!canCharge ? 'cb-sec--disabled' : ''} ${focus === 'money' ? 'cb-sec--focus' : ''}`}>
          <header className="cb-sec__head">
            <span className="cb-sec__badge"><CbIcon name="wallet" size={20} strokeWidth={1.9} /></span>
            <h3>1. Cobro de deuda</h3>
          </header>
          {debt <= 0 ? (
            <p className="cb-sec__empty">El cliente no tiene deuda pendiente.</p>
          ) : (
            <>
              <p className="cb-sec__label">Monto pendiente: <b>{money(debt)}</b></p>

              {method !== 'MIXTO' && (
                <label className="cb-field">
                  <span className="cb-field__label">Monto a cobrar</span>
                  <span className="cb-money">
                    <span>S/</span>
                    <input
                      ref={amountRef}
                      type="text"
                      inputMode="decimal"
                      value={amount}
                      placeholder="0.00"
                      disabled={!canCharge}
                      onChange={(e) => handleAmount(e.target.value)}
                      aria-label="Monto a cobrar en soles"
                    />
                    <button type="button" disabled={!canCharge} onClick={() => setAmount(debt.toFixed(2))}>Todo</button>
                    {amount && <button type="button" className="cb-money__clear" onClick={() => setAmount('')} aria-label="Limpiar monto"><CbIcon name="close" size={14} /></button>}
                  </span>
                </label>
              )}

              <label className="cb-field">
                <span className="cb-field__label">Método de pago</span>
                <span className="cb-select">
                  <CbIcon name="cash" size={18} />
                  <select
                    value={method}
                    disabled={!canCharge}
                    onChange={(e) => { setMethod(e.target.value); setFiseDni(''); }}
                  >
                    {methods.map((m) => <option key={m} value={m}>{methodLabel(m)}</option>)}
                    {methods.length > 1 && <option value="MIXTO">Pago mixto</option>}
                  </select>
                  <CbIcon name="chevronDown" size={18} />
                </span>
              </label>

              {method === 'MIXTO' && canCharge && (
                <div className="cb-mixed">
                  {mixed.map((row, index) => (
                    <div key={index} className="cb-mixed__row">
                      <select value={row.method} onChange={(e) => setMixedRow(index, { method: e.target.value })} aria-label={`Método ${index + 1}`}>
                        {mixedMethodsForRow(methods, mixed, index).map((m) => <option key={m} value={m}>{methodLabel(m)}</option>)}
                      </select>
                      <span className="cb-money cb-money--sm">
                        <span>S/</span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={row.amount}
                          placeholder="0.00"
                          onChange={(e) => {
                            const v = sanitizeMoneyInput(e.target.value);
                            if (v !== null) setMixedRow(index, { amount: v });
                          }}
                          aria-label={`Monto ${methodLabel(row.method)}`}
                        />
                      </span>
                      {mixed.length > 2 && (
                        <button type="button" className="cb-mixed__del" onClick={() => setMixed((prev) => prev.filter((_, i) => i !== index))} aria-label="Quitar método">
                          <CbIcon name="close" size={16} />
                        </button>
                      )}
                    </div>
                  ))}
                  <div className="cb-mixed__foot">
                    {mixed.length < methods.length && <button type="button" onClick={addMixedRow}><CbIcon name="plus" size={14} /> Otro método</button>}
                    <span className={mixedTotal > debt + 0.009 ? 'cb-text--red' : ''}>Total: <b>{money(mixedTotal)}</b></span>
                  </div>
                </div>
              )}

              {FISE_METHODS.includes(method) && canCharge && (
                <label className="cb-field">
                  <span className="cb-field__label">DNI del beneficiario FISE <em>*</em></span>
                  <input
                    className="cb-input"
                    value={fiseDni}
                    inputMode="numeric"
                    maxLength={8}
                    placeholder="12345678"
                    onChange={(e) => setFiseDni(e.target.value.replace(/\D/g, '').slice(0, 8))}
                  />
                </label>
              )}

              {voucherMethods.map((m) => (
                <VoucherPicker key={m} method={m} file={vouchers[m]} preview={previews[m]} onPick={pickVoucher} onRemove={removeVoucher} required={voucherRequired(m)} />
              ))}

              {staff && charge > 0 && (
                <div className="cb-field">
                  <span className="cb-field__label">Comportamiento de pago</span>
                  <PaymentBehaviorPicker
                    value={behavior}
                    onChange={setBehavior}
                    readOnly={!canRateBehavior}
                    suggestion={behaviorSuggestion}
                    compact
                  />
                </div>
              )}
            </>
          )}
        </section>

        {/* ===== 2 y 3. Envases ===== */}
        <ContainerSection number={2} tone="balloon" icon="balloon" pending={pendingBalloons} value={balloons} onChange={setBalloons} plural="balones de gas" sectionRef={balloonsRef} focused={focus === 'balloons'} />
        <ContainerSection number={3} tone="bidon" icon="bidon" pending={pendingBidons} value={bidons} onChange={setBidons} plural="bidones de agua" sectionRef={bidonsRef} focused={focus === 'bidons'} />

        {balloons + bidons > 0 && data.warehouses.length > 1 && (
          <label className="cb-field cb-field--inline">
            <span className="cb-field__label"><CbIcon name="warehouse" size={16} /> Almacén que recibe los vacíos</span>
            <span className="cb-select cb-select--sm">
              <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
                {data.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}{w.is_main ? ' (principal)' : ''}</option>)}
              </select>
              <CbIcon name="chevronDown" size={16} />
            </span>
          </label>
        )}

        {showNotes ? (
          <label className="cb-field">
            <span className="cb-field__label">Nota (opcional)</span>
            <textarea className="cb-input" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej.: pagará el saldo el viernes" />
          </label>
        ) : (
          <button type="button" className="cb-link" onClick={() => setShowNotes(true)}><CbIcon name="note" size={15} /> Agregar nota</button>
        )}

        {/* ===== Resumen ===== */}
        <section className="cb-summary">
          <header><CbIcon name="checkCircle" size={24} strokeWidth={2.2} /><h3>Resumen de la operación</h3></header>
          <ul>
            <li><CbIcon name="wallet" size={18} /><span>Dinero a cobrar:</span><b>{money(charge)}{charge > 0 && <small> · {methodLabel(method)}</small>}</b></li>
            <li><CbIcon name="balloon" size={18} /><span>Balones a recibir:</span><b>{unitLabel(balloons, 'unid.', 'unid.')}</b></li>
            <li><CbIcon name="bidon" size={18} /><span>Bidones a recibir:</span><b>{unitLabel(bidons, 'unid.', 'unid.')}</b></li>
          </ul>
          <p className="cb-summary__after">
            Después queda debiendo: <b>{money(debtAfter)}</b> · <b>{unitLabel(pendingBalloons - balloons, 'balón', 'balones')}</b> · <b>{unitLabel(pendingBidons - bidons, 'bidón', 'bidones')}</b>
          </p>
        </section>

        {moneyErrors.length > 0 && (
          <ul className="cb-errors" role="alert">{moneyErrors.map((m) => <li key={m}>{m}</li>)}</ul>
        )}
        {submitError && <p className="cb-errors cb-errors--server" role="alert">{submitError}</p>}
      </>
    );
  };

  return createPortal(
    <div className="cb-modal-overlay" role="presentation">
      <div className={`cb-modal ${staff ? 'cb-modal--staff' : ''}`} role="dialog" aria-modal="true" aria-labelledby="cb-modal-title" onClick={(e) => e.stopPropagation()}>
        <header className="cb-modal__bar">
          <button type="button" className="cb-modal__back" onClick={onClose} disabled={submitting} aria-label="Volver">
            <CbIcon name="back" size={24} strokeWidth={2.4} />
          </button>
          <h2 id="cb-modal-title">Cobro y Devolución</h2>
        </header>

        <div className="cb-modal__body">{body()}</div>

        <footer className="cb-modal__foot">
          {done ? (
            <button type="button" className="cb-confirm" onClick={onClose}>
              <CbIcon name="check" size={22} strokeWidth={2.8} /> Listo
            </button>
          ) : (
            <>
              {data && nothingToDo && <p className="cb-modal__hint">Ingresa un monto o la cantidad de envases que devuelve.</p>}
              <button type="button" className="cb-confirm" onClick={submit} disabled={!data || !canSubmit}>
                {submitting ? <span className="cb-spinner cb-spinner--light" /> : <CbIcon name="checkCircle" size={24} strokeWidth={2.2} />}
                {submitting ? 'Registrando…' : 'CONFIRMAR COBRO Y DEVOLUCIÓN'}
              </button>
            </>
          )}
        </footer>
      </div>
    </div>,
    document.body
  );
};

export default CollectionModal;
