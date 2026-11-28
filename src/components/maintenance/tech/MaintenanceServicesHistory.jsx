import { useCallback, useEffect, useState } from 'react';
import { StatusBadge, TablePagination, UiButton } from '../../ui';
import { CustomerIdentity } from '../../common/CustomerIdentity';
import { DateRangePicker } from '../../common/DateRangePicker';
import { maintenanceTechService } from '../../../services/maintenanceTechService';
import { MtIcon } from './MtIcon';
import { MaintenanceServiceDetailModal } from './MaintenanceServiceDetailModal';
import {
  MAINTENANCE_RESULTS, MAINTENANCE_SEVERITIES, FOLLOW_UP_STATUS, formatMoney, formatDateTimeLima
} from '../../../utils/maintenanceLabels';

const EMPTY_FILTERS = {
  search: '',
  date_from: '',
  date_to: '',
  service_type_id: '',
  result: '',
  technician_id: '',
  follow_up: '',
  customer_id: '',
  equipment_id: ''
};

/**
 * Historial de mantenimientos por cliente y equipo (Gerencia / Base).
 * "Ver historial" de una fila filtra por ese cliente y muestra sus equipos.
 */
export const MaintenanceServicesHistory = ({ types = [], technicians = [], refreshKey = 0, openServiceId, onOpenServiceHandled }) => {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [customer, setCustomer] = useState(null);
  const [equipment, setEquipment] = useState([]);
  const [detailId, setDetailId] = useState(null);

  // Abrir un servicio desde una notificación / enlace
  useEffect(() => {
    if (openServiceId) {
      setDetailId(Number(openServiceId));
      onOpenServiceHandled?.();
    }
  }, [openServiceId, onOpenServiceHandled]);

  // Búsqueda con pausa para no consultar en cada tecla
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) => (prev.search === search ? prev : { ...prev, search }));
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await maintenanceTechService.listServices({ ...filters, page, limit: 10 });
      setRows(response.data || []);
      setPagination(response.pagination);
    } catch (err) {
      setError(err.message || 'No se pudo cargar el historial');
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => { load(); }, [load, refreshKey]);

  const setFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const focusCustomer = async (row) => {
    setCustomer({ id: row.customer_id, name: row.customer_name, address: row.customer_address, district: row.customer_district });
    setFilters((prev) => ({ ...prev, customer_id: row.customer_id, equipment_id: '' }));
    setPage(1);
    try {
      const response = await maintenanceTechService.getCustomerEquipment(row.customer_id);
      setEquipment(response.data || []);
    } catch {
      setEquipment([]);
    }
  };

  const clearCustomer = () => {
    setCustomer(null);
    setEquipment([]);
    setFilters((prev) => ({ ...prev, customer_id: '', equipment_id: '' }));
    setPage(1);
  };

  const clearAll = () => {
    setSearch('');
    setCustomer(null);
    setEquipment([]);
    setFilters(EMPTY_FILTERS);
    setPage(1);
  };

  const hasFilters = Object.entries(filters).some(([, v]) => v !== '' && v !== null);

  return (
    <div className="mth">
      <div className="mth-filters">
        <label className="mth-search">
          <MtIcon name="search" size={16} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar cliente, dirección, N° de servicio, equipo o problema…" />
        </label>
        <div className="mth-date">
          <DateRangePicker
            startDate={filters.date_from}
            endDate={filters.date_to}
            onChange={({ startDate, endDate }) => { setFilters((prev) => ({ ...prev, date_from: startDate, date_to: endDate })); setPage(1); }}
            placeholder="Fecha del servicio"
          />
        </div>
        <select className="mth-select" value={filters.service_type_id} onChange={(e) => setFilter('service_type_id', e.target.value)} aria-label="Tipo de servicio">
          <option value="">Todos los tipos</option>
          {types.map((t) => <option key={t.id} value={t.id}>{t.name}{t.is_active ? '' : ' (inactivo)'}</option>)}
        </select>
        <select className="mth-select" value={filters.result} onChange={(e) => setFilter('result', e.target.value)} aria-label="Resultado">
          <option value="">Todos los resultados</option>
          {Object.entries(MAINTENANCE_RESULTS).map(([k, r]) => <option key={k} value={k}>{r.label}</option>)}
        </select>
        <select className="mth-select" value={filters.technician_id} onChange={(e) => setFilter('technician_id', e.target.value)} aria-label="Técnico">
          <option value="">Todos los técnicos</option>
          {technicians.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
        </select>
        <select className="mth-select" value={filters.follow_up} onChange={(e) => setFilter('follow_up', e.target.value)} aria-label="Seguimiento">
          <option value="">Con y sin seguimiento</option>
          <option value="PENDIENTE">Seguimiento pendiente</option>
          <option value="ATENDIDO">Seguimiento atendido</option>
        </select>
        {hasFilters && <UiButton variant="ghost" size="sm" icon="close" onClick={clearAll}>Limpiar</UiButton>}
      </div>

      {customer && (
        <div className="mth-customer">
          <div className="mth-customer__head">
            <CustomerIdentity address={customer.address} district={customer.district} name={`Historial de ${customer.name}`} />
            <UiButton variant="outline" size="sm" icon="close" onClick={clearCustomer}>Ver todos los clientes</UiButton>
          </div>
          <div className="mth-equipment">
            <button type="button" className={`mth-chip ${!filters.equipment_id ? 'mth-chip--on' : ''}`} onClick={() => setFilter('equipment_id', '')}>
              Todos los equipos
            </button>
            {equipment.map((eq) => (
              <button
                key={eq.id}
                type="button"
                className={`mth-chip ${String(filters.equipment_id) === String(eq.id) ? 'mth-chip--on' : ''}`}
                onClick={() => setFilter('equipment_id', eq.id)}
              >
                <MtIcon name="flame" size={14} />
                {eq.equipment_type}{eq.description ? ` · ${eq.description}` : ''}
                <span className="mth-chip__count">{eq.services_count}</span>
                {eq.status === 'FUERA_DE_USO' && <span className="mth-chip__off">Fuera de uso</span>}
              </button>
            ))}
          </div>
        </div>
      )}

      {error && <p className="mth-error">{error}</p>}

      <div className="mth-table-wrap">
        <table className="mth-table">
          <thead>
            <tr>
              <th>Servicio</th>
              <th>Cliente</th>
              <th>Equipo</th>
              <th>Tipo</th>
              <th>Resultado</th>
              <th>Técnico</th>
              <th className="mth-num">Total</th>
              <th>Seguimiento</th>
              <th aria-label="Acciones" />
            </tr>
          </thead>
          <tbody>
            {loading && rows.length === 0 && (
              <tr><td colSpan={9} className="mth-empty">Cargando historial…</td></tr>
            )}
            {!loading && rows.length === 0 && (
              <tr><td colSpan={9} className="mth-empty">No hay mantenimientos registrados con estos filtros.</td></tr>
            )}
            {rows.map((row) => {
              const result = MAINTENANCE_RESULTS[row.result];
              const severity = MAINTENANCE_SEVERITIES[row.severity];
              return (
                <tr key={row.id} className={loading ? 'mth-row--loading' : ''}>
                  <td>
                    <strong className="mth-number">{row.service_number}</strong>
                    <span className="mth-sub">{formatDateTimeLima(row.completion_datetime)}</span>
                  </td>
                  <td className="mth-customer-cell">
                    <CustomerIdentity
                      address={row.customer_address}
                      district={row.customer_district}
                      name={(
                        <button type="button" className="mth-link" onClick={() => focusCustomer(row)} title="Ver historial de este cliente">
                          {row.customer_name}
                        </button>
                      )}
                      details={[row.customer_phone]}
                      size="sm"
                    />
                  </td>
                  <td>
                    <span className="mth-equip">{row.equipment_label || '—'}</span>
                    {row.equipment_out_of_service && <StatusBadge tone="red" size="sm">Fuera de uso</StatusBadge>}
                  </td>
                  <td>
                    <span className="mth-type"><MtIcon name={row.type_icon || 'wrench'} size={15} />{row.type_name}</span>
                    {row.problem_type && <span className="mth-sub">{row.problem_type}{severity ? ` · ${severity.label}` : ''}</span>}
                  </td>
                  <td><StatusBadge tone={result?.tone || 'gray'} size="sm">{result?.label || row.result}</StatusBadge></td>
                  <td>{row.technician_name || '—'}</td>
                  <td className="mth-num">
                    <strong>{formatMoney(row.total_cost)}</strong>
                    {row.parts_count > 0 && <span className="mth-sub">{row.parts_count} repuesto{row.parts_count !== 1 ? 's' : ''}</span>}
                  </td>
                  <td>
                    {row.follow_up_status
                      ? <StatusBadge tone={FOLLOW_UP_STATUS[row.follow_up_status]?.tone} size="sm">{row.follow_up_status === 'PENDIENTE' ? 'Pendiente' : 'Atendido'}</StatusBadge>
                      : <span className="mth-sub">—</span>}
                  </td>
                  <td>
                    <UiButton size="sm" variant="outline" icon="eye" onClick={() => setDetailId(row.id)}>Ver</UiButton>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <TablePagination pagination={pagination} onPageChange={setPage} itemLabel="mantenimientos" disabled={loading} />

      <MaintenanceServiceDetailModal serviceId={detailId} onClose={() => setDetailId(null)} onChanged={load} />
    </div>
  );
};

export default MaintenanceServicesHistory;
