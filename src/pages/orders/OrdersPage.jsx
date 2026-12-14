import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useOrderApi } from '../../hooks/useApi/useOrderApi';
import { useSocket } from '../../features/socket/SocketContext';
import { useDebounce } from '../../hooks/useDebounce';
import { OrdersTable, isScheduledOrderLate } from '../../components/orders/OrdersTable';
import { OrdersCalendar } from '../../components/orders/OrdersCalendar';
import { useAuth } from '../../features/auth';
import orderService from '../../services/orderService';
import {
  addDays,
  describeScheduledAt,
  formatDateLong,
  formatScheduledAt,
  getLimaParts,
  relativeDayLabel
} from '../../utils/businessHours';
import { useCustomerService } from '../../hooks/useCustomerService';
import { OrderFormV2 } from '../../components/orders/OrderFormV2';
import { OrderModeCards, BusinessHoursBanner, ORDER_MODES, STAFF_MAX_DAYS_AHEAD } from '../../components/orders/OrderScheduling';
import { ScheduledOrdersPreview, summarizeItems } from '../../components/orders/ScheduledOrdersPreview';
import { OrderDetail } from '../../components/orders/OrderDetail';
import { AssignDelivererModal } from '../../components/orders/AssignDelivererModal';
import { AppPaymentReviewModal } from '../../components/paymentMethods/AppPaymentReviewModal';
import { WarehouseSelectionModal } from '../../components/orders/WarehouseSelectionModal';
import { DeliveryModal } from '../../components/repartidor/DeliveryModal';
import repartidorService from '../../services/repartidorService';
import { matchesCustomer } from '../../utils/textSearch';
import './OrdersPage.css';

const STATUS_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: 'CONFIRMADO', label: 'Confirmados' },
  { value: 'ASIGNADO', label: 'Asignados' },
  { value: 'EN_CAMINO', label: 'En Camino' },
  { value: 'ENTREGADO', label: 'Entregados' },
  { value: 'CANCELADO', label: 'Cancelados' }
];

const SCHEDULE_TYPE_OPTIONS = [
  { value: '', label: 'Inmediatos y programados' },
  { value: 'scheduled', label: 'Solo programados' },
  { value: 'immediate', label: 'Solo inmediatos' }
];

// Agenda de despacho: qué sale hoy vs. qué está programado para otra fecha.
// GERENTE/BASE ven el calendario; el repartidor, la lista de programados.
const TAB_TODAY = { key: 'today', icon: '🚚', label: 'Para despachar hoy', shortLabel: 'Hoy', countKey: 'today' };
const TAB_CALENDAR = { key: 'calendar', icon: '📅', label: 'Calendario', shortLabel: 'Calendario', countKey: 'upcoming' };
const TAB_SCHEDULED = { key: 'scheduled', icon: '📅', label: 'Programados', shortLabel: 'Programados', countKey: 'upcoming' };
const TAB_ALL = { key: 'all', icon: '📋', label: 'Todos los pedidos', shortLabel: 'Todos', countKey: null };
const CALENDAR_ROLES = ['GERENTE', 'BASE'];

// Límite alto en las pestañas de agenda: se muestran agrupadas, sin paginar
const DISPATCH_LIMIT = 200;

const capitalize = (text) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : text);

// Tarjetas visibles en la sección "Pedidos Programados" antes de "Ver todos"
const SCHEDULED_PREVIEW_LIMIT = 3;
const OPEN_STATUSES = ['PENDIENTE', 'CONFIRMADO', 'ASIGNADO', 'EN_CAMINO'];

/**
 * Pestaña "Para despachar hoy": atrasados, programados para hoy y lo antes posible.
 * Con la sección "Pedidos Programados" visible (GERENTE/BASE), los programados
 * a tiempo se muestran allí y no se repiten en la tabla.
 */
const groupTodayOrders = (orders, nowMs, { skipScheduledOnTime = false } = {}) => {
  const late = [];
  const scheduledToday = [];
  const asap = [];
  orders.forEach((order) => {
    if (!order.scheduled_at) asap.push(order);
    else if (isScheduledOrderLate(order, nowMs)) late.push(order);
    else if (!skipScheduledOnTime) scheduledToday.push(order);
  });
  return [
    {
      key: 'late',
      icon: '⏰',
      title: 'Atrasados',
      hint: 'Programados cuya hora ya pasó y todavía no salen a reparto.',
      orders: late
    },
    {
      key: 'scheduled-today',
      icon: '📅',
      title: 'Programados para hoy',
      hint: 'Entregar a la hora elegida por el cliente.',
      orders: scheduledToday
    },
    {
      key: 'asap',
      icon: '⚡',
      title: 'Lo antes posible',
      hint: 'Pedidos inmediatos, del que más espera al más reciente.',
      orders: asap
    }
  ].filter((group) => group.orders.length > 0);
};

/**
 * Pestaña "Programados": un grupo por fecha de entrega (hora de Lima).
 */
const groupScheduledByDate = (orders, nowMs) => {
  const groups = [];
  const byDate = new Map();
  orders.forEach((order) => {
    const scheduled = describeScheduledAt(order.scheduled_at, nowMs);
    if (!scheduled) return;
    if (!byDate.has(scheduled.dateStr)) {
      const relative = relativeDayLabel(scheduled.dateStr, nowMs);
      const group = {
        key: scheduled.dateStr,
        icon: '📅',
        title: relative
          ? `${relative} · ${capitalize(formatDateLong(scheduled.dateStr))}`
          : capitalize(formatDateLong(scheduled.dateStr)),
        orders: []
      };
      byDate.set(scheduled.dateStr, group);
      groups.push(group);
    }
    byDate.get(scheduled.dateStr).orders.push(order);
  });
  return groups;
};

/**
 * Búsqueda local de la sección "Pedidos Programados" (mismos campos que la tabla).
 * Búsqueda universal (sin tildes ni mayúsculas, palabras en cualquier orden), igual que Clientes.
 */
const matchesSearch = (order, search) => matchesCustomer(order, search, [
  order.order_number,
  order.delivery_address,
  order.deliverer_name,
  summarizeItems(order.items)
]);

export const OrdersPage = () => {
  const { id: orderId } = useParams();
  const navigate = useNavigate();
  const { socket } = useSocket();

  const {
    data: orders,
    order: selectedOrder,
    summary,
    deliverers,
    loading,
    pagination,
    fetchOrders,
    fetchOrderById,
    createOrder,
    confirmOrder,
    assignDeliverer,
    markInTransit,
    deliverOrder,
    cancelOrder,
    deleteOrder,
    fetchStatusCounts,
    fetchDeliverers
  } = useOrderApi();

  const [view, setView] = useState('list'); // list, create, detail
  const [filters, setFilters] = useState({
    tab: 'today', // today | scheduled | all
    order_status: '',
    schedule_type: '',
    search: '',
    page: 1
  });
  const [dispatchCounts, setDispatchCounts] = useState(null);
  // Re-render cada minuto para que "Atrasado" se actualice sin recargar
  const [, setClockTick] = useState(0);
  // Se incrementa tras cada cambio para que el calendario recargue
  const [calendarRefresh, setCalendarRefresh] = useState(0);

  const { getUserRole } = useAuth();
  const canUseCalendar = CALENDAR_ROLES.includes(getUserRole());
  const tabs = [TAB_TODAY, canUseCalendar ? TAB_CALENDAR : TAB_SCHEDULED, TAB_ALL];
  const upcomingTabKey = canUseCalendar ? 'calendar' : 'scheduled';

  // Horario de atención (banner) y tipo de pedido elegido al crear
  const { settings: serviceSettings, getNow } = useCustomerService();
  const [createMode, setCreateMode] = useState(ORDER_MODES.IMMEDIATE);

  // Sección "Pedidos Programados" (GERENTE/BASE): programados abiertos y a tiempo
  const [scheduledPreview, setScheduledPreview] = useState({ loading: false, orders: [] });
  const previewRequestRef = useRef(0);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [orderToAssign, setOrderToAssign] = useState(null);
  // Verificación del pago desde la App (solo Gerencia): { id, orderId }
  const [reviewPayment, setReviewPayment] = useState(null);
  const [showDeliveryModal, setShowDeliveryModal] = useState(false);
  const [orderToDeliver, setOrderToDeliver] = useState(null);
  const [deliveryLoading, setDeliveryLoading] = useState(false);
  const [showWarehouseModal, setShowWarehouseModal] = useState(false);
  const [orderForWarehouse, setOrderForWarehouse] = useState(null);
  const [warehouseLoading, setWarehouseLoading] = useState(false);

  // Cargar pedido especifico si viene en la URL
  useEffect(() => {
    if (orderId) {
      fetchOrderById(orderId).then(() => {
        setView('detail');
      });
    }
  }, [orderId]);

  // Funcion para volver a la lista y limpiar URL
  const handleBackToList = () => {
    setView('list');
    if (orderId) {
      navigate('/orders', { replace: true });
    }
  };

  const debouncedSearch = useDebounce(filters.search, 400);

  const loadDispatchCounts = async () => {
    try {
      const result = await orderService.getDispatchCounts();
      if (result?.success) setDispatchCounts(result.data);
    } catch (error) {
      console.error('Error cargando agenda de despacho:', error);
    }
  };

  // Programados desde hoy hasta el máximo que se puede programar (hora de Lima)
  const loadScheduledPreview = async () => {
    if (!canUseCalendar) return;
    const requestId = ++previewRequestRef.current;
    setScheduledPreview((prev) => ({ ...prev, loading: true }));
    try {
      const today = getLimaParts(getNow()).dateStr;
      const result = await orderService.getCalendar(today, addDays(today, STAFF_MAX_DAYS_AHEAD + 1));
      if (requestId !== previewRequestRef.current) return;
      setScheduledPreview({ loading: false, orders: result?.data || [] });
    } catch (error) {
      console.error('Error cargando pedidos programados:', error);
      if (requestId === previewRequestRef.current) {
        setScheduledPreview((prev) => ({ ...prev, loading: false }));
      }
    }
  };

  const refreshCounts = () => {
    fetchStatusCounts();
    loadDispatchCounts();
    loadScheduledPreview();
    setCalendarRefresh((n) => n + 1);
  };

  const handleStartCreate = (mode) => {
    setCreateMode(mode);
    setView('create');
  };

  useEffect(() => {
    refreshCounts();
    fetchDeliverers();
    const clock = setInterval(() => setClockTick((tick) => tick + 1), 60000);
    return () => clearInterval(clock);
  }, []);

  useEffect(() => {
    loadOrders();
  }, [filters.tab, filters.order_status, filters.schedule_type, filters.page, debouncedSearch]);

  const loadOrders = async () => {
    const { tab, order_status, schedule_type, page } = filters;
    if (tab === 'calendar') return; // el calendario carga sus propios datos
    const params = tab === 'all'
      ? { order_status, schedule_type, search: debouncedSearch, page, limit: 10 }
      : { dispatch: tab, search: debouncedSearch, page: 1, limit: DISPATCH_LIMIT };
    await fetchOrders(params);
  };

  // El listener del socket se registra una vez: usar siempre la versión más
  // reciente de loadOrders (con la pestaña y filtros actuales).
  const loadOrdersRef = useRef(loadOrders);
  loadOrdersRef.current = loadOrders;

  // Detalle abierto (para refrescarlo cuando cambia el pago desde la App)
  const openDetailRef = useRef(null);
  openDetailRef.current = view === 'detail' ? selectedOrder?.id : null;

  // Escuchar nuevos pedidos en tiempo real para auto-refrescar
  useEffect(() => {
    if (!socket) return;

    const handleNewOrder = () => {
      loadOrdersRef.current();
      refreshCounts();
    };
    // El cliente envió su pago o Gerencia lo verificó: cambia si se puede asignar repartidor
    const handleAppPayment = (payload) => {
      loadOrdersRef.current();
      setCalendarRefresh((n) => n + 1);
      if (openDetailRef.current && Number(payload?.order_id) === Number(openDetailRef.current)) {
        fetchOrderById(openDetailRef.current);
      }
    };

    socket.on('new_order_alert', handleNewOrder);
    socket.on('app_payment_update', handleAppPayment);

    return () => {
      socket.off('new_order_alert', handleNewOrder);
      socket.off('app_payment_update', handleAppPayment);
    };
  }, [socket]);

  const handleTabChange = (tab) => {
    setFilters((prev) => ({ ...prev, tab, page: 1 }));
  };

  const handleCreateOrder = async (orderData) => {
    try {
      const created = await createOrder(orderData);
      setView('list');
      loadOrders();
      refreshCounts();
      const scheduledAt = created?.data?.scheduled_at || created?.scheduled_at;
      alert(orderData.scheduled_at
        ? `Pedido programado para el ${scheduledAt ? formatScheduledAt(scheduledAt) : 'horario elegido'}`
        : 'Pedido creado exitosamente');
    } catch (error) {
      alert('Error al crear pedido: ' + error.message);
    }
  };

  const handleViewOrder = async (order) => {
    await fetchOrderById(order.id);
    setView('detail');
  };

  const handleConfirmOrder = async (order) => {
    if (!confirm('Confirmar este pedido?')) return;
    try {
      await confirmOrder(order.id);
      loadOrders();
      refreshCounts();
      if (view === 'detail') {
        await fetchOrderById(order.id);
      }
    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  const handleOpenAssignModal = (order) => {
    setOrderToAssign(order);
    setShowAssignModal(true);
  };

  // Gerencia verifica el pago desde la App (confirmar / observar / anular) antes de asignar
  const canVerifyAppPayments = getUserRole() === 'GERENTE';
  const handleVerifyPayment = (order) => {
    if (!order?.app_payment?.id) return;
    setShowAssignModal(false);
    setOrderToAssign(null);
    setReviewPayment({ id: order.app_payment.id, orderId: order.id });
  };

  const handleAppPaymentChanged = async () => {
    const orderIdChanged = reviewPayment?.orderId;
    loadOrders();
    refreshCounts();
    if (view === 'detail' && orderIdChanged) {
      await fetchOrderById(orderIdChanged);
    }
  };

  const handleAssignDeliverer = async (orderId, delivererId) => {
    try {
      await assignDeliverer(orderId, delivererId);
      setShowAssignModal(false);
      setOrderToAssign(null);
      loadOrders();
      refreshCounts();
      if (view === 'detail') {
        await fetchOrderById(orderId);
      }
    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  const handleMarkInTransit = async (order) => {
    // Cargar detalles del pedido para verificar si necesita asignación de almacén
    const orderDetails = await fetchOrderById(order.id);
    const orderData = orderDetails?.data || selectedOrder;

    // Verificar si hay productos sin almacén asignado
    const detailsWithoutWarehouse = (orderData?.details || []).filter(d => !d.warehouse_id);

    if (detailsWithoutWarehouse.length > 0) {
      // Mostrar modal para seleccionar almacén
      setOrderForWarehouse(orderData);
      setShowWarehouseModal(true);
    } else {
      // Proceder directamente
      if (!confirm('Marcar pedido en camino?')) return;
      try {
        await markInTransit(order.id);
        loadOrders();
        refreshCounts();
        if (view === 'detail') {
          await fetchOrderById(order.id);
        }
      } catch (error) {
        alert('Error: ' + error.message);
      }
    }
  };

  const handleWarehouseConfirm = async (orderId, warehouseAssignments) => {
    setWarehouseLoading(true);
    try {
      await markInTransit(orderId, warehouseAssignments);
      setShowWarehouseModal(false);
      setOrderForWarehouse(null);
      loadOrders();
      refreshCounts();
      if (view === 'detail') {
        await fetchOrderById(orderId);
      }
    } catch (error) {
      alert('Error: ' + error.message);
    } finally {
      setWarehouseLoading(false);
    }
  };

  const handleDeliverOrder = async (order) => {
    // Cargar los detalles completos del pedido para el modal
    await fetchOrderById(order.id);
    setOrderToDeliver(order);
    setShowDeliveryModal(true);
  };

  const handleConfirmDelivery = async (deliveryData) => {
    if (!orderToDeliver) return;

    setDeliveryLoading(true);
    try {
      // Usar repartidorService que soporta FormData con vouchers
      await repartidorService.completeDelivery(orderToDeliver.id, deliveryData);
      setShowDeliveryModal(false);
      setOrderToDeliver(null);
      loadOrders();
      refreshCounts();
      if (view === 'detail') {
        await fetchOrderById(orderToDeliver.id);
      }
      alert('Pedido entregado exitosamente');
    } catch (error) {
      alert('Error: ' + error.message);
    } finally {
      setDeliveryLoading(false);
    }
  };

  const handleCancelOrder = async (order) => {
    const reason = prompt('Motivo de cancelacion:');
    if (reason === null) return;

    try {
      await cancelOrder(order.id, reason);
      loadOrders();
      refreshCounts();
      if (view === 'detail') {
        await fetchOrderById(order.id);
      }
    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  const handleDeleteOrder = async (order) => {
    if (!confirm(`¿Estás seguro de eliminar el pedido ${order.order_number}? Esta acción no se puede deshacer.`)) return;

    try {
      const result = await deleteOrder(order.id);
      loadOrders();
      refreshCounts();
      if (view === 'detail') {
        setView('list');
      }
      alert(result.message || 'Pedido eliminado exitosamente');
    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  const handlePageChange = (newPage) => {
    setFilters(prev => ({ ...prev, page: newPage }));
  };

  const renderSummary = () => {
    if (!summary) return null;

    const summaryItems = [
      { key: 'CONFIRMADO', label: 'Confirmados', class: 'confirmed' },
      { key: 'ASIGNADO', label: 'Asignados', class: 'assigned' },
      { key: 'EN_CAMINO', label: 'En Camino', class: 'transit' },
      { key: 'ENTREGADO', label: 'Entregados', class: 'delivered' }
    ];

    return (
      <div className="orders-page__summary">
        {summaryItems.map(item => (
          <div key={item.key} className={`orders-page__summary-card orders-page__summary-card--${item.class}`}>
            <span className="orders-page__summary-count">{summary[item.key]?.count || 0}</span>
            <span className="orders-page__summary-label">{item.label}</span>
          </div>
        ))}
      </div>
    );
  };

  const tableActions = {
    onView: handleViewOrder,
    onConfirm: handleConfirmOrder,
    onAssign: handleOpenAssignModal,
    onVerifyPayment: canVerifyAppPayments ? handleVerifyPayment : undefined,
    onInTransit: handleMarkInTransit,
    onDeliver: handleDeliverOrder,
    onCancel: handleCancelOrder,
    onDelete: handleDeleteOrder
  };

  const renderTabs = () => (
    <div className="orders-page__tabs" role="tablist" aria-label="Agenda de pedidos">
      {tabs.map((tab) => {
        const active = filters.tab === tab.key;
        const count = tab.countKey && dispatchCounts ? dispatchCounts[tab.countKey] : null;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={active}
            aria-label={count !== null && count !== undefined ? `${tab.label} (${count})` : tab.label}
            className={`orders-page__tab${active ? ' orders-page__tab--active' : ''}`}
            onClick={() => handleTabChange(tab.key)}
          >
            <span className="orders-page__tab-icon" aria-hidden="true">{tab.icon}</span>
            <span className="orders-page__tab-label">{tab.label}</span>
            <span className="orders-page__tab-label orders-page__tab-label--short" aria-hidden="true">{tab.shortLabel}</span>
            {count !== null && count !== undefined && (
              <span className="orders-page__tab-count">{count}</span>
            )}
          </button>
        );
      })}
    </div>
  );

  // Resumen de la pestaña "Para despachar hoy" (pedidos abiertos)
  const renderTodayStats = () => {
    if (!dispatchCounts) return null;
    const stats = [
      { key: 'overdue', icon: '⏰', label: 'Atrasados', value: dispatchCounts.overdue, modifier: 'late' },
      { key: 'scheduled_today', icon: '📅', label: 'Programados para hoy', value: dispatchCounts.scheduled_today, modifier: 'scheduled' },
      { key: 'immediate', icon: '⚡', label: 'Lo antes posible', value: dispatchCounts.immediate, modifier: 'asap' },
      { key: 'upcoming', icon: '🗓️', label: 'Programados próximos días', value: dispatchCounts.upcoming, modifier: 'upcoming', tab: upcomingTabKey }
    ];
    return (
      <div className="orders-page__stats">
        {stats.map((stat) => {
          const content = (
            <>
              <span className="orders-page__stat-icon" aria-hidden="true">{stat.icon}</span>
              <span className="orders-page__stat-value">{stat.value || 0}</span>
              <span className="orders-page__stat-label">{stat.label}</span>
            </>
          );
          return stat.tab ? (
            <button
              key={stat.key}
              type="button"
              className={`orders-page__stat orders-page__stat--${stat.modifier} orders-page__stat--link`}
              onClick={() => handleTabChange(stat.tab)}
            >
              {content}
            </button>
          ) : (
            <div key={stat.key} className={`orders-page__stat orders-page__stat--${stat.modifier}`}>
              {content}
            </div>
          );
        })}
      </div>
    );
  };

  // Sección "Pedidos Programados": abiertos y a tiempo (los atrasados van en la tabla)
  const renderScheduledPreview = (nowMs) => {
    if (!canUseCalendar || filters.tab !== 'today') return null;
    const upcoming = scheduledPreview.orders.filter((order) =>
      OPEN_STATUSES.includes(order.order_status) &&
      !isScheduledOrderLate(order, nowMs) &&
      matchesSearch(order, debouncedSearch)
    );
    return (
      <ScheduledOrdersPreview
        orders={upcoming}
        loading={scheduledPreview.loading}
        nowMs={nowMs}
        limit={SCHEDULED_PREVIEW_LIMIT}
        onView={handleViewOrder}
        onSeeAll={() => handleTabChange(upcomingTabKey)}
      />
    );
  };

  const renderDispatchGroups = () => {
    if (loading) {
      return <div className="orders-page__groups-loading">Cargando pedidos...</div>;
    }

    const nowMs = Date.now();
    const groups = filters.tab === 'today'
      ? groupTodayOrders(orders, nowMs, { skipScheduledOnTime: canUseCalendar })
      : groupScheduledByDate(orders, nowMs);

    if (groups.length === 0) {
      return (
        <div className="orders-page__groups-empty">
          <span className="orders-page__groups-empty-icon" aria-hidden="true">
            {filters.tab === 'today' ? '✅' : '🗓️'}
          </span>
          <p>
            {debouncedSearch
              ? 'Ningún pedido coincide con la búsqueda.'
              : filters.tab === 'today'
                ? 'No hay pedidos pendientes de despacho para hoy.'
                : 'No hay pedidos programados para los próximos días.'}
          </p>
        </div>
      );
    }

    const hiddenCount = (pagination?.total || 0) - orders.length;

    return (
      <div className="orders-page__groups">
        {groups.map((group) => (
          <section key={group.key} className={`orders-page__group orders-page__group--${group.key}`}>
            <header className="orders-page__group-header">
              <h2 className="orders-page__group-title">
                <span aria-hidden="true">{group.icon}</span> {group.title}
                <span className="orders-page__group-count">
                  {group.orders.length} {group.orders.length === 1 ? 'pedido' : 'pedidos'}
                </span>
              </h2>
              {group.hint && <p className="orders-page__group-hint">{group.hint}</p>}
            </header>
            <OrdersTable
              orders={group.orders}
              dateMode="dispatch"
              {...tableActions}
            />
          </section>
        ))}
        {hiddenCount > 0 && (
          <p className="orders-page__groups-more">
            Se muestran los primeros {orders.length} de {pagination.total} pedidos. Usa la búsqueda o la pestaña “Todos los pedidos” para ver el resto.
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="orders-page">
      <div className="orders-page__header">
        <h1 className="orders-page__title">Pedidos</h1>
        {view !== 'list' && (
          <button
            className="orders-page__btn-back"
            onClick={handleBackToList}
          >
            Volver a Lista
          </button>
        )}
      </div>

      {view === 'list' && (
        <>
          {/* Nuevo pedido: inmediato (dentro del horario) o programado (fecha y hora) */}
          <div className="orders-page__create">
            <OrderModeCards
              selected={ORDER_MODES.IMMEDIATE}
              onSelect={handleStartCreate}
              ariaLabel="Registrar un nuevo pedido"
            />
            <BusinessHoursBanner settings={serviceSettings} />
          </div>

          {renderTabs()}

          {filters.tab === 'all' && renderSummary()}
          {filters.tab === 'today' && renderTodayStats()}

          {filters.tab === 'calendar' ? (
            <OrdersCalendar
              refreshKey={calendarRefresh}
              onView={handleViewOrder}
              onAssign={handleOpenAssignModal}
            />
          ) : (
            <>
            <div className="orders-page__filters">
              {filters.tab === 'all' && (
                <>
                  <select
                    value={filters.order_status}
                    onChange={(e) => setFilters(prev => ({ ...prev, order_status: e.target.value, page: 1 }))}
                    className="orders-page__filter-select"
                    aria-label="Estado del pedido"
                  >
                    {STATUS_OPTIONS.map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>

                  <select
                    value={filters.schedule_type}
                    onChange={(e) => setFilters(prev => ({ ...prev, schedule_type: e.target.value, page: 1 }))}
                    className="orders-page__filter-select"
                    aria-label="Tipo de pedido"
                  >
                    {SCHEDULE_TYPE_OPTIONS.map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </>
              )}

              <input
                type="text"
                placeholder="Buscar por numero o cliente..."
                value={filters.search}
                onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value, page: 1 }))}
                className="orders-page__filter-input"
              />
            </div>

            {filters.tab === 'all' ? (
              <OrdersTable
                orders={orders}
                loading={loading}
                pagination={pagination}
                {...tableActions}
                onPageChange={handlePageChange}
              />
            ) : (
              <div className="orders-page__dispatch">
                {renderScheduledPreview(Date.now())}
                {renderDispatchGroups()}
              </div>
            )}
            </>
          )}
        </>
      )}

      {view === 'create' && (
        <OrderFormV2
          initialMode={createMode}
          onSubmit={handleCreateOrder}
          onCancel={() => setView('list')}
          loading={loading}
        />
      )}

      {view === 'detail' && selectedOrder && (
        <OrderDetail
          order={selectedOrder}
          onClose={handleBackToList}
          onConfirm={handleConfirmOrder}
          onAssign={handleOpenAssignModal}
          onInTransit={handleMarkInTransit}
          onDeliver={handleDeliverOrder}
          onCancel={handleCancelOrder}
          onVerifyPayment={canVerifyAppPayments ? handleVerifyPayment : undefined}
        />
      )}

      {showAssignModal && orderToAssign && (
        <AssignDelivererModal
          order={orderToAssign}
          deliverers={deliverers}
          onAssign={handleAssignDeliverer}
          onClose={() => {
            setShowAssignModal(false);
            setOrderToAssign(null);
          }}
          loading={loading}
          onVerifyPayment={canVerifyAppPayments ? handleVerifyPayment : undefined}
        />
      )}

      <AppPaymentReviewModal
        paymentId={reviewPayment?.id}
        open={Boolean(reviewPayment)}
        onClose={() => setReviewPayment(null)}
        onChanged={handleAppPaymentChanged}
      />

      {/* Modal de entrega - usa el mismo modal que el repartidor */}
      {showDeliveryModal && (orderToDeliver || selectedOrder) && (
        <DeliveryModal
          delivery={selectedOrder || orderToDeliver}
          onConfirm={handleConfirmDelivery}
          onClose={() => {
            setShowDeliveryModal(false);
            setOrderToDeliver(null);
          }}
          loading={deliveryLoading}
          mode="delivery"
        />
      )}

      {/* Modal de selección de almacén */}
      {showWarehouseModal && orderForWarehouse && (
        <WarehouseSelectionModal
          order={orderForWarehouse}
          onConfirm={handleWarehouseConfirm}
          onClose={() => {
            setShowWarehouseModal(false);
            setOrderForWarehouse(null);
          }}
          loading={warehouseLoading}
        />
      )}
    </div>
  );
};

export default OrdersPage;
