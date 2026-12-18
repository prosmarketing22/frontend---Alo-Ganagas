import { useState } from 'react';
import { UiButton, StatusBadge } from '../../ui';
import { homeServiceService } from '../../../services/homeServiceService';
import {
  APPROVAL_STATUS,
  ITEM_SOURCE_LABEL,
  formatDateTime,
  formatSoles
} from '../../../utils/homeServiceLabels';

const ADD_STATUSES_BASE = ['CONFIRMADO', 'ASIGNADO', 'EN_CAMINO', 'EN_DOMICILIO', 'EN_PROCESO'];
const qty = (n) => (Number.isInteger(Number(n)) ? String(Number(n)) : Number(n).toFixed(3).replace(/0+$/, '').replace(/\.$/, ''));

/**
 * Productos e insumos del servicio (Gerencia / Base):
 * - Aprobar o rechazar lo que pidió el repartidor (con monto adicional al cliente si corresponde).
 * - Registrar productos del inventario (se descuentan del almacén) o insumos comprados afuera.
 * - Quitar un insumo (lo descontado vuelve al almacén). Un servicio finalizado solo lo corrige Gerencia.
 */
export const ServiceItemsSection = ({ request, role, run, busy }) => {
  const isGerente = role === 'GERENTE';
  const items = request.items || [];
  const active = items.filter((i) => i.status === 'active');
  const voided = items.filter((i) => i.status !== 'active');
  const canAdd = isGerente ? [...ADD_STATUSES_BASE, 'FINALIZADO'].includes(request.status) : ADD_STATUSES_BASE.includes(request.status);
  const canVoid = request.status !== 'CANCELADO' && (isGerente || request.status !== 'FINALIZADO');

  const [deciding, setDeciding] = useState(null); // { item, approve, note, extra_charge }
  const [voiding, setVoiding] = useState(null); // { item, reason }
  const [adding, setAdding] = useState(null); // { source, product_id, name, quantity, unit_cost, note }
  const [catalog, setCatalog] = useState(null);
  const [showVoided, setShowVoided] = useState(false);

  const openAdd = async () => {
    setAdding({ source: 'INVENTARIO', product_id: '', name: '', quantity: '1', unit_cost: '', unit_name: '', note: '' });
    if (!catalog) {
      try {
        const response = await homeServiceService.getItemsCatalog();
        setCatalog(response.data);
      } catch {
        setCatalog({ warehouse: null, products: [] });
      }
    }
  };

  const product = catalog?.products?.find((p) => String(p.id) === String(adding?.product_id));
  const approvedTotal = active.filter((i) => i.approval_status === 'APROBADO').reduce((sum, i) => sum + Number(i.total_cost || 0), 0);

  return (
    <>
      {active.length === 0 ? (
        <p className="hsa-muted">Sin productos ni insumos registrados.</p>
      ) : (
        <div className="hsa-table-wrap">
          <table className="hsa-table">
            <thead>
              <tr><th>Producto / insumo</th><th className="hsa-num">Cant.</th><th className="hsa-num">C. unit.</th><th className="hsa-num">Total</th><th>Estado</th><th /></tr>
            </thead>
            <tbody>
              {active.map((item) => {
                const approval = APPROVAL_STATUS[item.approval_status] || APPROVAL_STATUS.APROBADO;
                return (
                  <tr key={item.id} className={item.approval_status === 'RECHAZADO' ? 'is-void' : ''}>
                    <td>
                      <strong>{item.name}</strong>
                      <small className="hsx-item-meta">
                        {ITEM_SOURCE_LABEL[item.source]}{item.warehouse_name ? ` · ${item.warehouse_name}` : ''} · {item.registered_by_name || '—'} · {formatDateTime(item.date_time_registration)}
                      </small>
                      {item.request_note && <small className="hsx-item-meta">Motivo: “{item.request_note}”</small>}
                      {item.decision_note && <small className="hsx-item-meta">Respuesta de {item.decided_by_name || 'la oficina'}: “{item.decision_note}”</small>}
                      {Number(item.extra_charge) > 0 && <small className="hsx-item-meta">Adicional cobrado al cliente: {formatSoles(item.extra_charge)}</small>}
                    </td>
                    <td className="hsa-num">{qty(item.quantity)}{item.unit_name ? ` ${item.unit_name}` : ''}</td>
                    <td className="hsa-num">{formatSoles(item.unit_cost)}</td>
                    <td className="hsa-num">{formatSoles(item.total_cost)}</td>
                    <td><StatusBadge tone={approval.tone} size="sm">{approval.label}</StatusBadge></td>
                    <td className="hsx-item-actions">
                      {item.approval_status === 'PENDIENTE' && !['FINALIZADO', 'CANCELADO'].includes(request.status) && (
                        <>
                          <button type="button" className="hsa-mini-btn hsx-mini-btn--ok" onClick={() => setDeciding({ item, approve: true, note: '', extra_charge: '' })}>Aprobar</button>
                          <button type="button" className="hsa-mini-btn hsa-mini-btn--danger" onClick={() => setDeciding({ item, approve: false, note: '', extra_charge: '' })}>Rechazar</button>
                        </>
                      )}
                      {canVoid && item.approval_status !== 'PENDIENTE' && (
                        <button type="button" className="hsa-mini-btn hsa-mini-btn--danger" onClick={() => setVoiding({ item, reason: '' })}>Quitar</button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr><td colSpan={3}>Total aprobado</td><td className="hsa-num"><strong>{formatSoles(approvedTotal)}</strong></td><td colSpan={2} /></tr>
            </tfoot>
          </table>
        </div>
      )}

      {deciding && (
        <div className="hsa-inline-form">
          <strong className="hsa-inline-form__title">
            {deciding.approve ? 'Aprobar' : 'Rechazar'}: {deciding.item.name} × {qty(deciding.item.quantity)} ({formatSoles(deciding.item.total_cost)})
          </strong>
          {deciding.approve && deciding.item.source === 'INVENTARIO' && <p className="hsa-hint">Al aprobar se descuenta del almacén de insumos.</p>}
          <div className="hsa-form-grid">
            <label className="hsa-label">{deciding.approve ? 'Nota para el repartidor (opcional)' : 'Motivo del rechazo (lo verá el repartidor)'}
              <input className="hsa-input" maxLength={300} value={deciding.note} onChange={(e) => setDeciding({ ...deciding, note: e.target.value })} />
            </label>
            {deciding.approve && (
              <label className="hsa-label">Cobrar adicional al cliente (S/, opcional)
                <input className="hsa-input" type="number" min="0" step="0.50" value={deciding.extra_charge} onChange={(e) => setDeciding({ ...deciding, extra_charge: e.target.value })} placeholder="0.00" />
              </label>
            )}
          </div>
          <div className="hsa-row-actions">
            <UiButton variant="ghost" size="sm" onClick={() => setDeciding(null)}>Volver</UiButton>
            <UiButton
              size="sm"
              className={deciding.approve ? '' : 'hsa-danger-solid'}
              loading={busy === 'decide'}
              onClick={async () => {
                const ok = await run('decide', () => homeServiceService.decideItem(request.id, deciding.item.id, {
                  approve: deciding.approve,
                  note: deciding.note,
                  extra_charge: deciding.extra_charge === '' ? null : deciding.extra_charge
                }));
                if (ok) setDeciding(null);
              }}
            >{deciding.approve ? 'Aprobar' : 'Rechazar'}</UiButton>
          </div>
        </div>
      )}

      {voiding && (
        <div className="hsa-inline-form">
          <strong className="hsa-inline-form__title">Quitar {voiding.item.name}{voiding.item.inventory_movement_id ? ' (vuelve al almacén)' : ''}</strong>
          <label className="hsa-label">Motivo
            <input className="hsa-input" maxLength={300} value={voiding.reason} onChange={(e) => setVoiding({ ...voiding, reason: e.target.value })} placeholder="Ej.: no se usó, registrado por error" />
          </label>
          <div className="hsa-row-actions">
            <UiButton variant="ghost" size="sm" onClick={() => setVoiding(null)}>Volver</UiButton>
            <UiButton
              size="sm"
              className="hsa-danger-solid"
              loading={busy === 'voidItem'}
              onClick={async () => {
                const ok = await run('voidItem', () => homeServiceService.voidItem(request.id, voiding.item.id, voiding.reason));
                if (ok) setVoiding(null);
              }}
            >Quitar</UiButton>
          </div>
        </div>
      )}

      {adding && (
        <div className="hsa-inline-form">
          <strong className="hsa-inline-form__title">Registrar producto o insumo</strong>
          <div className="hsx-source-toggle">
            <label className="hsa-check">
              <input type="radio" checked={adding.source === 'INVENTARIO'} onChange={() => setAdding({ ...adding, source: 'INVENTARIO' })} />
              Del inventario{catalog?.warehouse ? ` (${catalog.warehouse.name})` : ''}
            </label>
            <label className="hsa-check">
              <input type="radio" checked={adding.source === 'EXTERNO'} onChange={() => setAdding({ ...adding, source: 'EXTERNO' })} />
              Comprado afuera
            </label>
          </div>
          {adding.source === 'INVENTARIO' ? (
            <div className="hsa-form-grid">
              <label className="hsa-label">Producto
                <select className="hsa-input" value={adding.product_id} onChange={(e) => setAdding({ ...adding, product_id: e.target.value })}>
                  <option value="">{catalog ? 'Selecciona…' : 'Cargando…'}</option>
                  {(catalog?.products || []).map((p) => (
                    <option key={p.id} value={p.id} disabled={p.stock <= 0}>
                      {p.name}{p.brand ? ` · ${p.brand}` : ''} · stock {p.stock} · {formatSoles(p.unit_cost)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="hsa-label">Cantidad{product?.unit_name ? ` (${product.unit_name})` : ''}
                <input className="hsa-input" type="number" min="0" step={product?.allows_decimals ? '0.01' : '1'} value={adding.quantity} onChange={(e) => setAdding({ ...adding, quantity: e.target.value })} />
              </label>
            </div>
          ) : (
            <div className="hsa-form-grid hsx-form-grid--3">
              <label className="hsa-label">Insumo
                <input className="hsa-input" maxLength={120} value={adding.name} onChange={(e) => setAdding({ ...adding, name: e.target.value })} placeholder="Ej.: válvula de paso" />
              </label>
              <label className="hsa-label">Cantidad
                <input className="hsa-input" type="number" min="0" step="0.01" value={adding.quantity} onChange={(e) => setAdding({ ...adding, quantity: e.target.value })} />
              </label>
              <label className="hsa-label">Costo unitario (S/)
                <input className="hsa-input" type="number" min="0" step="0.10" value={adding.unit_cost} onChange={(e) => setAdding({ ...adding, unit_cost: e.target.value })} />
              </label>
            </div>
          )}
          <label className="hsa-label">Nota (opcional)
            <input className="hsa-input" maxLength={300} value={adding.note} onChange={(e) => setAdding({ ...adding, note: e.target.value })} />
          </label>
          {product && adding.quantity && (
            <p className="hsa-hint">Costo: {formatSoles(Number(product.unit_cost) * Number(adding.quantity || 0))} · se descuenta del almacén al guardar.</p>
          )}
          <div className="hsa-row-actions">
            <UiButton variant="ghost" size="sm" onClick={() => setAdding(null)}>Volver</UiButton>
            <UiButton
              size="sm"
              loading={busy === 'addItem'}
              onClick={async () => {
                const ok = await run('addItem', () => homeServiceService.addItem(request.id, {
                  source: adding.source,
                  product_id: adding.source === 'INVENTARIO' ? adding.product_id : undefined,
                  name: adding.source === 'EXTERNO' ? adding.name : undefined,
                  quantity: adding.quantity,
                  unit_cost: adding.source === 'EXTERNO' ? adding.unit_cost : undefined,
                  note: adding.note
                }));
                if (ok) setAdding(null);
              }}
            >Registrar</UiButton>
          </div>
        </div>
      )}

      <div className="hsa-row-actions hsx-items-footer">
        {voided.length > 0 && (
          <button type="button" className="hsa-mini-btn" onClick={() => setShowVoided((v) => !v)}>
            {showVoided ? 'Ocultar quitados' : `Ver quitados (${voided.length})`}
          </button>
        )}
        {canAdd && !adding && <UiButton size="sm" variant="outline" icon="plus" onClick={openAdd}>Registrar producto o insumo</UiButton>}
      </div>
      {showVoided && (
        <ul className="hsa-list">
          {voided.map((i) => (
            <li key={i.id} className="hsa-muted">{i.name} × {qty(i.quantity)} · {formatSoles(i.total_cost)} · quitado por {i.voided_by_name || '—'}: {i.void_reason}</li>
          ))}
        </ul>
      )}
    </>
  );
};

export default ServiceItemsSection;
