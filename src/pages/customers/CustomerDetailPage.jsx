import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../../features/auth/useAuth';
import { customerService } from '../../services/customerService';
import { CustomerForm } from '../../components/customers/CustomerForm';
import { PaymentBehaviorBadge } from '../../components/customers/PaymentBehaviorBadge';
import { CustomerHistoryTimeline } from '../../components/customers/CustomerHistoryTimeline';
import { CustomerGeneralTab } from '../../components/customers/detail/CustomerGeneralTab';
import { CustomerCreditInfoTab } from '../../components/customers/detail/CustomerCreditInfoTab';
import { CustomerCreditsTab } from '../../components/customers/detail/CustomerCreditsTab';
import { CustomerOrdersTab } from '../../components/customers/detail/CustomerOrdersTab';
import { CustomerWalletTab } from '../../components/customers/detail/CustomerWalletTab';
import { CustomerLoansTab } from '../../components/customers/detail/CustomerLoansTab';
import { CustomerBalloonsTab } from '../../components/customers/detail/CustomerBalloonsTab';
import { CustomerServicesTab } from '../../components/customers/detail/CustomerServicesTab';
import { BadgeNivel } from '../../components/customers/BadgeNivel';
import { CustomerAddress } from '../../components/common/CustomerIdentity';
import {
  CUSTOMER_TYPE_LABELS,
  canEditPaymentBehavior,
  formatCurrency,
  formatDate
} from '../../utils/customerProfile';
import '../../styles/components/customers.css';
import '../../styles/components/customerProfile.css';
import '../../styles/components/customerDetail.css';

const TABS = [
  { id: 'general', icon: '🪪', label: 'Información General' },
  { id: 'credit', icon: '🧾', label: 'Información de Crédito' },
  { id: 'credits', icon: '💳', label: 'Créditos' },
  { id: 'orders', icon: '📦', label: 'Pedidos' },
  { id: 'wallet', icon: '👛', label: 'Billetera Ganagas' },
  { id: 'loans', icon: '🛢️', label: 'Préstamos de envases' },
  { id: 'balloons', icon: '🔥', label: 'Balones que usa' },
  { id: 'services', icon: '🧽', label: 'Historial de Servicios' },
  { id: 'history', icon: '🕘', label: 'Historial' }
];

const initials = (name = '') =>
  name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('') || '?';

/**
 * Vista 360 del cliente: ficha, crédito, pedidos, billetera, envases e historial.
 */
export const CustomerDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { getUserRole } = useAuth();
  const role = getUserRole();

  const [profile, setProfile] = useState(null);
  const [error, setError] = useState(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const activeTab = TABS.some((t) => t.id === searchParams.get('tab')) ? searchParams.get('tab') : 'general';
  const setActiveTab = (tab) => setSearchParams(tab === 'general' ? {} : { tab }, { replace: true });

  const loadProfile = useCallback(async () => {
    setError(null);
    try {
      const response = await customerService.getProfile(id);
      setProfile(response.data);
    } catch (err) {
      setError(err.status === 404 ? 'Cliente no encontrado' : (err.message || 'No se pudo cargar el cliente'));
    }
  }, [id]);

  useEffect(() => {
    setProfile(null);
    loadProfile();
  }, [loadProfile, refreshKey]);

  const handleSave = async (formData) => {
    setSaving(true);
    try {
      await customerService.update(id, formData);
      setIsEditOpen(false);
      setRefreshKey((key) => key + 1);
    } catch (err) {
      alert('Error al guardar el cliente: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  if (error) {
    return (
      <div className="customers-page">
        <div className="customers-container">
          <div className="cd-error">
            <span>⚠️ {error}</span>
            <button type="button" className="cp-btn cp-btn--outline" onClick={() => navigate('/customers')}>← Volver a clientes</button>
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="customers-page">
        <div className="cp-loading cd-page-loading"><span className="cp-spinner" /> Cargando vista del cliente...</div>
      </div>
    );
  }

  const { customer, credit, wallet, orders, purchases } = profile;
  const isActive = customer.status === 'active';
  const isCredit = credit.payment_condition === 'CREDITO';

  return (
    <div className="customers-page">
      <div className="customers-container">
        {/* Encabezado */}
        <div className="cp-page-header">
          <div className="cp-page-title">
            <button type="button" className="cd-back" onClick={() => navigate('/customers')} aria-label="Volver a clientes">←</button>
            <div>
              <h1>Detalle del Cliente</h1>
              <p>Consulta y gestiona la información completa del cliente.</p>
            </div>
          </div>
          <div className="cp-page-actions">
            <button type="button" className="cp-btn cp-btn--ghost" onClick={() => setActiveTab('history')}>🕘 Historial</button>
            <button type="button" className="cp-btn cp-btn--primary" onClick={() => setIsEditOpen(true)}>✏️ Editar</button>
          </div>
        </div>

        {/* Tarjeta del cliente */}
        <section className="cd-hero">
          <div className="cd-hero-main">
            <span className="cd-avatar">{initials(customer.full_name)}</span>
            <div className="cd-hero-name">
              <span className="cd-hero-label">Cliente · {CUSTOMER_TYPE_LABELS[customer.customer_type]}</span>
              <h2>{customer.full_name}</h2>
              <div className="cd-hero-tags">
                <span className={`cd-status ${isActive ? 'cd-status--active' : 'cd-status--inactive'}`}>
                  {isActive ? '● Cliente activo' : '● Cliente inactivo'}
                </span>
                <BadgeNivel nivel={customer.loyalty_level} />
                <span className="customers-referral-code">{customer.referral_code}</span>
              </div>
            </div>
          </div>
          <div className="cd-hero-facts">
            <div className="cd-hero-fact">
              <span>Dirección</span>
              <CustomerAddress address={customer.address} district={customer.district} fallback="Sin dirección" clamp={false} />
            </div>
            <div className="cd-hero-fact"><span>📞 Teléfono</span><strong>{customer.phone || '—'}</strong></div>
            <div className="cd-hero-fact"><span>✉️ Email</span><strong>{customer.email}</strong></div>
            <div className="cd-hero-fact"><span>🗓️ Cliente desde</span><strong>{formatDate(customer.date_time_registration)}</strong></div>
          </div>
        </section>

        {/* Indicadores clave */}
        <div className="cd-strip">
          <div className="cd-strip-item">
            <span>Comportamiento de pago</span>
            <PaymentBehaviorBadge behavior={credit.payment_behavior} />
          </div>
          <div className="cd-strip-item">
            <span>Condición</span>
            <strong>{isCredit ? `Crédito · ${credit.credit_days} días` : 'Contado'}</strong>
          </div>
          <div className="cd-strip-item">
            <span>Deuda actual</span>
            <strong className={credit.pending_debt > 0 ? 'cp-debt' : 'cp-debt cp-debt--zero'}>{formatCurrency(credit.pending_debt)}</strong>
            {credit.overdue_debt > 0 && <em className="cp-cell-sub cp-cell-sub--danger">Vencido {formatCurrency(credit.overdue_debt)}</em>}
          </div>
          <div className="cd-strip-item">
            <span>Límite / Disponible</span>
            <strong>{isCredit ? `${formatCurrency(credit.credit_limit)} / ${formatCurrency(credit.available_credit)}` : 'No aplica'}</strong>
          </div>
          <div className="cd-strip-item">
            <span>Saldo Ganagas</span>
            <strong>{formatCurrency(wallet.balance)}</strong>
          </div>
          <div className="cd-strip-item">
            <span>Total comprado</span>
            <strong>{formatCurrency(orders.total_spent)}</strong>
            <em className="cp-cell-sub">{orders.delivered_orders} pedido(s) entregados</em>
          </div>
          <div className="cd-strip-item">
            <span>Frecuencia de compra</span>
            <strong>
              {purchases?.frequency?.avg_days ? `Cada ~${Math.round(purchases.frequency.avg_days)} días` : '—'}
            </strong>
            <em className="cp-cell-sub">
              {purchases?.has_history
                ? `Última hace ${purchases.last_purchase.days_elapsed} día(s)`
                : 'Sin historial de compras'}
            </em>
          </div>
        </div>

        {/* Pestañas */}
        <nav className="cd-tabs" role="tablist">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`cd-tab ${activeTab === tab.id ? 'cd-tab--active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <span aria-hidden="true">{tab.icon}</span> {tab.label}
            </button>
          ))}
        </nav>

        <div className="cd-tab-panel">
          {activeTab === 'general' && <CustomerGeneralTab profile={profile} />}
          {activeTab === 'credit' && (
            <CustomerCreditInfoTab
              profile={profile}
              canEdit={canEditPaymentBehavior(role)}
              onEdit={() => setIsEditOpen(true)}
              onRiskCleared={() => setRefreshKey((k) => k + 1)}
            />
          )}
          {activeTab === 'credits' && <CustomerCreditsTab customerId={customer.id} refreshKey={refreshKey} />}
          {activeTab === 'orders' && <CustomerOrdersTab customerId={customer.id} />}
          {activeTab === 'wallet' && <CustomerWalletTab customerId={customer.id} canOpenGanagas={role === 'GERENTE'} />}
          {activeTab === 'loans' && <CustomerLoansTab customerId={customer.id} customerName={customer.full_name} />}
          {activeTab === 'balloons' && <CustomerBalloonsTab customerId={customer.id} canEdit={role === 'GERENTE'} />}
          {activeTab === 'services' && <CustomerServicesTab customerId={customer.id} />}
          {activeTab === 'history' && (
            <section className="cd-card">
              <h3 className="cd-card-title">🕘 Historial de modificaciones</h3>
              <CustomerHistoryTimeline customerId={customer.id} refreshKey={refreshKey} />
            </section>
          )}
        </div>

        <p className="cd-footnote">
          ¿Necesitas registrar un pago? Ve a <Link to="/customer-credits" className="cd-link">Créditos Clientes</Link>.
        </p>
      </div>

      {isEditOpen && (
        <div className="customers-modal-overlay" onClick={() => setIsEditOpen(false)}>
          <div className="customers-modal cp-form-modal" onClick={(e) => e.stopPropagation()}>
            <div className="customers-modal-header">
              <div>
                <h2 className="customers-modal-title"><span className="customers-modal-title-icon">✏️</span>Editar Cliente</h2>
                <p className="cp-modal-subtitle">{customer.full_name}</p>
              </div>
              <button onClick={() => setIsEditOpen(false)} className="customers-modal-close" aria-label="Cerrar">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <div className="customers-modal-body">
              <CustomerForm initialData={customer} onSubmit={handleSave} onCancel={() => setIsEditOpen(false)} loading={saving} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
