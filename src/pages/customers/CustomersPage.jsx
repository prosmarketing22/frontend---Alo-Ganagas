import { useState, useEffect, useMemo, useCallback, useContext } from 'react';
import * as XLSX from 'xlsx';
import { useDebounce } from '../../hooks/useDebounce';
import { useCustomerApi } from '../../hooks/useApi/useCustomerApi';
import { useAuth } from '../../features/auth/useAuth';
import { customerService } from '../../services/customerService';
import { Tabs } from '../../components/common/Tabs';
import { DateRangePicker } from '../../components/common/DateRangePicker';
import { CustomerTable, CUSTOMER_TABLE_COLUMNS } from '../../components/customers/CustomerTable';
import { ColumnToggle } from '../../components/ui/ColumnToggle';
import { UiIcon } from '../../components/ui/UiIcon';
import { useColumnVisibility } from '../../hooks/useColumnVisibility';
import { CustomerForm } from '../../components/customers/CustomerForm';
import { CustomerBirthdaysTab } from '../../components/customers/CustomerBirthdaysTab';
import { CustomerHistoryModal } from '../../components/customers/CustomerHistoryModal';
import { BehaviorIcon } from '../../components/customers/PaymentBehaviorBadge';
import { ModalReferidos } from '../../components/customers/ModalReferidos';
import { ModalPreciosEspeciales } from '../../components/customers/ModalPreciosEspeciales';
import { SpecialPriceAdjustModule } from '../../components/customers/SpecialPriceAdjustModule';
import { ModalConfirmarEliminacion } from '../../components/customers/ModalConfirmarEliminacion';
import { SendAppAccessModal } from '../../components/customers/app-access/SendAppAccessModal';
import { AppAccessPickerModal } from '../../components/customers/app-access/AppAccessPickerModal';
import { AppAccessHistory, APP_ACCESS_CHANGED_EVENT } from '../../components/customers/app-access/AppAccessHistory';
import { AppAccessLegend } from '../../components/customers/app-access/AppAccessStatus';
import { WhatsAppLogo } from '../../components/portal/WhatsAppLogo';
import { SocketContext } from '../../features/socket';
import { APP_STATUS, APP_STATUS_OPTIONS, pickAppAccess, formatDateTime as formatAccessDateTime } from '../../utils/appAccess';
import {
  PAYMENT_BEHAVIORS,
  PAYMENT_BEHAVIOR_OPTIONS,
  ROLE_LABELS,
  CUSTOMER_TYPE_LABELS,
  LOYALTY_LABELS,
  SELF_REGISTRATION_LABEL,
  formatDate,
  formatDay,
  formatTime,
  todayLima
} from '../../utils/customerProfile';
import '../../styles/components/customers.css';
import '../../styles/components/customerProfile.css';

const EMPTY_FILTERS = {
  search: '',
  customer_type: '',
  loyalty_level: '',
  status: '',
  follow_up: '',
  payment_behavior: '',
  payment_condition: '',
  registered_by: '',
  date_from: '',
  date_to: '',
  app_status: ''
};

// Insignia "Nuevo" del botón "Enviar Acceso a la App": se oculta al usarlo por primera vez
const ACCESS_BADGE_KEY = 'alo.customers.appAccessBadgeSeen';
const readAccessBadgeSeen = () => {
  try { return localStorage.getItem(ACCESS_BADGE_KEY) === '1'; } catch { return false; }
};

const CUSTOMER_TYPES = [
  { value: '', label: 'Todos', icon: '👥' },
  { value: 'PERSONA_NATURAL', label: 'Personas', icon: '🧑' },
  { value: 'NEGOCIO', label: 'Negocios', icon: '🏪' }
];

const PAGE_SIZES = [10, 25, 50, 100];

const percent = (part, total) => (total > 0 ? `${Math.round((part / total) * 100)}%` : '0%');

const StatCard = ({ icon, value, label, tone, share, active, onClick }) => (
  <button
    type="button"
    className={`cp-stat cp-stat--${tone} ${active ? 'cp-stat--active' : ''} ${onClick ? '' : 'cp-stat--static'}`}
    onClick={onClick}
    disabled={!onClick}
  >
    <span className="cp-stat-icon">{icon}</span>
    <span className="cp-stat-body">
      <span className="cp-stat-value">{value}</span>
      <span className="cp-stat-label">{label}</span>
    </span>
    {share && <span className="cp-stat-share">{share}</span>}
  </button>
);

export const CustomersPage = () => {
  const {
    data,
    loading,
    error,
    pagination,
    fetchCustomers,
    createCustomer,
    updateCustomer,
    deleteCustomer,
    deactivateCustomer,
    activateCustomer,
    getBirthdays
  } = useCustomerApi();
  const { getUserRole } = useAuth();
  const isManager = getUserRole() === 'GERENTE';

  const [activeTab, setActiveTab] = useState('customers');
  // Ajuste masivo de precios especiales (solo Gerencia): cliente preseleccionado
  const [bulkCustomerId, setBulkCustomerId] = useState(null);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [sort, setSort] = useState('registered_desc');
  const [pageSize, setPageSize] = useState(10);
  const [stats, setStats] = useState(null);
  const [registrars, setRegistrars] = useState([]);
  const [exporting, setExporting] = useState(false);
  // Columnas visibles de la tabla (se recuerdan en este navegador)
  const columns = useColumnVisibility('alo.customers.hiddenColumns', CUSTOMER_TABLE_COLUMNS);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [saving, setSaving] = useState(false);
  const [historyCustomer, setHistoryCustomer] = useState(null);
  const [isReferralsModalOpen, setIsReferralsModalOpen] = useState(false);
  const [isPricesModalOpen, setIsPricesModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [customerForModal, setCustomerForModal] = useState(null);
  const [customerToDelete, setCustomerToDelete] = useState(null);

  // Acceso a la App por WhatsApp
  const socket = useContext(SocketContext)?.socket || null;
  const [sendAccessCustomer, setSendAccessCustomer] = useState(null);
  const [accessPickerOpen, setAccessPickerOpen] = useState(false);
  const [accessOverrides, setAccessOverrides] = useState({});
  const [accessRefreshKey, setAccessRefreshKey] = useState(0);
  const [accessBadgeSeen, setAccessBadgeSeen] = useState(readAccessBadgeSeen);

  // La búsqueda se aplica con debounce; el resto de filtros al instante
  const debouncedSearch = useDebounce(filters.search, 300);
  const filtersKey = JSON.stringify({ ...filters, search: debouncedSearch });
  const queryFilters = useMemo(() => JSON.parse(filtersKey), [filtersKey]);

  const loadCustomers = useCallback(async (params = {}) => {
    try {
      await fetchCustomers({ page: 1, limit: pageSize, sort, ...queryFilters, ...params });
    } catch (err) {
      console.error('Error al cargar clientes:', err);
    }
  }, [fetchCustomers, pageSize, sort, queryFilters]);

  const loadStats = useCallback(async () => {
    try {
      const response = await customerService.getStats();
      setStats(response.data);
    } catch (err) {
      console.error('Error al cargar indicadores:', err);
    }
  }, []);

  // Usuarios que registraron clientes (con su cantidad en el rango de fechas elegido)
  useEffect(() => {
    customerService.getRegistrars({ date_from: filters.date_from, date_to: filters.date_to })
      .then((response) => setRegistrars(response.data || []))
      .catch((err) => console.error('Error al cargar usuarios registradores:', err));
  }, [filters.date_from, filters.date_to]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  // Estado de App actualizado de un cliente (envío propio o aviso en vivo): se aplica a su
  // fila sin recargar la tabla
  const applyAccessChange = useCallback((customerId, access) => {
    if (!customerId || !access) return;
    setAccessOverrides((prev) => ({ ...prev, [customerId]: pickAppAccess(access) }));
    setAccessRefreshKey((n) => n + 1);
  }, []);

  // Al recargar la tabla los datos ya vienen al día
  useEffect(() => { setAccessOverrides({}); }, [data]);

  useEffect(() => {
    if (!socket) return undefined;
    const onChange = (payload) => applyAccessChange(payload?.customer_id, payload?.access);
    socket.on(APP_ACCESS_CHANGED_EVENT, onChange);
    return () => socket.off(APP_ACCESS_CHANGED_EVENT, onChange);
  }, [socket, applyAccessChange]);

  const tableData = useMemo(
    () => data.map((c) => (accessOverrides[c.id] ? { ...c, ...accessOverrides[c.id] } : c)),
    [data, accessOverrides]
  );

  const openAccessPicker = () => {
    setAccessPickerOpen(true);
    if (!accessBadgeSeen) {
      setAccessBadgeSeen(true);
      try { localStorage.setItem(ACCESS_BADGE_KEY, '1'); } catch { /* sin almacenamiento */ }
    }
  };

  const refreshAll = () => {
    loadCustomers({ page: pagination.page });
    loadStats();
  };

  const setFilter = (name, value) => setFilters((prev) => ({ ...prev, [name]: value }));
  const handleFilterChange = (e) => setFilter(e.target.name, e.target.value);
  const handleClearFilters = () => setFilters(EMPTY_FILTERS);
  const hasActiveFilters = Object.entries(filters).some(([, value]) => value !== '');

  const toggleBehaviorFilter = (behavior) =>
    setFilter('payment_behavior', filters.payment_behavior === behavior ? '' : behavior);

  // ---------- Alta / edición ----------
  const handleOpenModal = (customer = null) => {
    setSelectedCustomer(customer);
    setIsModalOpen(true);
  };

  const handleCloseModal = useCallback(() => {
    setIsModalOpen(false);
    setSelectedCustomer(null);
  }, []);

  useEffect(() => {
    if (!isModalOpen) return undefined;
    const handleEscape = (e) => { if (e.key === 'Escape') handleCloseModal(); };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isModalOpen, handleCloseModal]);

  const handleSubmit = async (formData) => {
    setSaving(true);
    try {
      if (selectedCustomer) {
        await updateCustomer(selectedCustomer.id, formData);
      } else {
        await createCustomer(formData);
      }
      handleCloseModal();
      refreshAll();
    } catch (err) {
      console.error('Error al guardar cliente:', err);
      alert('Error al guardar el cliente: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  // ---------- Acciones de fila ----------
  const handleDelete = (customer) => {
    setCustomerToDelete(customer);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async (id) => {
    try {
      await deleteCustomer(id);
      setIsDeleteModalOpen(false);
      setCustomerToDelete(null);
      refreshAll();
    } catch (err) {
      console.error('Error al eliminar cliente:', err);
      alert('Error al eliminar el cliente: ' + err.message);
    }
  };

  const handleToggleStatus = async (customer) => {
    const action = customer.status === 'active' ? 'inactivar' : 'activar';
    if (!window.confirm(`¿Estás seguro de ${action} al cliente "${customer.full_name}"?`)) return;
    try {
      if (customer.status === 'active') await deactivateCustomer(customer.id);
      else await activateCustomer(customer.id);
      refreshAll();
    } catch (err) {
      console.error(`Error al ${action} cliente:`, err);
      alert(`Error al ${action} el cliente: ` + err.message);
    }
  };

  // ---------- Exportar a Excel (con los filtros aplicados) · solo Gerencia ----------
  const handleExport = async () => {
    if (!isManager) return;
    setExporting(true);
    try {
      const rows = [];
      let page = 1;
      let totalPages = 1;
      do {
        const response = await customerService.getAll({ ...queryFilters, sort, page, limit: 200 });
        rows.push(...(response.data || []));
        totalPages = response.pagination?.totalPages || 1;
        page += 1;
      } while (page <= totalPages);

      const sheet = XLSX.utils.json_to_sheet(rows.map((c) => ({
        Cliente: c.full_name,
        Código: c.referral_code,
        'DNI / RUC': c.dni || '',
        Tipo: CUSTOMER_TYPE_LABELS[c.customer_type] || c.customer_type,
        Teléfono: c.phone || '',
        Email: c.email,
        Dirección: [c.address, c.district].filter(Boolean).join(' - '),
        Nivel: LOYALTY_LABELS[c.loyalty_level] || c.loyalty_level,
        'Comportamiento de pago': PAYMENT_BEHAVIORS[c.payment_behavior]?.label || '',
        Condición: c.payment_condition === 'CREDITO' ? 'Crédito' : 'Contado',
        'Límite de crédito (S/)': parseFloat(c.credit_limit) || 0,
        'Días de crédito': c.payment_condition === 'CREDITO' ? c.credit_days : '',
        'Deuda actual (S/)': parseFloat(c.pending_debt) || 0,
        'Deuda vencida (S/)': parseFloat(c.overdue_debt) || 0,
        'Saldo Ganagas (S/)': parseFloat(c.ganagas_balance) || 0,
        Estado: c.status === 'active' ? 'Activo' : 'Inactivo',
        'Fecha de registro': formatDate(c.date_time_registration),
        'Hora de registro': formatTime(c.date_time_registration),
        'Registrado por': c.registered_by_name || SELF_REGISTRATION_LABEL,
        'Rol del registrador': ROLE_LABELS[c.registration_role] || c.registration_role || '',
        'Estado de App': APP_STATUS[c.app_status]?.label || '',
        'Acceso enviado': c.app_sent_at ? formatAccessDateTime(c.app_sent_at) : '',
        'Acceso entregado': c.app_delivered_at ? formatAccessDateTime(c.app_delivered_at) : '',
        'Cuenta activada': c.app_activated_at ? formatDate(c.app_activated_at) : '',
        'Intentos de envío': Number(c.app_attempts) || 0
      })));
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, sheet, 'Clientes');
      XLSX.writeFile(workbook, `clientes_${todayLima()}.xlsx`);
    } catch (err) {
      console.error('Error al exportar clientes:', err);
      alert('No se pudo exportar: ' + err.message);
    } finally {
      setExporting(false);
    }
  };

  // ---------- Resumen del filtro "registrado por" + rango ----------
  const selectedRegistrar = registrars.find((r) =>
    filters.registered_by === 'self' ? r.user_id === null : String(r.user_id) === filters.registered_by
  );
  const rangeLabel = filters.date_from && filters.date_to
    ? (filters.date_from === filters.date_to
      ? `el ${formatDay(filters.date_from)}`
      : `del ${formatDay(filters.date_from)} al ${formatDay(filters.date_to)}`)
    : '';

  const total = stats?.total || 0;

  const customersTab = (
    <div className="tab-content">
      {/* Indicadores */}
      <div className="cp-stats">
        <StatCard icon="👥" value={total} label="Total clientes" tone="primary" />
        <StatCard icon="✅" value={stats?.active ?? 0} label="Clientes activos" tone="success"
          share={percent(stats?.active || 0, total)} active={filters.status === 'active'}
          onClick={() => setFilter('status', filters.status === 'active' ? '' : 'active')} />
        <StatCard icon="⏸️" value={stats?.inactive ?? 0} label="Clientes inactivos" tone="danger"
          share={percent(stats?.inactive || 0, total)} active={filters.status === 'inactive'}
          onClick={() => setFilter('status', filters.status === 'inactive' ? '' : 'inactive')} />
        {PAYMENT_BEHAVIOR_OPTIONS.map((option) => {
          const count = stats?.[option.value.toLowerCase()] ?? 0;
          return (
            <StatCard key={option.value} icon={<BehaviorIcon behavior={option.value} size={22} />}
              value={count} label={option.label} tone={option.tone} share={percent(count, total)}
              active={filters.payment_behavior === option.value}
              onClick={() => toggleBehaviorFilter(option.value)} />
          );
        })}
      </div>

      {/* Filtros */}
      <div className="customers-filters cp-filters">
        <div className="cp-filters-top">
          <div className="customers-type-tabs cp-type-tabs">
            {CUSTOMER_TYPES.map((type) => (
              <button
                key={type.value}
                onClick={() => setFilter('customer_type', type.value)}
                className={`customers-type-tab ${filters.customer_type === type.value ? 'customers-type-tab--active' : ''}`}
              >
                <span className="customers-type-tab-icon">{type.icon}</span>
                {type.label}
              </button>
            ))}
          </div>
          <div className="cp-filters-actions">
            <button type="button" className="cp-btn cp-btn--whatsapp" onClick={openAccessPicker}>
              <WhatsAppLogo className="cp-btn--whatsapp__logo" />
              Enviar Acceso a la App
              {!accessBadgeSeen && <span className="cp-new-badge">Nuevo</span>}
            </button>
            <ColumnToggle
              columns={CUSTOMER_TABLE_COLUMNS}
              isVisible={columns.isVisible}
              onToggle={columns.toggle}
              onShowAll={columns.showAll}
            />
            <button type="button" className="cp-btn cp-btn--ghost" onClick={handleClearFilters} disabled={!hasActiveFilters}>
              ↺ Limpiar filtros
            </button>
          </div>
        </div>

        <div className="cp-filter-grid">
          <div className="customers-filter-group cp-filter-group--wide">
            <label className="customers-filter-label cp-search-label" htmlFor="customers-search">
              Búsqueda universal
              <span className="cp-search-hint" title="Escribe con o sin tildes: «Maria» también encuentra «María». Busca por nombre, email, DNI / RUC, teléfono, dirección, distrito o código.">
                Con o sin tildes (á, é, í, ó, ú, ñ)
              </span>
            </label>
            <div className="ui-search-field">
              <UiIcon name="search" size={16} className="ui-search-field__icon" />
              <input id="customers-search" type="text" name="search" value={filters.search} onChange={handleFilterChange}
                className="customers-filter-input ui-search-field__input" autoComplete="off"
                placeholder="Nombre, email, DNI, teléfono, dirección, código..." />
              {filters.search && (
                <button type="button" className="ui-search-field__clear" onClick={() => setFilter('search', '')}
                  aria-label="Limpiar búsqueda" title="Limpiar búsqueda">
                  <UiIcon name="close" size={14} />
                </button>
              )}
            </div>
          </div>
          <div className="customers-filter-group">
            <label className="customers-filter-label">Nivel</label>
            <select name="loyalty_level" value={filters.loyalty_level} onChange={handleFilterChange} className="customers-filter-select">
              <option value="">Todos los niveles</option>
              <option value="BRONCE">🥉 Bronce</option>
              <option value="PLATA">🥈 Plata</option>
              <option value="ORO">🥇 Oro</option>
            </select>
          </div>
          <div className="customers-filter-group">
            <label className="customers-filter-label">Estado</label>
            <select name="status" value={filters.status} onChange={handleFilterChange} className="customers-filter-select">
              <option value="">Todos los estados</option>
              <option value="active">Activo</option>
              <option value="inactive">Inactivo</option>
            </select>
          </div>
          <div className="customers-filter-group">
            <label className="customers-filter-label">Comportamiento de pago</label>
            <select name="payment_behavior" value={filters.payment_behavior} onChange={handleFilterChange} className="customers-filter-select">
              <option value="">Todos</option>
              {PAYMENT_BEHAVIOR_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>
          <div className="customers-filter-group">
            <label className="customers-filter-label">Condición</label>
            <select name="payment_condition" value={filters.payment_condition} onChange={handleFilterChange} className="customers-filter-select">
              <option value="">Todas</option>
              <option value="CREDITO">Crédito</option>
              <option value="CONTADO">Contado</option>
            </select>
          </div>
          <div className="customers-filter-group cp-filter-group--range">
            <label className="customers-filter-label">Fecha de registro</label>
            <DateRangePicker
              startDate={filters.date_from}
              endDate={filters.date_to}
              onChange={({ startDate, endDate }) => setFilters((prev) => ({ ...prev, date_from: startDate, date_to: endDate }))}
              placeholder="Desde – Hasta"
            />
          </div>
          <div className="customers-filter-group">
            <label className="customers-filter-label">Registrado por</label>
            <select name="registered_by" value={filters.registered_by} onChange={handleFilterChange} className="customers-filter-select">
              <option value="">Todos los usuarios</option>
              {registrars.map((registrar) => (
                <option key={registrar.user_id ?? 'self'} value={registrar.user_id ?? 'self'}>
                  {registrar.user_id
                    ? `${registrar.full_name} – ${ROLE_LABELS[registrar.role_code] || registrar.role_code}`
                    : SELF_REGISTRATION_LABEL} ({registrar.customers_count})
                </option>
              ))}
            </select>
          </div>
          <div className="customers-filter-group">
            <label className="customers-filter-label">Seguimiento</label>
            <select name="follow_up" value={filters.follow_up} onChange={handleFilterChange} className="customers-filter-select">
              <option value="">Todos</option>
              <option value="stale">Sin compras recientes</option>
              <option value="ok">Al día</option>
            </select>
          </div>
          <div className="customers-filter-group">
            <label className="customers-filter-label">Estado de App</label>
            <select name="app_status" value={filters.app_status} onChange={handleFilterChange} className="customers-filter-select">
              <option value="">Todos</option>
              {APP_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>
        </div>

        {(filters.registered_by || rangeLabel) && !loading && (
          <div className="cp-filter-summary">
            📊 <strong>{pagination.total}</strong> {pagination.total === 1 ? 'cliente registrado' : 'clientes registrados'}
            {filters.registered_by && (
              <> por <strong>{selectedRegistrar
                ? (selectedRegistrar.user_id
                  ? `${selectedRegistrar.full_name} (${ROLE_LABELS[selectedRegistrar.role_code] || selectedRegistrar.role_code})`
                  : SELF_REGISTRATION_LABEL)
                : 'el usuario seleccionado'}</strong></>
            )}
            {rangeLabel && <> {rangeLabel}</>}
            {(hasActiveFilters && Object.entries(filters).some(([key, value]) => value && !['registered_by', 'date_from', 'date_to'].includes(key))) && (
              <span className="cp-muted"> · con los demás filtros aplicados</span>
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="customers-error">
          <span className="customers-error-icon">⚠️</span>
          <span className="customers-error-text">Error: {error}</span>
        </div>
      )}

      <CustomerTable
        data={tableData}
        loading={loading && !saving}
        sort={sort}
        onSortChange={setSort}
        startIndex={(pagination.page - 1) * pagination.limit}
        onEdit={(customer) => handleOpenModal(customer)}
        onDelete={isManager ? handleDelete : null}
        onViewHistory={setHistoryCustomer}
        onViewReferrals={(customer) => { setCustomerForModal(customer); setIsReferralsModalOpen(true); }}
        onViewPrices={(customer) => { setCustomerForModal(customer); setIsPricesModalOpen(true); }}
        onToggleStatus={handleToggleStatus}
        onSendAccess={(customer) => setSendAccessCustomer({ id: customer.id, full_name: customer.full_name })}
        isColumnVisible={columns.isVisible}
      />

      {!loading && data.length > 0 && columns.isVisible('app_status') && <AppAccessLegend />}

      {!loading && data.length > 0 && (
        <div className="customers-pagination cp-pagination">
          <div className="cp-page-size">
            Mostrar
            <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))} className="customers-filter-select">
              {PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
            </select>
            registros
          </div>
          <div className="customers-pagination-controls">
            <button onClick={() => loadCustomers({ page: pagination.page - 1 })} disabled={pagination.page <= 1}
              className="customers-pagination-btn">Anterior</button>
            <span className="cp-page-indicator">Página {pagination.page} de {pagination.totalPages}</span>
            <button onClick={() => loadCustomers({ page: pagination.page + 1 })} disabled={pagination.page >= pagination.totalPages}
              className="customers-pagination-btn">Siguiente</button>
          </div>
          <div className="customers-pagination-info">
            Mostrando {(pagination.page - 1) * pagination.limit + 1} a {Math.min(pagination.page * pagination.limit, pagination.total)} de {pagination.total} clientes
          </div>
        </div>
      )}
    </div>
  );

  const tabs = [
    { id: 'customers', label: 'Clientes', icon: '👥', content: customersTab },
    {
      id: 'birthdays',
      label: 'Cumpleaños',
      icon: '🎂',
      content: (
        <div className="tab-content">
          <div className="content-header">
            <h2 className="content-title">Cumpleaños del Mes</h2>
          </div>
          <CustomerBirthdaysTab getBirthdays={getBirthdays} loading={loading} />
        </div>
      )
    },
    {
      id: 'app-access',
      label: 'Accesos a la App',
      icon: '📲',
      content: (
        <AppAccessHistory
          refreshKey={accessRefreshKey}
          onSend={(customer) => setSendAccessCustomer(customer)}
          onFilterCustomers={(appStatus) => {
            setFilters({ ...EMPTY_FILTERS, app_status: appStatus });
            setActiveTab('customers');
          }}
        />
      )
    },
    ...(isManager ? [{
      id: 'special-prices',
      label: 'Ajuste Masivo de Precios Especiales',
      icon: '🏷️',
      content: (
        <SpecialPriceAdjustModule
          initialCustomerId={bulkCustomerId}
          onClose={() => { setBulkCustomerId(null); setActiveTab('customers'); }}
        />
      )
    }] : [])
  ];

  return (
    <div className="customers-page">
      <div className="customers-container">
        <div className="cp-page-header">
          <div className="cp-page-title">
            <span className="cp-page-icon">👥</span>
            <div>
              <h1>Gestión de Clientes</h1>
              <p>Administra tus clientes, consulta su historial y mantén un mejor control.</p>
            </div>
          </div>
          <div className="cp-page-actions">
            {/* Descargar la cartera de clientes en Excel: solo Gerencia */}
            {isManager && (
              <button type="button" className="cp-btn cp-btn--outline" onClick={handleExport} disabled={exporting || pagination.total === 0}>
                ⬇ {exporting ? 'Exportando...' : 'Exportar'}
              </button>
            )}
            <button type="button" className="cp-btn cp-btn--primary" onClick={() => handleOpenModal(null)}>
              + Nuevo Cliente
            </button>
          </div>
        </div>

        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

        {isModalOpen && (
          <div className="customers-modal-overlay" onClick={handleCloseModal}>
            <div className="customers-modal cp-form-modal" onClick={(e) => e.stopPropagation()}>
              <div className="customers-modal-header">
                <div>
                  <h2 className="customers-modal-title">
                    <span className="customers-modal-title-icon">{selectedCustomer ? '✏️' : '🧑‍💼'}</span>
                    {selectedCustomer ? 'Editar Cliente' : 'Nuevo Cliente'}
                  </h2>
                  <p className="cp-modal-subtitle">
                    {selectedCustomer ? selectedCustomer.full_name : 'Registra los datos del cliente de forma rápida y segura.'}
                  </p>
                </div>
                <button onClick={handleCloseModal} className="customers-modal-close" aria-label="Cerrar">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
              <div className="customers-modal-body">
                <CustomerForm
                  initialData={selectedCustomer}
                  onSubmit={handleSubmit}
                  onCancel={handleCloseModal}
                  loading={saving}
                />
              </div>
            </div>
          </div>
        )}

        <CustomerHistoryModal
          customer={historyCustomer}
          isOpen={Boolean(historyCustomer)}
          onClose={() => setHistoryCustomer(null)}
        />

        <ModalReferidos
          customer={customerForModal}
          isOpen={isReferralsModalOpen}
          onClose={() => setIsReferralsModalOpen(false)}
        />

        <ModalPreciosEspeciales
          customer={customerForModal}
          isOpen={isPricesModalOpen}
          onClose={() => setIsPricesModalOpen(false)}
          onBulkAdjust={isManager ? (customer) => {
            setIsPricesModalOpen(false);
            setBulkCustomerId(customer.id);
            setActiveTab('special-prices');
          } : undefined}
        />

        <AppAccessPickerModal
          open={accessPickerOpen}
          refreshKey={accessRefreshKey}
          onClose={() => setAccessPickerOpen(false)}
          onPick={(customer) => setSendAccessCustomer({ id: customer.id, full_name: customer.full_name })}
        />

        <SendAppAccessModal
          open={Boolean(sendAccessCustomer)}
          customer={sendAccessCustomer}
          onClose={() => setSendAccessCustomer(null)}
          onChanged={(access) => applyAccessChange(access?.customer_id || sendAccessCustomer?.id, access)}
        />

        <ModalConfirmarEliminacion
          customer={customerToDelete}
          isOpen={isDeleteModalOpen}
          onClose={() => { setIsDeleteModalOpen(false); setCustomerToDelete(null); }}
          onConfirm={handleConfirmDelete}
        />
      </div>
    </div>
  );
};
