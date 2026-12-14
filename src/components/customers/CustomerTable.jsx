import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { BadgeNivel } from './BadgeNivel';
import { PaymentBehaviorBadge } from './PaymentBehaviorBadge';
import { CustomerIdentity } from '../common/CustomerIdentity';
import { TopScrollContainer } from '../ui/TopScrollContainer';
import { WhatsAppLogo } from '../portal/WhatsAppLogo';
import { AppAccessStatus } from './app-access/AppAccessStatus';
import {
  CUSTOMER_TYPE_LABELS,
  ROLE_LABELS,
  SELF_REGISTRATION_LABEL,
  formatCurrency,
  formatDate,
  formatTime
} from '../../utils/customerProfile';

/**
 * Columnas que se pueden mostrar u ocultar (botón "Columnas").
 * "#", "Cliente" y "Acciones" siempre se muestran.
 */
export const CUSTOMER_TABLE_COLUMNS = [
  { key: 'code', label: 'Código / DNI' },
  { key: 'type', label: 'Tipo' },
  { key: 'phone', label: 'Teléfono' },
  { key: 'level', label: 'Nivel' },
  { key: 'behavior', label: 'Comportamiento de pago' },
  { key: 'condition', label: 'Condición' },
  { key: 'credit_limit', label: 'Límite crédito' },
  { key: 'ganagas', label: 'Saldo Ganagas' },
  { key: 'debt', label: 'Deuda actual' },
  { key: 'status', label: 'Estado' },
  { key: 'registered', label: 'Registro' },
  { key: 'follow_up', label: 'Seguimiento' },
  { key: 'app_status', label: 'Estado de App' }
];

// Ancho mínimo de la tabla según las columnas visibles (con todas: 1310 px)
const BASE_MIN_WIDTH = 400;
const COLUMN_MIN_WIDTH = 70;

const ALL_COLUMNS_VISIBLE = () => true;

// Umbral (en días) sin compras a partir del cual se marca "Sin compras recientes".
const INACTIVITY_DAYS = 30;

// Estado de seguimiento (solo informativo, NO afecta el acceso del cliente).
const getFollowUpStatus = (customer) => {
  const referenceDate = customer.last_purchase_date || customer.date_time_registration;
  if (!referenceDate) return { level: 'unknown', label: 'Sin datos', detail: null, title: 'Sin fecha de compra ni registro' };
  const days = Math.floor((Date.now() - new Date(referenceDate).getTime()) / 86400000);
  if (customer.last_purchase_date) {
    const detail = `Últ. compra ${formatDate(customer.last_purchase_date)}`;
    return days > INACTIVITY_DAYS
      ? { level: 'stale', label: 'Sin compras recientes', detail, title: `Última compra hace ${days} día(s)` }
      : { level: 'ok', label: 'Al día', detail, title: `Última compra hace ${days} día(s)` };
  }
  return days > INACTIVITY_DAYS
    ? { level: 'stale', label: 'Sin compras', detail: `Registrado hace ${days} días`, title: `Registrado hace ${days} día(s), sin compras` }
    : { level: 'ok', label: 'Cliente nuevo', detail: 'Aún sin compras', title: `Registrado hace ${days} día(s)` };
};

const SortHeader = ({ label, field, sort, onSortChange }) => {
  const options = {
    name: { asc: 'name' },
    debt: { desc: 'debt_desc' },
    registered: { desc: 'registered_desc', asc: 'registered_asc' }
  }[field];
  const active = Object.values(options).includes(sort);
  const next = field === 'registered'
    ? (sort === 'registered_desc' ? 'registered_asc' : 'registered_desc')
    : Object.values(options)[0];
  const arrow = !active ? '↕' : sort === 'registered_asc' || sort === 'name' ? '↑' : '↓';
  return (
    <button type="button" className={`cp-sort ${active ? 'cp-sort--active' : ''}`} onClick={() => onSortChange(next)}>
      {label} <span aria-hidden="true">{arrow}</span>
    </button>
  );
};

/** Menú "⋯" con las acciones secundarias de la fila */
const MENU_WIDTH = 200;
const MENU_HEIGHT = 140;

const RowMenu = ({ customer, onViewPrices, onViewReferrals, onDelete }) => {
  const [position, setPosition] = useState(null);
  const ref = useRef(null);
  const open = Boolean(position);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setPosition(null); };
    const closeNow = () => setPosition(null);
    document.addEventListener('mousedown', close);
    window.addEventListener('scroll', closeNow, true);
    window.addEventListener('resize', closeNow);
    return () => {
      document.removeEventListener('mousedown', close);
      window.removeEventListener('scroll', closeNow, true);
      window.removeEventListener('resize', closeNow);
    };
  }, [open]);

  // El menú se posiciona fijo junto al botón para no quedar recortado por el scroll de la tabla
  const toggle = (e) => {
    if (open) { setPosition(null); return; }
    const rect = e.currentTarget.getBoundingClientRect();
    const opensUp = rect.bottom + MENU_HEIGHT > window.innerHeight;
    setPosition({
      top: opensUp ? rect.top - MENU_HEIGHT - 4 : rect.bottom + 4,
      left: Math.max(8, rect.right - MENU_WIDTH)
    });
  };

  const run = (action) => { setPosition(null); action(customer); };

  return (
    <div className="cp-row-menu" ref={ref}>
      <button type="button" className="customers-action-btn cp-action--more" title="Más acciones" onClick={toggle}>
        ⋯
      </button>
      {open && (
        <div className="cp-row-menu-list" style={{ top: position.top, left: position.left, width: MENU_WIDTH }}>
          <button type="button" onClick={() => run(onViewPrices)}>💲 Precios especiales</button>
          <button type="button" onClick={() => run(onViewReferrals)}>
            👥 Referidos ({customer.active_referrals_count || 0})
          </button>
          {onDelete && (
            <button type="button" className="cp-row-menu-danger" onClick={() => run(onDelete)}>🗑️ Eliminar</button>
          )}
        </div>
      )}
    </div>
  );
};

export const CustomerTable = ({
  data,
  loading,
  sort,
  onSortChange,
  onEdit,
  onDelete,
  onViewHistory,
  onViewReferrals,
  onViewPrices,
  onToggleStatus,
  onSendAccess,
  startIndex = 0,
  isColumnVisible = ALL_COLUMNS_VISIBLE
}) => {
  const show = isColumnVisible;

  if (loading) {
    return (
      <div className="customers-table-loading">
        <div className="customers-spinner"></div>
        <span>Cargando clientes...</span>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="customers-table-empty">
        <span className="customers-table-empty-icon">👤</span>
        <p>No se encontraron clientes con los filtros seleccionados</p>
      </div>
    );
  }

  const visibleOptional = CUSTOMER_TABLE_COLUMNS.filter((column) => show(column.key)).length;

  return (
    <TopScrollContainer className="customers-table-container" ariaLabel="Desplazar la tabla de clientes">
      <table
        className="customers-table cp-customers-table ui-row-hover"
        style={{ minWidth: BASE_MIN_WIDTH + visibleOptional * COLUMN_MIN_WIDTH }}
      >
        <thead>
          <tr>
            <th>#</th>
            <th><SortHeader label="Cliente" field="name" sort={sort} onSortChange={onSortChange} /></th>
            {show('code') && <th>Código / DNI</th>}
            {show('type') && <th>Tipo</th>}
            {show('phone') && <th>Teléfono</th>}
            {show('level') && <th>Nivel</th>}
            {show('behavior') && <th>Comportamiento de pago</th>}
            {show('condition') && <th>Condición</th>}
            {show('credit_limit') && <th className="cp-num">Límite crédito</th>}
            {show('ganagas') && <th className="cp-num">Saldo Ganagas</th>}
            {show('debt') && (
              <th className="cp-num"><SortHeader label="Deuda actual" field="debt" sort={sort} onSortChange={onSortChange} /></th>
            )}
            {show('status') && <th>Estado</th>}
            {show('registered') && (
              <th><SortHeader label="Registro" field="registered" sort={sort} onSortChange={onSortChange} /></th>
            )}
            {show('follow_up') && <th>Seguimiento</th>}
            {show('app_status') && <th className="cp-app-status-th">Estado de App</th>}
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {data.map((customer, index) => {
            const followUp = getFollowUpStatus(customer);
            const debt = parseFloat(customer.pending_debt) || 0;
            const overdue = parseFloat(customer.overdue_debt) || 0;
            const isCredit = customer.payment_condition === 'CREDITO';
            return (
              <tr key={customer.id}>
                <td className="cp-muted">{startIndex + index + 1}</td>
                <td>
                  <CustomerIdentity
                    className="customers-info"
                    address={customer.address}
                    district={customer.district}
                    name={
                      <Link to={`/customers/${customer.id}`} className="customers-info-name cp-name-link">
                        {customer.full_name}
                      </Link>
                    }
                    details={[customer.email && <span className="customers-info-email">{customer.email}</span>]}
                  />
                </td>
                {show('code') && (
                  <td>
                    <span className="customers-referral-code" title="Código para compartir">{customer.referral_code || '-'}</span>
                    <span className="cp-cell-sub" title="DNI / RUC">{customer.dni || 'Sin DNI / RUC'}</span>
                  </td>
                )}
                {show('type') && (
                  <td>
                    <span className={`customers-type ${customer.customer_type === 'NEGOCIO' ? 'customers-type--negocio' : ''}`}>
                      {CUSTOMER_TYPE_LABELS[customer.customer_type] || customer.customer_type}
                    </span>
                  </td>
                )}
                {show('phone') && <td>{customer.phone || '-'}</td>}
                {show('level') && <td><BadgeNivel nivel={customer.loyalty_level} /></td>}
                {show('behavior') && <td><PaymentBehaviorBadge behavior={customer.payment_behavior} size="sm" /></td>}
                {show('condition') && (
                  <td>
                    <span className={`cp-condition cp-condition--${isCredit ? 'credit' : 'cash'}`}>
                      {isCredit ? 'Crédito' : 'Contado'}
                    </span>
                    {isCredit && <span className="cp-cell-sub">{customer.credit_days} días</span>}
                  </td>
                )}
                {show('credit_limit') && (
                  <td className="cp-num">{isCredit ? formatCurrency(customer.credit_limit) : <span className="cp-muted">—</span>}</td>
                )}
                {show('ganagas') && <td className="cp-num customers-balance">{formatCurrency(customer.ganagas_balance)}</td>}
                {show('debt') && (
                  <td className="cp-num">
                    <span className={debt > 0 ? 'cp-debt' : 'cp-debt cp-debt--zero'}>{formatCurrency(debt)}</span>
                    {overdue > 0 && <span className="cp-cell-sub cp-cell-sub--danger">Vencido {formatCurrency(overdue)}</span>}
                  </td>
                )}
                {show('status') && (
                  <td>
                    <button
                      onClick={() => onToggleStatus(customer)}
                      className={`customers-status-btn ${customer.status === 'active' ? 'customers-status-btn--active' : 'customers-status-btn--inactive'}`}
                      title={customer.status === 'active' ? 'Clic para inactivar' : 'Clic para activar'}
                    >
                      {customer.status === 'active' ? 'Activo' : 'Inactivo'}
                    </button>
                  </td>
                )}
                {show('registered') && (
                  <td>
                    <div className="cp-registration">
                      <span className="cp-registration-date">
                        {formatDate(customer.date_time_registration)} <em>{formatTime(customer.date_time_registration)}</em>
                      </span>
                      <span className="cp-registration-by" title="Registrado por">
                        {customer.registered_by_name || SELF_REGISTRATION_LABEL}
                      </span>
                      {customer.registered_by_name && (
                        <span className="cp-cell-sub">{ROLE_LABELS[customer.registration_role] || customer.registration_role}</span>
                      )}
                    </div>
                  </td>
                )}
                {show('follow_up') && (
                  <td>
                    <span className={`customers-followup customers-followup--${followUp.level}`} title={followUp.title}>
                      {followUp.label}
                    </span>
                    {followUp.detail && <span className="cp-cell-sub">{followUp.detail}</span>}
                  </td>
                )}
                {show('app_status') && (
                  <td className="cp-app-status-td"><AppAccessStatus row={customer} /></td>
                )}
                <td>
                  <div className="customers-actions">
                    <Link to={`/customers/${customer.id}`} className="customers-action-btn cp-action--view" title="Ver vista 360">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    </Link>
                    <button onClick={() => onEdit(customer)} className="customers-action-btn customers-action-btn--edit" title="Editar">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                      </svg>
                    </button>
                    <button onClick={() => onViewHistory(customer)} className="customers-action-btn cp-action--history" title="Historial de modificaciones">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                        <path d="M3 3v5h5" />
                        <path d="M12 7v5l3 2" />
                      </svg>
                    </button>
                    {onSendAccess && (
                      <button
                        type="button"
                        onClick={() => onSendAccess(customer)}
                        className="customers-action-btn cp-action--whatsapp"
                        title={customer.app_status === 'SIN_ENVIAR' && !Number(customer.app_attempts)
                          ? 'Enviar acceso a la App por WhatsApp'
                          : 'Reenviar acceso a la App por WhatsApp'}
                        aria-label="Enviar acceso a la App por WhatsApp"
                      >
                        <WhatsAppLogo className="cp-action--whatsapp__logo" />
                      </button>
                    )}
                    <RowMenu
                      customer={customer}
                      onViewPrices={onViewPrices}
                      onViewReferrals={onViewReferrals}
                      onDelete={onDelete}
                    />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </TopScrollContainer>
  );
};
