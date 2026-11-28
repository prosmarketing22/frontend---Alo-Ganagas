import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRepartidorApi } from '../../hooks/useApi/useRepartidorApi';
import { CustomerAddress } from '../../components/common/CustomerIdentity';
import './RepartidorMantenimientoPage.css';

// Filtros por grupo de estado. El backend guarda "COMPLETADO" al cerrar un servicio y
// "PROGRAMADA" al programarlo; se aceptan ambas variantes de cada estado.
const STATUS_GROUPS = {
  PROGRAMADA: { label: 'programados', statuses: ['PROGRAMADA', 'PROGRAMADO', 'PENDIENTE'] },
  EN_PROCESO: { label: 'en proceso', statuses: ['EN_PROCESO'] },
  COMPLETADA: { label: 'completados', statuses: ['COMPLETADA', 'COMPLETADO'] }
};

const inGroup = (schedule, group) => STATUS_GROUPS[group]?.statuses.includes(schedule.schedule_status);

export const RepartidorMantenimientoPage = () => {
  const navigate = useNavigate();
  const {
    mySchedules,
    availableSchedules,
    loading,
    fetchMySchedules,
    fetchAvailableSchedules,
    selfAssignSchedule,
    startService
  } = useRepartidorApi();
  const [filter, setFilter] = useState('all');
  const [availableExpanded, setAvailableExpanded] = useState(true);
  const [assigningScheduleId, setAssigningScheduleId] = useState(null);

  useEffect(() => {
    loadSchedules();
    loadAvailableSchedules();
  }, []);

  const loadSchedules = async () => {
    try {
      await fetchMySchedules(); // Sin filtro de fecha
    } catch (error) {
      console.error('Error loading schedules:', error);
    }
  };

  const loadAvailableSchedules = async () => {
    try {
      await fetchAvailableSchedules();
    } catch (error) {
      console.error('Error loading available schedules:', error);
    }
  };

  const handleSelfAssign = async (scheduleId) => {
    setAssigningScheduleId(scheduleId);
    try {
      const result = await selfAssignSchedule(scheduleId);
      if (result.success) {
        alert('Mantenimiento asignado correctamente.');
        await loadAvailableSchedules();
        await loadSchedules();
      }
    } catch (error) {
      console.error('Error assigning schedule:', error);
      alert('Error al asignar mantenimiento: ' + error.message);
    } finally {
      setAssigningScheduleId(null);
    }
  };

  const handleStartService = async (scheduleId) => {
    if (!window.confirm('¿Confirmas que has llegado al domicilio del cliente?')) return;

    try {
      await startService(scheduleId);
      await loadSchedules();
      alert('Cliente notificado exitosamente');
    } catch (error) {
      console.error('Error starting service:', error);
      alert('Error al notificar llegada: ' + error.message);
    }
  };

  const filteredSchedules = filter === 'all'
    ? mySchedules
    : mySchedules.filter((s) => inGroup(s, filter));
  const countOf = (group) => mySchedules.filter((s) => inGroup(s, group)).length;

  const getTypeIcon = (type) => {
    const normalizedType = type?.toLowerCase() || '';
    if (normalizedType.includes('preventivo')) {
      return (
        <div className="maintenance-card__type-icon maintenance-card__type-icon--preventivo">
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
      );
    } else if (normalizedType.includes('correctivo')) {
      return (
        <div className="maintenance-card__type-icon maintenance-card__type-icon--correctivo">
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
          </svg>
        </div>
      );
    } else {
      return (
        <div className="maintenance-card__type-icon maintenance-card__type-icon--inspeccion">
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
      );
    }
  };

  const getStatusBadge = (status) => {
    const statusConfig = {
      'PROGRAMADA': { class: 'pendiente', label: 'Programado', icon: 'clock' },
      'PENDIENTE': { class: 'pendiente', label: 'Pendiente', icon: 'clock' },
      'EN_PROCESO': { class: 'proceso', label: 'En Proceso', icon: 'play' },
      'COMPLETADA': { class: 'completado', label: 'Completado', icon: 'check' },
      'COMPLETADO': { class: 'completado', label: 'Completado', icon: 'check' },
      'CANCELADA': { class: 'cancelado', label: 'Cancelado', icon: 'x' },
      'CANCELADO': { class: 'cancelado', label: 'Cancelado', icon: 'x' }
    };
    const config = statusConfig[status] || statusConfig['PENDIENTE'];

    return (
      <span className={`maintenance-card__status-badge maintenance-card__status-badge--${config.class}`}>
        {config.icon === 'clock' && (
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        )}
        {config.icon === 'play' && (
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
          </svg>
        )}
        {config.icon === 'check' && (
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        )}
        {config.icon === 'x' && (
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        )}
        {config.label}
      </span>
    );
  };

  const formatTime = (time) => {
    if (!time) return '';
    return time.substring(0, 5);
  };

  const isPending = (status) => ['PROGRAMADA', 'PENDIENTE'].includes(status);
  const isInProgress = (status) => status === 'EN_PROCESO';
  const isCompleted = (status) => ['COMPLETADA', 'COMPLETADO'].includes(status);
  const isCancelled = (status) => ['CANCELADA', 'CANCELADO'].includes(status);

  if (loading) {
    return (
      <div className="mantenimiento-page">
        <div className="mantenimiento-page__container">
          <div className="mantenimiento-page__loading">
            <div className="mantenimiento-page__spinner"></div>
            <p className="mantenimiento-page__loading-text">Cargando mantenimientos...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mantenimiento-page">
      <div className="mantenimiento-page__container">
        {/* Header */}
        <header className="mantenimiento-page__header">
          <button
            onClick={() => navigate('/repartidor')}
            className="mantenimiento-page__back-btn"
          >
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Volver al panel
          </button>

          <div className="mantenimiento-page__title-section">
            <div className="mantenimiento-page__title-row">
              <div className="mantenimiento-page__title-content">
                <div className="mantenimiento-page__title-icon">
                  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </div>
                <div>
                  <h1 className="mantenimiento-page__title">Mantenimientos</h1>
                  <p className="mantenimiento-page__subtitle">Gestiona tus servicios programados</p>
                </div>
              </div>
              <div className="mantenimiento-page__stats-badge">
                <span className="mantenimiento-page__stats-value">{filteredSchedules.length}</span>
                <span className="mantenimiento-page__stats-label">servicios</span>
              </div>
            </div>
          </div>
        </header>

        {/* Filters */}
        <div className="mantenimiento-page__filters">
          <div className="mantenimiento-page__status-filters">
            <button
              onClick={() => setFilter('all')}
              className={`mantenimiento-page__filter-btn mantenimiento-page__filter-btn--all ${filter === 'all' ? 'mantenimiento-page__filter-btn--active' : ''}`}
            >
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
              </svg>
              Todos ({mySchedules.length})
            </button>
            <button
              onClick={() => setFilter('PROGRAMADA')}
              className={`mantenimiento-page__filter-btn mantenimiento-page__filter-btn--pendiente ${filter === 'PROGRAMADA' ? 'mantenimiento-page__filter-btn--active' : ''}`}
            >
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Programados ({countOf('PROGRAMADA')})
            </button>
            <button
              onClick={() => setFilter('EN_PROCESO')}
              className={`mantenimiento-page__filter-btn mantenimiento-page__filter-btn--proceso ${filter === 'EN_PROCESO' ? 'mantenimiento-page__filter-btn--active' : ''}`}
            >
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
              </svg>
              En Proceso ({countOf('EN_PROCESO')})
            </button>
            <button
              onClick={() => setFilter('COMPLETADA')}
              className={`mantenimiento-page__filter-btn mantenimiento-page__filter-btn--completado ${filter === 'COMPLETADA' ? 'mantenimiento-page__filter-btn--active' : ''}`}
            >
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              Completados ({countOf('COMPLETADA')})
            </button>
          </div>
        </div>

        {/* Available Schedules Section */}
        {availableSchedules.length > 0 && (
          <div className="mantenimiento-page__available-section">
            <button
              className="mantenimiento-page__available-header"
              onClick={() => setAvailableExpanded(!availableExpanded)}
            >
              <div className="mantenimiento-page__available-header-content">
                <div className="mantenimiento-page__available-icon">
                  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                </div>
                <div>
                  <h3 className="mantenimiento-page__available-title">Mantenimientos Disponibles</h3>
                  <p className="mantenimiento-page__available-subtitle">
                    {availableSchedules.length} mantenimiento{availableSchedules.length !== 1 ? 's' : ''} sin asignar
                  </p>
                </div>
              </div>
              <div className="mantenimiento-page__available-toggle">
                <span className="mantenimiento-page__available-badge">{availableSchedules.length}</span>
                <svg
                  className={`mantenimiento-page__available-chevron ${availableExpanded ? 'mantenimiento-page__available-chevron--expanded' : ''}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </button>

            {availableExpanded && (
              <div className="mantenimiento-page__available-list">
                {availableSchedules.map((schedule) => (
                  <div key={schedule.id} className="available-schedule-card">
                    <div className="available-schedule-card__header">
                      <div className="available-schedule-card__type-info">
                        {getTypeIcon(schedule.service_type)}
                        <div>
                          <p className="available-schedule-card__type-name">
                            {schedule.service_type || 'Mantenimiento General'}
                          </p>
                          <CustomerAddress address={schedule.address} size="lg" clamp={false} className="mantenimiento-page__address" />
                          <p className="available-schedule-card__customer-name">
                            {schedule.customer_name || 'Cliente'}
                          </p>
                        </div>
                      </div>
                      <div className="available-schedule-card__pending-badge">
                        <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        Pendiente
                      </div>
                    </div>

                    <div className="available-schedule-card__details">
                      {(schedule.scheduled_time_from || schedule.scheduled_time_to) && (
                        <div className="available-schedule-card__detail">
                          <span className="available-schedule-card__detail-icon">
                            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </span>
                          <span className="available-schedule-card__detail-text">
                            {formatTime(schedule.scheduled_time_from)}
                            {schedule.scheduled_time_to && ` - ${formatTime(schedule.scheduled_time_to)}`}
                          </span>
                        </div>
                      )}
                      {schedule.customer_phone && (
                        <div className="available-schedule-card__detail">
                          <span className="available-schedule-card__detail-icon">
                            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                            </svg>
                          </span>
                          <span className="available-schedule-card__detail-text">
                            {schedule.customer_phone}
                          </span>
                        </div>
                      )}
                    </div>

                    {schedule.request_description && (
                      <div className="available-schedule-card__description">
                        <p className="available-schedule-card__description-text">{schedule.request_description}</p>
                      </div>
                    )}

                    <button
                      onClick={() => handleSelfAssign(schedule.id)}
                      disabled={assigningScheduleId === schedule.id}
                      className="available-schedule-card__assign-btn"
                    >
                      {assigningScheduleId === schedule.id ? (
                        <>
                          <span className="available-schedule-card__spinner"></span>
                          Asignando...
                        </>
                      ) : (
                        <>
                          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                          </svg>
                          Tomar este mantenimiento
                        </>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Content */}
        {filteredSchedules.length === 0 ? (
          <div className="mantenimiento-page__empty">
            <div className="mantenimiento-page__empty-icon">
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <h2 className="mantenimiento-page__empty-title">
              {filter === 'all' ? 'No tienes mantenimientos asignados' : `No tienes mantenimientos ${STATUS_GROUPS[filter].label}`}
            </h2>
            <p className="mantenimiento-page__empty-text">
              {filter === 'all'
                ? 'Toma un mantenimiento disponible de la sección superior'
                : 'Prueba con otro filtro o revisa "Todos".'}
            </p>
          </div>
        ) : (
          <>
            <div className="mantenimiento-page__results-info">
              <span className="mantenimiento-page__results-count">
                {filteredSchedules.length} servicio{filteredSchedules.length !== 1 ? 's' : ''} encontrado{filteredSchedules.length !== 1 ? 's' : ''}
              </span>
            </div>

            <div className="mantenimiento-page__cards">
              {filteredSchedules.map((schedule) => (
                <div key={schedule.id} className="maintenance-card">
                  <div className="maintenance-card__header">
                    <div className="maintenance-card__type-info">
                      {getTypeIcon(schedule.service_type)}
                      <div>
                        <p className="maintenance-card__type-name">
                          {schedule.service_type || 'Mantenimiento General'}
                        </p>
                        <CustomerAddress address={schedule.address} size="lg" clamp={false} className="mantenimiento-page__address" />
                        <p className="maintenance-card__customer-name">
                          {schedule.customer_name || 'Cliente'}
                        </p>
                      </div>
                    </div>
                    {getStatusBadge(schedule.schedule_status)}
                  </div>

                  <div className="maintenance-card__details">
                    {(schedule.scheduled_time_from || schedule.scheduled_time_to) && (
                      <div className="maintenance-card__detail">
                        <span className="maintenance-card__detail-icon">
                          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </span>
                        <span className="maintenance-card__detail-text">
                          {formatTime(schedule.scheduled_time_from)}
                          {schedule.scheduled_time_to && ` - ${formatTime(schedule.scheduled_time_to)}`}
                        </span>
                      </div>
                    )}
                    {schedule.reference && (
                      <div className="maintenance-card__detail">
                        <span className="maintenance-card__detail-icon">
                          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </span>
                        <span className="maintenance-card__detail-text">
                          Ref: {schedule.reference}
                        </span>
                      </div>
                    )}
                    {schedule.customer_phone && (
                      <div className="maintenance-card__detail">
                        <span className="maintenance-card__detail-icon">
                          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                          </svg>
                        </span>
                        <a href={`tel:${schedule.customer_phone}`} className="maintenance-card__detail-text maintenance-card__phone-link">
                          {schedule.customer_phone}
                        </a>
                      </div>
                    )}
                  </div>

                  {schedule.request_description && (
                    <div className="maintenance-card__description">
                      <p className="maintenance-card__description-title">Descripcion del servicio</p>
                      <p className="maintenance-card__description-text">{schedule.request_description}</p>
                    </div>
                  )}

                  {schedule.schedule_notes && (
                    <div className="maintenance-card__notes">
                      <p className="maintenance-card__notes-title">Notas</p>
                      <p className="maintenance-card__notes-text">{schedule.schedule_notes}</p>
                    </div>
                  )}

                  {!isCompleted(schedule.schedule_status) && !isCancelled(schedule.schedule_status) && (
                    <div className="maintenance-card__actions">
                      {isPending(schedule.schedule_status) && (
                        <button
                          onClick={() => handleStartService(schedule.id)}
                          className="maintenance-card__action-btn maintenance-card__action-btn--start"
                        >
                          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{width: '18px', height: '18px', marginLeft: '-4px'}}>
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                          </svg>
                          Llegue - Notificar
                        </button>
                      )}
                      {isInProgress(schedule.schedule_status) && (
                        <button
                          onClick={() => navigate(`/repartidor/mantenimiento/${schedule.id}/servicio`)}
                          className="maintenance-card__action-btn maintenance-card__action-btn--complete"
                        >
                          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          Completar Servicio
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
