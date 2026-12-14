import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePortalApi } from '../../hooks/useApi/usePortalApi';
import { describeScheduledAt } from '../../utils/businessHours';

// Estado del pago hecho desde la App (Yape / Plin / transferencia)
const APP_PAYMENT_BADGES = {
  PENDIENTE: { text: 'Falta enviar tu pago', tone: 'blue' },
  EN_VERIFICACION: { text: 'Pago en verificación', tone: 'amber' },
  OBSERVADO: { text: 'Pago observado: corrígelo', tone: 'red' },
  PAGADO: { text: 'Pagado desde la App', tone: 'green' }
};
import './MyOrdersPage.css';

const statusColors = {
  PENDIENTE: 'yellow',
  CONFIRMADO: 'blue',
  ASIGNADO: 'purple',
  EN_CAMINO: 'orange',
  ENTREGADO: 'green',
  CANCELADO: 'red'
};

const statusLabels = {
  PENDIENTE: 'Pendiente',
  CONFIRMADO: 'Confirmado',
  ASIGNADO: 'Asignado',
  EN_CAMINO: 'En Camino',
  ENTREGADO: 'Entregado',
  CANCELADO: 'Cancelado'
};

// "Pendientes" agrupa en el backend PENDIENTE + CONFIRMADO + ASIGNADO
const FILTERS = [
  { key: 'ALL', label: 'Todos', emptyText: 'No tienes pedidos' },
  { key: 'SCHEDULED', label: '📅 Programados', emptyText: 'No tienes pedidos programados' },
  { key: 'PENDIENTE', label: 'Pendientes', emptyText: 'No tienes pedidos pendientes' },
  { key: 'EN_CAMINO', label: 'En Camino', emptyText: 'No tienes pedidos en camino' },
  { key: 'ENTREGADO', label: 'Entregados', emptyText: 'No tienes pedidos entregados' }
];

const buildParams = (filter) => {
  if (filter === 'SCHEDULED') return { scheduled: 'all', limit: 50 };
  if (filter !== 'ALL') return { status: filter };
  return {};
};

/** "Hoy · 8:30 a. m." / "sáb 28/11 · 8:30 a. m." */
const formatDelivery = (scheduled) => `${scheduled.relative || scheduled.dayShort} · ${scheduled.timeLabel}`;

export const MyOrdersPage = () => {
  const navigate = useNavigate();
  const { getMyOrders } = usePortalApi();
  const [orders, setOrders] = useState([]);
  const [upcoming, setUpcoming] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('ALL');

  useEffect(() => {
    loadOrders();
  }, [filter]);

  // Próximas entregas programadas (siempre visibles arriba de "Todos")
  useEffect(() => {
    getMyOrders({ scheduled: 'upcoming', limit: 10 })
      .then((response) => setUpcoming(response?.data || []))
      .catch((error) => console.error('Error loading scheduled orders:', error));
  }, []);

  const loadOrders = async () => {
    try {
      const response = await getMyOrders(buildParams(filter));
      setOrders(response.data || []);
    } catch (error) {
      console.error('Error loading orders:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="my-orders-page">
        <div className="my-orders-page__loading">Cargando...</div>
      </div>
    );
  }

  const nowMs = Date.now();
  const activeFilter = FILTERS.find((f) => f.key === filter) || FILTERS[0];

  return (
    <div className="my-orders-page">
      <div className="my-orders-page__header">
        <h1 className="my-orders-page__title">Mis Pedidos</h1>
        <button
          className="my-orders-page__new"
          onClick={() => navigate('/portal/create-order')}
        >
          Nuevo Pedido
        </button>
      </div>

      {/* ===== Próximas entregas programadas ===== */}
      {filter === 'ALL' && upcoming.length > 0 && (
        <section className="my-orders-page__upcoming" aria-label="Próximas entregas programadas">
          <h2 className="my-orders-page__upcoming-title">📅 Próximas entregas programadas</h2>
          <div className="my-orders-page__upcoming-list">
            {upcoming.map((order) => {
              const scheduled = describeScheduledAt(order.scheduled_at, nowMs);
              if (!scheduled) return null;
              return (
                <button
                  key={order.id}
                  type="button"
                  className="my-orders-page__upcoming-card"
                  onClick={() => navigate(`/portal/orders/${order.id}`)}
                >
                  <span className="my-orders-page__upcoming-day">{scheduled.relative || scheduled.dayShort}</span>
                  <span className="my-orders-page__upcoming-time">{scheduled.timeLabel}</span>
                  <span className="my-orders-page__upcoming-meta">
                    Pedido #{order.id} · {statusLabels[order.status] || order.status}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <div className="my-orders-page__filters">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            className={'my-orders-page__filter' + (filter === f.key ? ' my-orders-page__filter--active' : '')}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {orders.length === 0 ? (
        <div className="my-orders-page__empty">
          <div className="my-orders-page__empty-icon">{filter === 'SCHEDULED' ? '📅' : '📦'}</div>
          <div className="my-orders-page__empty-text">{activeFilter.emptyText}</div>
          <button
            className="my-orders-page__empty-button"
            onClick={() => navigate('/portal/create-order', filter === 'SCHEDULED' ? { state: { schedule: true } } : undefined)}
          >
            {filter === 'SCHEDULED' ? 'Programar un pedido' : 'Hacer un Pedido'}
          </button>
        </div>
      ) : (
        <div className="my-orders-page__list">
          {orders.map((order) => {
            const scheduled = describeScheduledAt(order.scheduled_at, nowMs);
            return (
              <div
                key={order.id}
                className={'my-orders-page__item' + (scheduled ? ' my-orders-page__item--scheduled' : '')}
              >
                {scheduled && (
                  <div className="my-orders-page__item-ribbon">
                    <span aria-hidden="true">📅</span>
                    <span>
                      {order.status === 'ENTREGADO' || order.status === 'CANCELADO'
                        ? 'Programado para: '
                        : 'Entrega programada: '}
                      <strong>{formatDelivery(scheduled)}</strong>
                    </span>
                  </div>
                )}

                <div className="my-orders-page__item-header">
                  <div className="my-orders-page__item-number">
                    Pedido #{order.id}
                  </div>
                  <div
                    className={
                      'my-orders-page__item-status' +
                      ' my-orders-page__item-status--' + statusColors[order.status]
                    }
                  >
                    {statusLabels[order.status]}
                  </div>
                </div>

                <div className="my-orders-page__item-info">
                  <div className="my-orders-page__item-detail">
                    <span className="my-orders-page__item-label">Fecha del pedido:</span>
                    <span className="my-orders-page__item-value">
                      {new Date(order.created_at).toLocaleDateString('es-PE')}
                    </span>
                  </div>
                  <div className="my-orders-page__item-detail">
                    <span className="my-orders-page__item-label">Total:</span>
                    <span className="my-orders-page__item-value my-orders-page__item-value--price">
                      S/. {Number(order.total).toFixed(2)}
                    </span>
                  </div>
                  <div className="my-orders-page__item-detail">
                    <span className="my-orders-page__item-label">Productos:</span>
                    <span className="my-orders-page__item-value">
                      {order.items_count} items
                    </span>
                  </div>
                  {APP_PAYMENT_BADGES[order.app_payment?.status] && (
                    <div className="my-orders-page__item-detail">
                      <span className="my-orders-page__item-label">Pago:</span>
                      <span className={`my-orders-page__pay-badge my-orders-page__pay-badge--${APP_PAYMENT_BADGES[order.app_payment.status].tone}`}>
                        {APP_PAYMENT_BADGES[order.app_payment.status].text}
                      </span>
                    </div>
                  )}
                </div>

                <button
                  className="my-orders-page__item-button"
                  onClick={() => navigate(`/portal/orders/${order.id}`)}
                >
                  Ver Detalle
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
