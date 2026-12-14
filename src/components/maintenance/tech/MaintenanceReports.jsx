import { useCallback, useEffect, useState } from 'react';
import { StatusBadge, UiButton } from '../../ui';
import { CustomerIdentity } from '../../common/CustomerIdentity';
import { DateRangePicker } from '../../common/DateRangePicker';
import { maintenanceTechService } from '../../../services/maintenanceTechService';
import { MtIcon } from './MtIcon';
import { MaintenanceServiceDetailModal } from './MaintenanceServiceDetailModal';
import {
  MAINTENANCE_SEVERITIES, formatMoney, formatDuration, formatDateOnly, formatDateLima
} from '../../../utils/maintenanceLabels';

// Colores de los mosaicos por ícono del tipo (como en el mockup: preventivo verde, correctivo naranja…)
const ICON_TONES = { wrench: 'green', tools: 'orange', gear: 'violet', clipboard: 'sky', flame: 'amber', shield: 'teal' };

const monthStart = () => {
  const now = new Date();
  const local = new Date(now.toLocaleString('en-US', { timeZone: 'America/Lima' }));
  const y = local.getFullYear();
  const m = String(local.getMonth() + 1).padStart(2, '0');
  const d = String(local.getDate()).padStart(2, '0');
  return { from: `${y}-${m}-01`, to: `${y}-${m}-${d}` };
};

const Tile = ({ tone, icon, value, label }) => (
  <div className={`mr-tile mr-tile--${tone}`}>
    <MtIcon name={icon} size={24} strokeWidth={2.2} className="mr-tile__icon" />
    <strong>{value}</strong>
    <span>{label}</span>
  </div>
);

const Section = ({ id, icon, title, count, open, onToggle, children }) => (
  <section className={`mr-section ${open ? 'mr-section--open' : ''}`}>
    <button type="button" className="mr-section__head" onClick={() => onToggle(id)} aria-expanded={open}>
      <MtIcon name={icon} size={20} className="mr-section__icon" />
      <span className="mr-section__title">{title}</span>
      {count !== undefined && <span className="mr-section__count">{count}</span>}
      <MtIcon name={open ? 'chevronDown' : 'chevronRight'} size={18} className="mr-section__chevron" />
    </button>
    {open && <div className="mr-section__body">{children}</div>}
  </section>
);

const Bar = ({ value, max, tone = 'blue' }) => (
  <span className="mr-bar"><span className={`mr-bar__fill mr-bar__fill--${tone}`} style={{ width: `${max ? Math.max(4, (value / max) * 100) : 0}%` }} /></span>
);

export const MaintenanceReports = ({ types = [], technicians = [], refreshKey = 0 }) => {
  const initial = monthStart();
  const [filters, setFilters] = useState({ date_from: initial.from, date_to: initial.to, technician_id: '', service_type_id: '' });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState({ problems: true, parts: true, technicians: true, followups: true, offline: false });
  const [detailId, setDetailId] = useState(null);
  const [resolvingId, setResolvingId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await maintenanceTechService.getReports(filters);
      setData(response.data);
    } catch (err) {
      setError(err.message || 'No se pudieron cargar los reportes');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { load(); }, [load, refreshKey]);

  const toggle = (id) => setOpen((prev) => ({ ...prev, [id]: !prev[id] }));

  const resolve = async (id) => {
    setResolvingId(id);
    try {
      await maintenanceTechService.resolveFollowUp(id, 'Marcado como atendido desde Reportes');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setResolvingId(null);
    }
  };

  const s = data?.summary;
  const maxProblem = Math.max(0, ...(data?.problems || []).map((p) => p.total));
  const maxOrigin = Math.max(0, ...(data?.origins || []).map((p) => p.total));
  const maxSeverity = Math.max(0, ...(data?.severities || []).map((p) => p.total));

  return (
    <div className={`mr ${loading ? 'mr--loading' : ''}`}>
      <div className="mr-filters">
        <div className="mth-date">
          <DateRangePicker
            startDate={filters.date_from}
            endDate={filters.date_to}
            onChange={({ startDate, endDate }) => setFilters((prev) => ({ ...prev, date_from: startDate, date_to: endDate }))}
            placeholder="Todo el historial"
          />
        </div>
        <select className="mth-select" value={filters.service_type_id} onChange={(e) => setFilters((prev) => ({ ...prev, service_type_id: e.target.value }))} aria-label="Tipo de servicio">
          <option value="">Todos los tipos</option>
          {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <select className="mth-select" value={filters.technician_id} onChange={(e) => setFilters((prev) => ({ ...prev, technician_id: e.target.value }))} aria-label="Técnico">
          <option value="">Todos los repartidores</option>
          {technicians.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
        </select>
        <UiButton variant="ghost" size="sm" icon="refresh" onClick={load} disabled={loading}>Actualizar</UiButton>
      </div>

      {error && <p className="mth-error">{error}</p>}

      {data && (
        <>
          <div className="mr-tiles">
            <Tile tone="blue" icon="wrench" value={s.total} label="Servicios totales" />
            {data.by_type.map((t) => (
              <Tile key={t.id} tone={ICON_TONES[t.icon] || 'blue'} icon={t.icon} value={t.total} label={t.name} />
            ))}
            <Tile tone="red" icon="alert" value={s.inoperative} label="Inoperativos" />
          </div>

          <div className="mr-kpis">
            <div><span>Costo total</span><strong>{formatMoney(s.total_cost)}</strong><em>Prom. {formatMoney(s.avg_cost)} por servicio</em></div>
            <div><span>Repuestos</span><strong>{formatMoney(s.parts_cost)}</strong><em>A precio de venta</em></div>
            <div><span>Mano de obra</span><strong>{formatMoney(s.labor_cost)}</strong><em>Registrada por los técnicos</em></div>
            <div><span>Resultado</span><strong className="mr-kpis__results"><b className="mr-ok">{s.ok}</b> OK · <b className="mr-warn">{s.with_defects}</b> con defectos</strong><em>{s.customers} cliente(s) atendido(s)</em></div>
            <div><span>Duración promedio</span><strong>{formatDuration(s.avg_duration)}</strong><em>Desde "Llegué" hasta el registro</em></div>
          </div>

          <Section id="problems" icon="pieChart" title="Problemas más frecuentes" count={data.problems.length} open={open.problems} onToggle={toggle}>
            {data.problems.length === 0 ? <p className="mr-empty">Sin diagnósticos registrados en este periodo.</p> : (
              <div className="mr-cols">
                <div>
                  <h4>Tipo de problema</h4>
                  <ul className="mr-bars">
                    {data.problems.map((p) => (
                      <li key={p.label}>
                        <span className="mr-bars__label">{p.label}</span>
                        <Bar value={p.total} max={maxProblem} tone="orange" />
                        <span className="mr-bars__value">{p.total}</span>
                        <span className="mr-bars__note">{p.severe > 0 ? `${p.severe} grave/crítico · ` : ''}{p.top_origin ? `Origen: ${p.top_origin}` : ''}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4>Origen de la falla</h4>
                  <ul className="mr-bars">
                    {data.origins.map((p) => (
                      <li key={p.label}>
                        <span className="mr-bars__label">{p.label}</span>
                        <Bar value={p.total} max={maxOrigin} tone="blue" />
                        <span className="mr-bars__value">{p.total}</span>
                      </li>
                    ))}
                  </ul>
                  <h4>Nivel de gravedad</h4>
                  <ul className="mr-bars">
                    {data.severities.map((p) => (
                      <li key={p.label}>
                        <span className="mr-bars__label">{MAINTENANCE_SEVERITIES[p.label]?.label}</span>
                        <Bar value={p.total} max={maxSeverity} tone={MAINTENANCE_SEVERITIES[p.label]?.tone} />
                        <span className="mr-bars__value">{p.total}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </Section>

          <Section id="parts" icon="box" title="Consumo de repuestos y costos" count={data.parts.length} open={open.parts} onToggle={toggle}>
            {data.parts.length === 0 ? <p className="mr-empty">No se usaron repuestos en este periodo.</p> : (
              <div className="mth-table-wrap">
                <table className="mth-table mr-table">
                  <thead>
                    <tr><th>Repuesto</th><th className="mth-num">Cantidad</th><th className="mth-num">Servicios</th><th className="mth-num">Importe</th><th className="mth-num">Stock actual</th></tr>
                  </thead>
                  <tbody>
                    {data.parts.map((p) => (
                      <tr key={p.product_id}>
                        <td><strong>{p.name}</strong></td>
                        <td className="mth-num">{Number(p.quantity)} {p.unit_name || ''}</td>
                        <td className="mth-num">{p.services}</td>
                        <td className="mth-num"><strong>{formatMoney(p.cost)}</strong></td>
                        <td className="mth-num">
                          {Number(p.current_stock)}
                          {Number(p.current_stock) <= Number(p.minimum_stock) && <StatusBadge tone="red" size="sm">Bajo</StatusBadge>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr><td colSpan={3}>Total repuestos</td><td className="mth-num">{formatMoney(s.parts_cost)}</td><td /></tr>
                  </tfoot>
                </table>
              </div>
            )}
          </Section>

          <Section id="technicians" icon="userFilled" title="Rendimiento por repartidor" count={data.technicians.length} open={open.technicians} onToggle={toggle}>
            {data.technicians.length === 0 ? <p className="mr-empty">Sin servicios en este periodo.</p> : (
              <div className="mth-table-wrap">
                <table className="mth-table mr-table">
                  <thead>
                    <tr>
                      <th>Repartidor</th><th className="mth-num">Servicios</th><th className="mth-num">OK</th>
                      <th className="mth-num">Con defectos</th><th className="mth-num">Inoperativos</th><th className="mth-num">% OK</th>
                      <th className="mth-num">Duración prom.</th><th className="mth-num">Seguimientos</th><th className="mth-num">Costo total</th><th>Último</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.technicians.map((t) => (
                      <tr key={t.id || 'none'}>
                        <td><strong>{t.name}</strong><span className="mth-sub">{t.customers} cliente(s)</span></td>
                        <td className="mth-num"><strong>{t.total}</strong></td>
                        <td className="mth-num mr-ok">{t.ok}</td>
                        <td className="mth-num mr-warn">{t.with_defects}</td>
                        <td className="mth-num mr-bad">{t.inoperative}</td>
                        <td className="mth-num">{t.total ? Math.round((t.ok / t.total) * 100) : 0}%</td>
                        <td className="mth-num">{formatDuration(t.avg_duration)}</td>
                        <td className="mth-num">{t.follow_ups}</td>
                        <td className="mth-num"><strong>{formatMoney(t.total_cost)}</strong></td>
                        <td>{formatDateLima(t.last_service_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Section>

          <Section id="followups" icon="calendar" title="Servicios pendientes de seguimiento" count={data.pending_follow_ups.length} open={open.followups} onToggle={toggle}>
            {data.pending_follow_ups.length === 0 ? <p className="mr-empty">No hay seguimientos pendientes.</p> : (
              <ul className="mr-follow">
                {data.pending_follow_ups.map((f) => {
                  const overdue = f.days_left !== null && f.days_left < 0;
                  const today = f.days_left === 0;
                  return (
                    <li key={f.id} className={overdue ? 'mr-follow--overdue' : ''}>
                      <CustomerIdentity
                        address={f.customer_address}
                        district={f.customer_district}
                        name={f.customer_name}
                        details={[f.customer_phone, f.equipment_label && `Equipo: ${f.equipment_label}`]}
                        size="sm"
                      />
                      <div className="mr-follow__info">
                        <strong>{f.follow_up_reason}</strong>
                        <span>{f.follow_up_pending_work}</span>
                        <em>{f.service_number} · {f.type_name} · {f.technician_name || 'Sin técnico'}</em>
                      </div>
                      <div className="mr-follow__date">
                        <span>Próxima visita</span>
                        <strong>{formatDateOnly(f.next_maintenance_date)}</strong>
                        {f.days_left !== null && (
                          <StatusBadge tone={overdue ? 'red' : today ? 'amber' : 'blue'} size="sm">
                            {overdue ? `Vencido hace ${Math.abs(f.days_left)} d` : today ? 'Hoy' : `En ${f.days_left} d`}
                          </StatusBadge>
                        )}
                      </div>
                      <div className="mr-follow__actions">
                        <UiButton size="sm" variant="outline" icon="eye" onClick={() => setDetailId(f.id)}>Ver</UiButton>
                        <UiButton size="sm" variant="ghost" icon="check" loading={resolvingId === f.id} onClick={() => resolve(f.id)}>Atendido</UiButton>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>

          <Section id="offline" icon="ban" title="Equipos fuera de uso" count={data.out_of_service.length} open={open.offline} onToggle={toggle}>
            {data.out_of_service.length === 0 ? <p className="mr-empty">Ningún equipo quedó fuera de uso.</p> : (
              <ul className="mr-offline">
                {data.out_of_service.map((e) => (
                  <li key={e.id}>
                    <CustomerIdentity address={e.customer_address} district={e.customer_district} name={e.customer_name} size="sm" />
                    <div>
                      <strong>{e.equipment_type}{e.description ? ` · ${e.description}` : ''}</strong>
                      <span>Fuera de uso desde {formatDateLima(e.out_of_service_at)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </>
      )}

      <MaintenanceServiceDetailModal serviceId={detailId} onClose={() => setDetailId(null)} onChanged={load} />
    </div>
  );
};

export default MaintenanceReports;
