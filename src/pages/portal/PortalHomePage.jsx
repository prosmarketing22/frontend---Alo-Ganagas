import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../features/auth/useAuth';
import { usePortalApi } from '../../hooks/useApi/usePortalApi';
import { useCustomerService } from '../../hooks/useCustomerService';
import { BalanceCard } from '../../components/portal/BalanceCard';
import { DebtCard } from '../../components/portal/DebtCard';
import { SummaryCard } from '../../components/portal/SummaryCard';
import { OrderTimeline } from '../../components/portal/OrderTimeline';
import { MaintenanceButton } from '../../components/portal/MaintenanceButton';
import { WaysToEarnSection } from '../../components/portal/WaysToEarnSection';
import { ContactButtons } from '../../components/portal/ContactButtons';
import { ScheduleBanner } from '../../components/portal/ScheduleBanner';
import { ScheduleInfoSheet } from '../../components/portal/ScheduleInfoSheet';
import { ShareAppButton } from '../../components/portal/ShareAppButton';
import { TutorialsStripe } from '../../components/portal/TutorialsStripe';
import { formatPhoneDisplay, formatScheduledAtShort } from '../../utils/businessHours';
import logo from '../../assets/logo.png';
import './PortalHomePage.css';

// Carrito con canasta cuadriculada (diseño 1.png)
const CartIcon = () => (
  <svg className="portal-home__action-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M1.8 3.4h2.9l2.5 11.2a1.5 1.5 0 001.47 1.18h9.4a1.5 1.5 0 001.45-1.12l1.95-7.6H5.6" />
    <path d="M6.6 9.6h14.1M7.3 12.7h12.6M10.6 6.9v8.8M14.7 6.9v8.8" strokeWidth="1.5" />
    <circle cx="9.6" cy="19.9" r="1.55" fill="currentColor" stroke="none" />
    <circle cx="17.4" cy="19.9" r="1.55" fill="currentColor" stroke="none" />
  </svg>
);

// Dos llaves combinadas cruzadas: boca abierta arriba y anillo abajo (diseño 1.png)
const Wrench = ({ maskId }) => (
  <g mask={`url(#${maskId})`}>
    <circle cx="5.6" cy="5.6" r="3.9" fill="currentColor" />
    <path d="M7.4 7.4l8.9 8.9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    <circle cx="18.2" cy="18.2" r="2.85" stroke="currentColor" strokeWidth="2.3" />
  </g>
);

const WrenchIcon = () => (
  <svg className="portal-home__action-svg portal-home__action-svg--tools" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <defs>
      {/* Ranura de la boca abierta, hacia la esquina superior */}
      <mask id="portal-home-wrench-jaw" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
        <rect width="24" height="24" fill="#fff" />
        <rect x="-1.45" y="-5.5" width="2.9" height="6" fill="#000" transform="translate(5.6 5.6) rotate(-45)" />
      </mask>
    </defs>
    <Wrench maskId="portal-home-wrench-jaw" />
    <g transform="matrix(-1 0 0 1 24 0)">
      <Wrench maskId="portal-home-wrench-jaw" />
    </g>
  </svg>
);

const UsersIcon = () => (
  <svg className="portal-home__action-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 00-3-3.87" />
    <path d="M16 3.13a4 4 0 010 7.75" />
  </svg>
);

// Sobre amarillo del encabezado "Último Pedido" (diseño 1.png)
const EnvelopeIcon = () => (
  <svg className="portal-home__section-svg" viewBox="0 0 22 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden="true">
    <rect x="1.4" y="1.4" width="19.2" height="13.2" rx="1.6" />
    <path d="M1.9 2.2l9.1 7 9.1-7" strokeLinecap="round" />
  </svg>
);

// Trazo amarillo bajo "ALOGANAGAS" en el subtítulo (diseño 1.png)
const BrandSwoosh = () => (
  <svg className="portal-home__brand-swoosh" viewBox="0 0 140 8" preserveAspectRatio="none" fill="none" aria-hidden="true">
    <path d="M2 6.2C30 2.6 92 1.4 138 3.6" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
  </svg>
);

export const PortalHomePage = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { getSummary, requestMaintenance } = usePortalApi();
  const customerService = useCustomerService();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [scheduleSheetOpen, setScheduleSheetOpen] = useState(false);

  useEffect(() => {
    loadSummary();
  }, []);

  const loadSummary = async () => {
    try {
      setError(null);
      const data = await getSummary();
      setSummary(data);
    } catch (error) {
      console.error('Error loading summary:', error);
      if (error.message?.includes('Cliente no encontrado')) {
        setError('customer_not_found');
      } else {
        setError('general');
      }
    } finally {
      setLoading(false);
    }
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Buenos días';
    if (hour < 19) return 'Buenas tardes';
    return 'Buenas noches';
  };

  const getFirstName = () => {
    const fullName = user?.full_name || 'Cliente';
    return fullName.split(' ')[0];
  };

  const contactSettings = customerService.settings;
  const supportPhone = formatPhoneDisplay(contactSettings?.phone_number || '990242448');
  const supportWhatsapp = formatPhoneDisplay(contactSettings?.whatsapp_number || '990242448');

  const goToScheduleOrder = () => {
    setScheduleSheetOpen(false);
    navigate('/portal/create-order', { state: { schedule: true } });
  };

  const goToOrderNow = () => {
    setScheduleSheetOpen(false);
    navigate('/portal/create-order');
  };

  if (loading) {
    return (
      <div className="portal-home">
        <div className="portal-home__loading">
          <div className="portal-home__loading-spinner" />
          <span>Cargando tu portal...</span>
        </div>
      </div>
    );
  }

  if (error === 'customer_not_found') {
    return (
      <div className="portal-home">
        <div className="portal-home__error">
          <div className="portal-home__error-icon">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h2 className="portal-home__error-title">Cuenta no configurada</h2>
          <p className="portal-home__error-text">
            Tu cuenta de usuario no está asociada a un perfil de cliente.
            Por favor, contacta a soporte para completar tu registro.
          </p>
          <div className="portal-home__error-contact">
            <p>Teléfono: <strong>{supportPhone}</strong></p>
            <p>WhatsApp: <strong>{supportWhatsapp}</strong></p>
          </div>
          <button className="portal-home__error-btn" onClick={logout}>
            Cerrar sesión
          </button>
        </div>
      </div>
    );
  }

  if (error === 'general') {
    return (
      <div className="portal-home">
        <div className="portal-home__error">
          <div className="portal-home__error-icon portal-home__error-icon--warning">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h2 className="portal-home__error-title">Error de conexión</h2>
          <p className="portal-home__error-text">
            No pudimos cargar tu información. Por favor, intenta nuevamente.
          </p>
          <button className="portal-home__error-btn portal-home__error-btn--retry" onClick={loadSummary}>
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  const lastOrder = summary?.last_order;
  const lastOrderScheduled = lastOrder?.scheduled_at && !['ENTREGADO', 'CANCELADO'].includes(lastOrder.status);

  return (
    <div className="portal-home">
      {/* === SALUDO === */}
      <section className="portal-home__welcome">
        {/* Desktop: saludo con hora del dia */}
        <h1 className="portal-home__greeting portal-home__desktop">
          {getGreeting()}, {user?.full_name}
        </h1>
        {/* Mobile: "Hola, Nombre" */}
        <h1 className="portal-home__greeting portal-home__mobile">
          Hola, {getFirstName()}
        </h1>
        <p className="portal-home__subtitle portal-home__desktop">
          Bienvenido a tu portal de cliente
        </p>
        <p className="portal-home__subtitle portal-home__mobile">
          Tu App de pedidos y beneficios de{' '}
          <span className="portal-home__brand">
            ALOGANAGAS
            <BrandSwoosh />
          </span>
        </p>
      </section>

      {/* === MI BILLETERA GANAGAS === */}
      <section className="portal-home__section portal-home__section--wallet">
        <BalanceCard balance={summary?.balance || 0} />
      </section>

      {/* === CONTACTO + PROGRAMAR PEDIDO === */}
      <section className="portal-home__quick" aria-label="Contacto y programación de pedidos">
        <ContactButtons
          phoneNumber={contactSettings?.phone_number}
          whatsappNumber={contactSettings?.whatsapp_number}
          whatsappMessage={contactSettings?.whatsapp_message}
        />
        <ScheduleBanner onClick={() => setScheduleSheetOpen(true)} />
      </section>

      {/* === ACCIONES MOBILE: Tarjetas en grid (diseño 1.png: van antes de los pendientes) === */}
      <section className="portal-home__actions-mobile portal-home__mobile">
        <button
          className="portal-home__action-card"
          onClick={() => navigate('/portal/create-order')}
        >
          <div className="portal-home__action-icon-wrapper portal-home__action-icon-wrapper--blue">
            <CartIcon />
          </div>
          <span className="portal-home__action-label">Hacer Pedido</span>
        </button>

        {/* Servicios a Domicilio (diseño 9.png): Mantenimiento de cocina (mismo flujo de siempre)
            y Lavado de cocina (nuevo) se eligen en la pantalla siguiente */}
        <button
          className="portal-home__action-card portal-home__action-card--services"
          onClick={() => navigate('/portal/services')}
        >
          <span className="portal-home__action-new" aria-hidden="true">NUEVO</span>
          <div className="portal-home__action-icon-wrapper portal-home__action-icon-wrapper--amber">
            <WrenchIcon />
          </div>
          <span className="portal-home__action-label portal-home__action-label--services">Servicios a Domicilio</span>
        </button>
      </section>

      {/* === VIDEOTUTORIALES Y BENEFICIOS: pantalla con los tutoriales que publica Gerencia (diseño 4.png) === */}
      <section className="portal-home__tutorials" aria-label="Videotutoriales y beneficios">
        <TutorialsStripe onClick={() => navigate('/portal/tutorials')} />
      </section>

      {/* === COMPARTIR APP: link de referido del cliente por WhatsApp (diseño 1.png) === */}
      <section className="portal-home__share" aria-label="Compartir la app">
        <ShareAppButton
          referralCode={summary?.referral_code}
          onMissingCode={() => navigate('/portal/referrals')}
        />
      </section>

      {/* === TIENES PENDIENTES === */}
      <section className="portal-home__section portal-home__section--debt">
        <DebtCard
          pendingDebt={summary?.pending_debt || 0}
          pendingGasBalloons={summary?.pending_gas_balloons || 0}
          pendingWaterContainers={summary?.pending_water_containers || 0}
          onItemClick={(type) => {
            if (type === 'money') navigate('/portal/orders');
            else navigate('/portal/loans');
          }}
        />
      </section>

      {/* === SUMMARY CARDS - Solo desktop === */}
      <div className="portal-home__stats portal-home__desktop">
        <SummaryCard title="Pedidos Totales" value={summary?.total_orders || 0} icon="📦" color="blue" />
        <SummaryCard title="Referidos" value={summary?.total_referrals || 0} icon="👥" color="green" />
        <SummaryCard title="Envases Pendientes" value={summary?.pending_loans || 0} icon="🧊" color="orange" />
        <SummaryCard title="Notificaciones" value={summary?.unread_notifications || 0} icon="🔔" color="purple" />
      </div>

      {/* === ÚLTIMO PEDIDO === */}
      {lastOrder && (
        <section className="portal-home__section portal-home__section--last-order">
          <div className="portal-home__section-header">
            <EnvelopeIcon />
            <h2 className="portal-home__section-title">Último Pedido</h2>
          </div>

          {/* Mobile: tarjeta compacta del diseño (toca para ver el detalle) */}
          <button
            type="button"
            className="portal-home__last-order portal-home__mobile"
            onClick={() => navigate(`/portal/orders/${lastOrder.id}`)}
            aria-label={`Ver detalle del pedido ${lastOrder.id}`}
          >
            <span className="portal-home__last-order-row">
              <span className="portal-home__last-order-number">Pedido #{lastOrder.id}</span>
              <span className="portal-home__last-order-date">
                {new Date(lastOrder.created_at).toLocaleDateString('es-PE')}
              </span>
            </span>
            {lastOrderScheduled && (
              <span className="portal-home__last-order-scheduled">
                📅 Programado: {formatScheduledAtShort(lastOrder.scheduled_at)}
              </span>
            )}
          </button>

          {/* Desktop: tarjeta con línea de tiempo */}
          <div className="portal-home__order-card portal-home__desktop">
            <div className="portal-home__order-header">
              <span className="portal-home__order-number">
                Pedido #{lastOrder.id}
              </span>
              <span className="portal-home__order-date">
                {new Date(lastOrder.created_at).toLocaleDateString('es-PE')}
              </span>
            </div>
            {lastOrderScheduled && (
              <p className="portal-home__order-scheduled">
                📅 Programado: {formatScheduledAtShort(lastOrder.scheduled_at)}
              </p>
            )}
            <OrderTimeline currentStatus={lastOrder.status} />
            <button
              className="portal-home__view-order"
              onClick={() => navigate(`/portal/orders/${lastOrder.id}`)}
            >
              Ver Detalle
            </button>
          </div>
        </section>
      )}

      {/* === ACCIONES DESKTOP: CTA + MaintenanceButton === */}
      <div className="portal-home__actions-desktop portal-home__desktop">
        <button
          className="portal-home__cta"
          onClick={() => navigate('/portal/create-order')}
        >
          <span className="portal-home__cta-icon">🛒</span>
          Hacer un Pedido
        </button>
        <MaintenanceButton
          onRequest={requestMaintenance}
          canRequest={summary?.can_request_maintenance || false}
          currentOrders={summary?.maintenance_purchase_count || 0}
          requiredOrders={summary?.orders_required_for_maintenance || 12}
          lastMaintenanceDate={summary?.last_maintenance_date}
        />
        <button
          className="portal-home__cta portal-home__cta--services"
          onClick={() => navigate('/portal/services/kitchen-cleaning')}
        >
          <span className="portal-home__cta-icon">🧽</span>
          Lavado de Cocina
        </button>
      </div>

      {/* === INVITAR Y GANAR - Solo mobile === */}
      <section className="portal-home__section portal-home__mobile">
        <button
          className="portal-home__invite-card"
          onClick={() => navigate('/portal/referrals')}
        >
          <div className="portal-home__invite-icon-wrapper">
            <UsersIcon />
          </div>
          <span className="portal-home__invite-label">Invitar y Ganar</span>
          <div className="portal-home__invite-arrow">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </div>
        </button>
      </section>

      {/* === PROGRAMA DE RECOMPENSAS === */}
      <WaysToEarnSection />

      {/* === FOOTER - Solo mobile === */}
      <footer className="portal-home__footer portal-home__mobile">
        <img src={logo} alt="Alo Ganagas" className="portal-home__footer-logo" />
        <span className="portal-home__footer-ruc">R.U.C. 20606723262</span>
      </footer>

      {/* === HOJA: HORARIO DE ATENCIÓN === */}
      <ScheduleInfoSheet
        open={scheduleSheetOpen}
        onClose={() => setScheduleSheetOpen(false)}
        settings={customerService.settings}
        status={customerService.status}
        nowMs={customerService.nowMs}
        loading={customerService.loading}
        onSchedule={goToScheduleOrder}
        onOrderNow={goToOrderNow}
      />
    </div>
  );
};
