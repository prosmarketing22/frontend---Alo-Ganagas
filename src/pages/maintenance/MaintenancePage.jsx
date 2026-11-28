import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMaintenanceApi } from '../../hooks/useApi/useMaintenanceApi';
import { MaintenanceRequestTable } from '../../components/maintenance';
import { MaintenanceServicesHistory } from '../../components/maintenance/tech/MaintenanceServicesHistory';
import { MaintenanceReports } from '../../components/maintenance/tech/MaintenanceReports';
import { MaintenanceCalendar } from '../../components/maintenance/tech/MaintenanceCalendar';
import maintenanceService from '../../services/maintenanceService';
import { maintenanceTechService } from '../../services/maintenanceTechService';
import { useSocket } from '../../features/socket/SocketContext';
import '../../styles/components/maintenance.css';
import '../../styles/components/maintenanceTech.css';

const TABS = ['requests', 'history', 'calendar', 'reports'];

export const MaintenancePage = () => {
  const {
    data: requestsData,
    loading: requestsLoading,
    pagination: requestsPagination,
    fetchAllRequests
  } = useMaintenanceApi();

  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = TABS.includes(searchParams.get('tab')) ? searchParams.get('tab') : 'requests';
  const [activeTab, setActiveTabState] = useState(initialTab);
  const [openServiceId, setOpenServiceId] = useState(searchParams.get('service'));
  const [types, setTypes] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const { socket } = useSocket();
  const [stats, setStats] = useState({
    pending: 0,
    thisMonth: 0,
    completed: 0,
    scheduled: 0
  });

  useEffect(() => {
    loadRequests();
    loadStats();
  }, []);

  // Tipos de servicio y técnicos para los filtros del historial y los reportes
  useEffect(() => {
    maintenanceTechService.getConfig().then((r) => setTypes(r.data?.types || [])).catch(() => setTypes([]));
    maintenanceTechService.getTechnicians().then((r) => setTechnicians(r.data || [])).catch(() => setTechnicians([]));
  }, []);

  // Sincronización en tiempo real: el repartidor registró un mantenimiento
  useEffect(() => {
    if (!socket) return undefined;
    const onCompleted = () => {
      setRefreshKey((k) => k + 1);
      loadStats();
      fetchAllRequests({ page: 1, limit: 10, status: 'PENDIENTE' }).catch(() => {});
    };
    socket.on('maintenance_service_completed', onCompleted);
    return () => socket.off('maintenance_service_completed', onCompleted);
  }, [socket]); // eslint-disable-line react-hooks/exhaustive-deps

  const setActiveTab = (tab) => {
    setActiveTabState(tab);
    const next = new URLSearchParams(searchParams);
    next.set('tab', tab);
    next.delete('service');
    setSearchParams(next, { replace: true });
  };

  const handleOpenServiceHandled = useCallback(() => setOpenServiceId(null), []);

  const loadRequests = async () => {
    try {
      await fetchAllRequests({ page: 1, limit: 10, status: 'PENDIENTE' });
    } catch (error) {
      console.error('Error loading maintenance requests:', error);
    }
  };

  const loadStats = async () => {
    try {
      const response = await maintenanceService.getStats();
      if (response.success && response.data) {
        setStats({
          pending: response.data.pending_requests || 0,
          thisMonth: response.data.completed_this_month || 0,
          completed: response.data.completed_today || 0,
          scheduled: response.data.scheduled_count || 0
        });
      }
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  const handleRequestsPageChange = (newPage) => {
    fetchAllRequests({ page: newPage, limit: 10, status: 'PENDIENTE' });
  };

  const currentData = requestsData;
  const currentLoading = requestsLoading;
  const currentPagination = requestsPagination;
  const handlePageChange = handleRequestsPageChange;
  const entityLabel = 'solicitudes';

  return (
    <div className="maintenance-page">
      <div className="maintenance-container">
        {/* Header */}
        <div className="maintenance-header">
          <div className="maintenance-header-left">
            <h1 className="maintenance-title">
              <span className="maintenance-title-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
                </svg>
              </span>
              Mantenimiento
            </h1>
            <p className="maintenance-subtitle">
              Gestion de servicios de mantenimiento preventivo y correctivo para clientes
            </p>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="maintenance-summary">
          <div className="maintenance-card maintenance-card--pending">
            <div className="maintenance-card-header">
              <span className="maintenance-card-label">Pendientes</span>
              <div className="maintenance-card-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              </div>
            </div>
            <div className="maintenance-card-value">{stats.pending}</div>
            <div className="maintenance-card-detail">Solicitudes pendientes</div>
          </div>

          <div className="maintenance-card maintenance-card--month">
            <div className="maintenance-card-header">
              <span className="maintenance-card-label">Este Mes</span>
              <div className="maintenance-card-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
              </div>
            </div>
            <div className="maintenance-card-value">{stats.thisMonth}</div>
            <div className="maintenance-card-detail">Servicios realizados</div>
          </div>

          <div className="maintenance-card maintenance-card--completed">
            <div className="maintenance-card-header">
              <span className="maintenance-card-label">Completados</span>
              <div className="maintenance-card-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
              </div>
            </div>
            <div className="maintenance-card-value">{stats.completed}</div>
            <div className="maintenance-card-detail">Total historico</div>
          </div>

          <div className="maintenance-card maintenance-card--scheduled">
            <div className="maintenance-card-header">
              <span className="maintenance-card-label">Programados</span>
              <div className="maintenance-card-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                  <path d="M8 14h.01" />
                  <path d="M12 14h.01" />
                  <path d="M16 14h.01" />
                  <path d="M8 18h.01" />
                  <path d="M12 18h.01" />
                </svg>
              </div>
            </div>
            <div className="maintenance-card-value">{stats.scheduled}</div>
            <div className="maintenance-card-detail">Para esta semana</div>
          </div>
        </div>

        {/* Tabs */}
        <div className="maintenance-tabs">
          <button
            className={`maintenance-tabs__btn ${activeTab === 'requests' ? 'maintenance-tabs__btn--active' : ''}`}
            onClick={() => setActiveTab('requests')}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
              <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
              <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
            </svg>
            Solicitudes Pendientes
            {stats.pending > 0 && (
              <span className="maintenance-tabs__badge maintenance-tabs__badge--warning">{stats.pending}</span>
            )}
          </button>
          <button
            className={`maintenance-tabs__btn ${activeTab === 'history' ? 'maintenance-tabs__btn--active' : ''}`}
            onClick={() => setActiveTab('history')}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
              <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
            </svg>
            Historial de Servicios
          </button>
          <button
            className={`maintenance-tabs__btn ${activeTab === 'calendar' ? 'maintenance-tabs__btn--active' : ''}`}
            onClick={() => setActiveTab('calendar')}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01" />
            </svg>
            Calendario
          </button>
          <button
            className={`maintenance-tabs__btn ${activeTab === 'reports' ? 'maintenance-tabs__btn--active' : ''}`}
            onClick={() => setActiveTab('reports')}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
              <path d="M3 3v18h18M7 16v-3M11 16V9M15 16v-6M19 16V6" />
            </svg>
            Reportes de Mantenimiento
          </button>
        </div>

        {/* Tab Content */}
        {activeTab === 'requests' && (
          <MaintenanceRequestTable
            requests={requestsData}
            loading={requestsLoading}
            totalCount={requestsPagination?.total || 0}
          />
        )}

        {activeTab === 'history' && (
          <MaintenanceServicesHistory
            types={types}
            technicians={technicians}
            refreshKey={refreshKey}
            openServiceId={openServiceId}
            onOpenServiceHandled={handleOpenServiceHandled}
          />
        )}

        {activeTab === 'calendar' && (
          <MaintenanceCalendar types={types} technicians={technicians} refreshKey={refreshKey} />
        )}

        {activeTab === 'reports' && (
          <MaintenanceReports types={types} technicians={technicians} refreshKey={refreshKey} />
        )}

        {/* Pagination */}
        {activeTab === 'requests' && !currentLoading && currentData.length > 0 && (
          <div className="maintenance-pagination">
            <div className="maintenance-pagination-info">
              Mostrando <strong>{(currentPagination.page - 1) * currentPagination.limit + 1}</strong> a{' '}
              <strong>{Math.min(currentPagination.page * currentPagination.limit, currentPagination.total)}</strong> de{' '}
              <strong>{currentPagination.total}</strong> {entityLabel}
            </div>
            <div className="maintenance-pagination-controls">
              <button
                className="maintenance-pagination-btn"
                onClick={() => handlePageChange(currentPagination.page - 1)}
                disabled={currentPagination.page === 1}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="15 18 9 12 15 6" />
                </svg>
                Anterior
              </button>
              <span className="maintenance-pagination-current">
                Pagina {currentPagination.page} de {currentPagination.totalPages}
              </span>
              <button
                className="maintenance-pagination-btn"
                onClick={() => handlePageChange(currentPagination.page + 1)}
                disabled={currentPagination.page === currentPagination.totalPages}
              >
                Siguiente
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default MaintenancePage;
