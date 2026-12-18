import { useCallback, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { OrderTopBar } from '../../components/portal/order/OrderChrome';
import { MaintenanceButton } from '../../components/portal/MaintenanceButton';
import { StoveIcon, ToolsIcon } from '../../components/homeServices/HomeServiceIcons';
import { UiIcon } from '../../components/ui/UiIcon';
import { usePortalApi } from '../../hooks/useApi/usePortalApi';
import { homeServiceService } from '../../services/homeServiceService';
import { SocketContext } from '../../features/socket';
import {
  HOME_SERVICE_STATUS,
  formatSoles,
  kindLabel,
  serviceSummary,
  serviceWhen
} from '../../utils/homeServiceLabels';
import maintenancePhoto from '../../assets/services/mantenimiento-cocina.webp';
import cleaningPhoto from '../../assets/services/lavado-cocina.webp';
import './CreateOrderPage.css';
import './HomeServices.css';

/** Tarjeta de una solicitud del cliente (estado + fecha + precio) */
const RequestRow = ({ request, onOpen }) => {
  const status = HOME_SERVICE_STATUS[request.status] || {};
  const price = request.final_price;
  const Icon = request.service_kind === 'MANTENIMIENTO_REPARACION' ? ToolsIcon : StoveIcon;
  return (
    <button type="button" className="hsv-req" onClick={() => onOpen(request.id)}>
      <span className={`hsv-req__icon hsv-tone--${status.tone || 'gray'}`}>
        <Icon size={22} />
      </span>
      <span className="hsv-req__body">
        <span className="hsv-req__top">
          <strong>{kindLabel(request.service_kind)}</strong>
          <span className={`hsv-chip hsv-tone--${status.tone || 'gray'}`}>{status.label || request.status}</span>
        </span>
        <span className="hsv-req__line">{serviceSummary(request)}</span>
        <span className="hsv-req__meta">
          <span><UiIcon name="calendar" size={13} /> {serviceWhen(request)}</span>
          <span className="hsv-req__price">{price !== null && price !== undefined ? formatSoles(price) : 'Por cotizar'}</span>
        </span>
        <span className="hsv-req__code">{request.code}</span>
      </span>
      <UiIcon name="chevronRight" size={18} className="hsv-req__chevron" />
    </button>
  );
};

/**
 * Servicios a Domicilio (diseño 9.png): Mantenimiento de cocina (flujo existente, sin cambios)
 * y Lavado de cocina (nuevo). Debajo, las solicitudes de lavado del cliente con su estado.
 */
export const HomeServicesPage = () => {
  const navigate = useNavigate();
  const { getSummary, requestMaintenance } = usePortalApi();
  const socket = useContext(SocketContext)?.socket;
  const [summary, setSummary] = useState(null);
  const [requests, setRequests] = useState([]);
  const [loadingRequests, setLoadingRequests] = useState(true);

  const loadRequests = useCallback(async () => {
    try {
      const response = await homeServiceService.getMyRequests();
      setRequests(response.data || []);
    } catch {
      setRequests([]);
    } finally {
      setLoadingRequests(false);
    }
  }, []);

  useEffect(() => {
    getSummary().then(setSummary).catch(() => setSummary(null));
    loadRequests();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Estado en tiempo real: Base confirma, se asigna el trabajador, va en camino...
  useEffect(() => {
    if (!socket) return undefined;
    socket.on('home_service_changed', loadRequests);
    return () => socket.off('home_service_changed', loadRequests);
  }, [socket, loadRequests]);

  const openRequests = requests.filter((r) => !['FINALIZADO', 'CANCELADO'].includes(r.status));
  const pastRequests = requests.filter((r) => ['FINALIZADO', 'CANCELADO'].includes(r.status));

  return (
    <div className="of-page hsv-page">
      <OrderTopBar title="Servicios a Domicilio" onBack={() => navigate('/portal')} />
      <main className="of-main hsv-main">
        <p className="hsv-lead">Elige el servicio que necesitas en tu hogar:</p>

        <div className="hsv-cards">
          <MaintenanceButton
            onRequest={requestMaintenance}
            canRequest={summary?.can_request_maintenance || false}
            currentOrders={summary?.maintenance_purchase_count || 0}
            requiredOrders={summary?.orders_required_for_maintenance || 12}
            lastMaintenanceDate={summary?.last_maintenance_date}
            renderTrigger={({ onClick }) => (
              <button type="button" className="hsv-card" onClick={onClick}>
                <span className="hsv-card__photo">
                  <img src={maintenancePhoto} alt="" loading="lazy" />
                </span>
                <span className="hsv-card__body">
                  <span className="hsv-card__icon hsv-card__icon--blue"><ToolsIcon size={22} strokeWidth={2.2} /></span>
                  <span className="hsv-card__text">
                    <strong>Mantenimiento de Cocina</strong>
                    <span>Revisión, ajuste y seguridad de tu cocina.</span>
                  </span>
                </span>
              </button>
            )}
          />

          <button type="button" className="hsv-card hsv-card--new" onClick={() => navigate('/portal/services/kitchen-cleaning')}>
            <span className="hsv-card__badge">Nuevo</span>
            <span className="hsv-card__photo">
              <img src={cleaningPhoto} alt="" loading="lazy" />
            </span>
            <span className="hsv-card__body">
              <span className="hsv-card__icon hsv-card__icon--green"><StoveIcon size={22} strokeWidth={2.2} /></span>
              <span className="hsv-card__text">
                <strong>Lavado de Cocina</strong>
                <span>Limpieza profunda, elimina grasa y deja tu cocina como nueva.</span>
              </span>
            </span>
          </button>
        </div>

        {!loadingRequests && requests.length > 0 && (
          <section className="hsv-section" aria-label="Mis solicitudes de servicio">
            {openRequests.length > 0 && (
              <>
                <h2 className="hsv-section__title">Mis solicitudes en curso</h2>
                <div className="hsv-req-list">
                  {openRequests.map((r) => <RequestRow key={r.id} request={r} onOpen={(id) => navigate(`/portal/services/requests/${id}`)} />)}
                </div>
              </>
            )}
            {pastRequests.length > 0 && (
              <>
                <h2 className="hsv-section__title">Historial de servicios</h2>
                <div className="hsv-req-list">
                  {pastRequests.map((r) => <RequestRow key={r.id} request={r} onOpen={(id) => navigate(`/portal/services/requests/${id}`)} />)}
                </div>
              </>
            )}
          </section>
        )}
      </main>
    </div>
  );
};

export default HomeServicesPage;
