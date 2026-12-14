import { useCallback, useEffect, useState } from 'react';
import { UiModal, UiButton } from '../../ui';
import { CustomerAddress } from '../../common/CustomerIdentity';
import { FilePreviewModal } from '../../common/FilePreviewModal';
import { getUploadUrl } from '../../../config/api.config';
import { maintenanceTechService } from '../../../services/maintenanceTechService';
import { MtIcon } from './MtIcon';
import {
  MAINTENANCE_RESULTS, MAINTENANCE_SEVERITIES, PHOTO_SLOTS,
  formatMoney, formatDuration, formatDateOnly, formatDateTimeLima
} from '../../../utils/maintenanceLabels';
import './MaintenanceServiceDetailModal.css';

const SEVERITY_TONES = { green: 'green', amber: 'amber', red: 'red', darkred: 'red' };
const POSITIVE = ['si', 'sí', 'bueno', 'ok', 'correcto', 'conforme', 'operativo', 'adecuado', 'normal'];
const NEGATIVE = ['no', 'malo', 'deficiente', 'inoperativo', 'dañado', 'danado', 'mal'];
const NEUTRAL = ['regular', 'parcial', 'pendiente'];

const answerTone = (answer) => {
  const a = String(answer || '').trim().toLowerCase();
  if (!a) return 'empty';
  if (POSITIVE.includes(a)) return 'green';
  if (NEGATIVE.includes(a)) return 'red';
  if (NEUTRAL.includes(a)) return 'amber';
  return 'blue';
};

const RESULT_ICONS = { OK: 'check', CON_DEFECTO: 'alert', INOPERATIVO: 'close' };

const yesNo = (value) => (value === true ? 'Sí' : value === false ? 'No' : '—');
const timeOnly = (value) => (value
  ? new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date(value))
  : '—');

/** Indicador de la franja de resumen */
const Kpi = ({ tone, icon, label, value, sub }) => (
  <div className={`sdv-kpi sdv-tone--${tone}`}>
    <span className="sdv-kpi__icon"><MtIcon name={icon} size={16} strokeWidth={2.3} /></span>
    <span className="sdv-kpi__text">
      <span className="sdv-kpi__label">{label}</span>
      <strong className="sdv-kpi__value">{value}</strong>
      {sub && <span className="sdv-kpi__sub">{sub}</span>}
    </span>
  </div>
);

/** Sección con color propio */
const Card = ({ tone, icon, title, aside, children, className = '' }) => (
  <section className={`sdv-card sdv-tone--${tone} ${className}`}>
    <header className="sdv-card__head">
      <span className="sdv-card__icon"><MtIcon name={icon} size={14} strokeWidth={2.4} /></span>
      <h3>{title}</h3>
      {aside && <span className="sdv-card__aside">{aside}</span>}
    </header>
    <div className="sdv-card__body">{children}</div>
  </section>
);

/**
 * Revisión del reporte técnico registrado por el repartidor (Gerencia / Base).
 */
export const MaintenanceServiceDetailModal = ({ serviceId, onClose, onChanged }) => {
  const [service, setService] = useState(null);
  const [error, setError] = useState(null);
  const [preview, setPreview] = useState(null);
  const [resolving, setResolving] = useState(false);
  const [resolveNotes, setResolveNotes] = useState('');
  const [showResolve, setShowResolve] = useState(false);

  const load = useCallback(async () => {
    if (!serviceId) return;
    setError(null);
    try {
      const response = await maintenanceTechService.getService(serviceId);
      setService(response.data);
    } catch (err) {
      setError(err.message || 'No se pudo cargar el servicio');
    }
  }, [serviceId]);

  useEffect(() => {
    setService(null);
    setShowResolve(false);
    setResolveNotes('');
    load();
  }, [load]);

  const handleResolve = async () => {
    setResolving(true);
    try {
      await maintenanceTechService.resolveFollowUp(serviceId, resolveNotes);
      setShowResolve(false);
      await load();
      onChanged?.();
    } catch (err) {
      setError(err.message || 'No se pudo actualizar el seguimiento');
    } finally {
      setResolving(false);
    }
  };

  const s = service;
  const result = s ? MAINTENANCE_RESULTS[s.result] : null;
  const severity = s ? MAINTENANCE_SEVERITIES[s.severity] : null;
  const followTone = !s?.follow_up_required ? 'gray' : s.follow_up_status === 'ATENDIDO' ? 'green' : 'amber';
  const followValue = !s?.follow_up_required ? 'No requiere' : s.follow_up_status === 'ATENDIDO' ? 'Atendido' : 'Pendiente';
  const answered = s ? s.checklist_answers.filter((q) => q.answer).length : 0;
  const hasDiagnosis = s && (s.problem_type || s.severity || s.failure_origin);
  const photos = s ? PHOTO_SLOTS.map((slot) => ({ ...slot, photo: s.photos.find((p) => p.slot === slot.key) })).filter((p) => p.photo) : [];

  return (
    <>
      <UiModal
        open={Boolean(serviceId)}
        onClose={onClose}
        size="xl"
        icon="fileText"
        title={s ? `Mantenimiento ${s.service_number}` : 'Mantenimiento'}
        subtitle={s ? `${s.type_name} · ${formatDateTimeLima(s.completion_datetime)} · Técnico: ${s.technician_name || '—'}` : ''}
        className="sdv-modal"
        footer={<UiButton variant="outline" onClick={onClose}>Cerrar</UiButton>}
      >
        {error && <p className="sdv-error">{error}</p>}
        {!s && !error && <p className="sdv-loading">Cargando reporte…</p>}
        {s && (
          <div className="sdv">
            {/* ===== Resumen ===== */}
            <div className="sdv-band">
              <Kpi tone={result?.tone || 'gray'} icon={RESULT_ICONS[s.result] || 'clipboard'} label="Resultado" value={result?.label || s.result} />
              <Kpi tone="orange" icon={s.type_icon || 'wrench'} label="Tipo de servicio" value={s.type_name} />
              <Kpi
                tone={severity ? SEVERITY_TONES[severity.tone] : 'gray'}
                icon="alert"
                label="Gravedad"
                value={severity?.label || 'Sin diagnóstico'}
                sub={s.problem_type || undefined}
              />
              <Kpi
                tone="green"
                icon="box"
                label="Total del servicio"
                value={formatMoney(s.total_cost)}
                sub={`Rep. ${formatMoney(s.parts_cost)} · M.O. ${formatMoney(s.labor_cost)}`}
              />
              <Kpi
                tone={followTone}
                icon="calendar"
                label="Seguimiento"
                value={followValue}
                sub={s.next_maintenance_date ? `${s.follow_up_required ? 'Visita' : 'Próximo'}: ${formatDateOnly(s.next_maintenance_date)}` : undefined}
              />
              <Kpi
                tone="sky"
                icon="history"
                label="Duración"
                value={formatDuration(s.duration_minutes)}
                sub={`${timeOnly(s.arrival_datetime)} → ${timeOnly(s.completion_datetime)}`}
              />
            </div>

            {s.result === 'INOPERATIVO' && (
              <div className="sdv-alert">
                <MtIcon name="alert" size={18} strokeWidth={2.4} />
                <strong>Equipo inoperativo</strong>
                <span className={`sdv-yn sdv-yn--${s.customer_informed ? 'ok' : 'bad'}`}>Cliente informado del riesgo: {yesNo(s.customer_informed)}</span>
                <span className={`sdv-yn sdv-yn--${s.equipment_out_of_service ? 'ok' : 'bad'}`}>Equipo fuera de uso: {yesNo(s.equipment_out_of_service)}</span>
              </div>
            )}

            <div className="sdv-cols">
              {/* ===== Columna izquierda ===== */}
              <div className="sdv-col">
                <Card tone="blue" icon="userFilled" title="Cliente y equipo">
                  <div className="sdv-client">
                    <div className="sdv-client__who">
                      <CustomerAddress address={s.customer_address} district={s.customer_district} size="sm" clamp={false} />
                      <strong>{s.customer_name}</strong>
                      <span className="sdv-muted">
                        {[s.customer_phone && `Tel. ${s.customer_phone}`, s.customer_dni && `DNI ${s.customer_dni}`].filter(Boolean).join(' · ')}
                      </span>
                    </div>
                    <div className={`sdv-equip ${s.equipment_status === 'FUERA_DE_USO' ? 'sdv-equip--off' : ''}`}>
                      <span className="sdv-mini-label"><MtIcon name="flame" size={12} /> Equipo atendido</span>
                      <strong>{s.equipment_label || '—'}</strong>
                      <span className={`sdv-chip sdv-chip--${s.equipment_status === 'FUERA_DE_USO' ? 'red' : 'green'}`}>
                        {s.equipment_status === 'FUERA_DE_USO' ? 'Fuera de uso' : 'Operativo'}
                      </span>
                    </div>
                  </div>
                </Card>

                {hasDiagnosis && (
                  <Card tone="orange" icon="stethoscope" title="Diagnóstico técnico">
                    <div className="sdv-cells">
                      <div><span className="sdv-mini-label">Tipo de problema</span><strong>{s.problem_type || '—'}</strong></div>
                      <div>
                        <span className="sdv-mini-label">Gravedad</span>
                        <strong className={severity ? `sdv-text--${SEVERITY_TONES[severity.tone]}` : ''}>{severity?.label || '—'}</strong>
                      </div>
                      <div><span className="sdv-mini-label">Origen</span><strong>{s.failure_origin || '—'}</strong></div>
                    </div>
                  </Card>
                )}

                {s.checklist_answers.length > 0 && (
                  <Card tone="violet" icon="clipboardCheck" title={`Checklist · ${s.type_name}`} aside={`${answered}/${s.checklist_answers.length} respondidas`}>
                    <ul className="sdv-qa">
                      {s.checklist_answers.map((q) => (
                        <li key={q.id} className={q.type === 'TEXT' ? 'sdv-qa--text' : ''}>
                          <span className="sdv-qa__q">{q.label}</span>
                          {q.type === 'TEXT'
                            ? <span className="sdv-qa__text">{q.answer || '—'}</span>
                            : <span className={`sdv-chip sdv-chip--${answerTone(q.answer)}`}>{q.answer || 'Sin respuesta'}</span>}
                        </li>
                      ))}
                    </ul>
                  </Card>
                )}

                <Card tone="green" icon="clipboard" title="Trabajo realizado">
                  <div className="sdv-work">
                    <span className="sdv-mini-label">Acciones realizadas</span>
                    <p>{s.actions_taken || '—'}</p>
                  </div>
                  <div className="sdv-work sdv-work--reco">
                    <span className="sdv-mini-label">Recomendaciones al cliente</span>
                    <p className={s.recommendations ? '' : 'sdv-muted'}>{s.recommendations || 'Sin recomendaciones.'}</p>
                  </div>
                </Card>
                <Card tone="gray" icon="history" title="Registro">
                  <dl className="sdv-dl">
                    <div><dt>Técnico</dt><dd>{s.technician_name || '—'}</dd></div>
                    <div><dt>Registrado por</dt><dd>{s.registered_by_name || s.technician_name || '—'}</dd></div>
                    <div><dt>Llegada</dt><dd>{formatDateTimeLima(s.arrival_datetime)}</dd></div>
                    <div><dt>Registro</dt><dd>{formatDateTimeLima(s.completion_datetime)}</dd></div>
                    {s.request_number && <div><dt>Solicitud</dt><dd>{s.request_number}</dd></div>}
                    {s.schedule_number && <div><dt>Programación</dt><dd>{s.schedule_number}</dd></div>}
                  </dl>
                </Card>
              </div>

              {/* ===== Columna derecha ===== */}
              <div className="sdv-col">
                <Card tone="sky" icon="camera" title="Evidencia fotográfica" aside={`${photos.length} foto${photos.length !== 1 ? 's' : ''}`}>
                  {photos.length > 0 ? (
                    <div className={`sdv-photos sdv-photos--${photos.length}`}>
                      {photos.map(({ key, label, photo }) => {
                        const url = getUploadUrl(photo.url);
                        return (
                          <button key={key} type="button" className="sdv-photo"
                            onClick={() => setPreview({ url, title: `Foto: ${label}`, name: `${s.service_number}-${key.toLowerCase()}.jpg` })}>
                            <img src={url} alt={`Foto ${label}`} loading="lazy" />
                            <span>{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : <p className="sdv-muted">Sin fotos.</p>}
                </Card>

                <Card tone="teal" icon="box" title="Repuestos y costos">
                  <ul className="sdv-costs">
                    {s.parts.map((p) => (
                      <li key={p.id}>
                        <span className="sdv-costs__name">
                          <span><b>{Number(p.quantity)} ×</b> {p.product_name}</span>
                          {/* Precio cobrado por unidad = subtotal ÷ cantidad (coincide con el subtotal también en servicios antiguos) */}
                          <em>{formatMoney(Number(p.quantity) > 0 ? Number(p.subtotal) / Number(p.quantity) : p.unit_price)} c/u{p.warehouse_name ? ` · ${p.warehouse_name}` : ''}</em>
                        </span>
                        <span className="sdv-costs__amount">{formatMoney(p.subtotal)}</span>
                      </li>
                    ))}
                    {s.parts.length === 0 && <li className="sdv-muted">Sin repuestos.</li>}
                    <li>
                      <span className="sdv-costs__name"><span><MtIcon name="wrench" size={12} /> Mano de obra</span></span>
                      <span className="sdv-costs__amount">{formatMoney(s.labor_cost)}</span>
                    </li>
                    <li className="sdv-costs__total">
                      <span>Total del servicio</span>
                      <span>{formatMoney(s.total_cost)}</span>
                    </li>
                  </ul>
                </Card>

                <Card
                  tone={followTone === 'gray' ? 'gray' : 'amber'}
                  icon="calendar"
                  title="Seguimiento"
                  aside={s.follow_up_status === 'PENDIENTE' && !showResolve && (
                    <button type="button" className="sdv-link-btn" onClick={() => setShowResolve(true)}>
                      <MtIcon name="check" size={13} strokeWidth={2.6} /> Marcar atendido
                    </button>
                  )}
                >
                  {s.follow_up_required ? (
                    <div className="sdv-follow">
                      <div className="sdv-follow__top">
                        <span className={`sdv-chip sdv-chip--${followTone}`}>{followValue}</span>
                        <span className="sdv-follow__date">Próxima visita <b>{formatDateOnly(s.next_maintenance_date)}</b></span>
                      </div>
                      <p><span className="sdv-mini-label">Motivo</span>{s.follow_up_reason || '—'}</p>
                      <p><span className="sdv-mini-label">Trabajo pendiente</span>{s.follow_up_pending_work || '—'}</p>
                      {s.follow_up_status === 'ATENDIDO' && (
                        <p className="sdv-muted">
                          Atendido el {formatDateTimeLima(s.follow_up_resolved_at)}
                          {s.follow_up_resolved_by_name ? ` por ${s.follow_up_resolved_by_name}` : ''}
                          {s.follow_up_resolution_notes ? ` · ${s.follow_up_resolution_notes}` : ''}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="sdv-muted">
                      No requiere seguimiento.{s.next_maintenance_date && ` Próximo mantenimiento sugerido: ${formatDateOnly(s.next_maintenance_date)}.`}
                    </p>
                  )}
                  {showResolve && (
                    <div className="sdv-resolve">
                      <input value={resolveNotes} maxLength={255} onChange={(e) => setResolveNotes(e.target.value)} placeholder="Nota (opcional): cómo se atendió" />
                      <UiButton size="sm" variant="ghost" onClick={() => setShowResolve(false)} disabled={resolving}>Cancelar</UiButton>
                      <UiButton size="sm" icon="check" loading={resolving} onClick={handleResolve}>Confirmar</UiButton>
                    </div>
                  )}
                </Card>

                <Card tone="indigo" icon="users" title="Conformidad del cliente">
                  <div className="sdv-conf">
                    <div className="sdv-conf__data">
                      <strong>{s.conformity_name || '—'}</strong>
                      <span className="sdv-muted">DNI {s.conformity_dni || '—'}</span>
                      {s.customer_conformity && <span className="sdv-chip sdv-chip--green">✓ Informado y conforme</span>}
                    </div>
                    {s.customer_signature && (
                      <figure className="sdv-sign">
                        <img src={getUploadUrl(s.customer_signature)} alt="Firma del cliente" />
                        <figcaption>Firma</figcaption>
                      </figure>
                    )}
                  </div>
                </Card>

              </div>
            </div>
          </div>
        )}
      </UiModal>

      <FilePreviewModal
        isOpen={Boolean(preview)}
        onClose={() => setPreview(null)}
        fileUrl={preview?.url}
        fileName={preview?.name}
        title={preview?.title}
        contentType="image/jpeg"
      />
    </>
  );
};

export default MaintenanceServiceDetailModal;
