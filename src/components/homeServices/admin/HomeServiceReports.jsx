import { useEffect, useState } from 'react';
import { KpiCard, KpiGrid, UiSegmented } from '../../ui';
import { DateRangePicker } from '../../common/DateRangePicker';
import { homeServiceService } from '../../../services/homeServiceService';
import {
  PAYMENT_METHOD_LABEL,
  formatDay,
  formatDayShort,
  formatSoles,
  limaToday,
  statusLabel
} from '../../../utils/homeServiceLabels';

const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Dic'];

const GROUPS = [
  { value: 'day', label: 'Día' },
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mes' },
  { value: 'year', label: 'Año' }
];

const KIND_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: 'MANTENIMIENTO_REPARACION', label: 'Mantenimiento y Reparación' },
  { value: 'LAVADO_COCINA', label: 'Lavado de Cocina' }
];

const periodLabel = (period, group) => {
  if (!period) return '—';
  const [y, m] = period.split('-');
  if (group === 'year') return y;
  if (group === 'month') return `${MONTHS[Number(m) - 1]} ${y}`;
  if (group === 'week') return `Semana del ${formatDay(period)}`;
  return formatDayShort(period);
};

const Table = ({ title, columns, rows, empty = 'Sin datos en el periodo.', footer }) => (
  <section className="hsa-report-card">
    <h3>{title}</h3>
    {rows.length === 0 ? <p className="hsa-muted">{empty}</p> : (
      <div className="hsa-table-wrap">
        <table className="hsa-table">
          <thead>
            <tr>{columns.map((c) => <th key={c.key} className={c.num ? 'hsa-num' : ''}>{c.label}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={`${row.code || row.id || row.period || row.method || row.label || ''}-${i}`}>
                {columns.map((c) => (
                  <td key={c.key} className={`${c.num ? 'hsa-num' : ''} ${c.key === 'profit' && Number(row.profit) < 0 ? 'hsx-negative' : ''}`}>{c.render ? c.render(row) : row[c.key]}</td>
                ))}
              </tr>
            ))}
          </tbody>
          {footer}
        </table>
      </div>
    )}
  </section>
);

const money = (v) => formatSoles(v || 0);

const COST_COLUMNS = [
  { key: 'count', label: 'Servicios', num: true },
  { key: 'billed', label: 'Ingresos', num: true, render: (r) => money(r.billed) },
  { key: 'items', label: 'Insumos', num: true, render: (r) => money(r.items) },
  { key: 'labor', label: 'Mano de obra', num: true, render: (r) => money(r.labor) },
  { key: 'other_costs', label: 'Otros', num: true, render: (r) => money(r.other_costs) },
  { key: 'profit', label: 'Utilidad', num: true, render: (r) => money(r.profit) },
  { key: 'margin', label: 'Margen', num: true, render: (r) => (r.margin === null || r.margin === undefined ? '—' : `${r.margin}%`) }
];

/**
 * Reporte de Servicios (solo Gerencia): por día, semana, mes o año, tipo de servicio,
 * repartidor y zona: cantidad, ingresos, insumos, mano de obra, utilidad y productividad.
 */
export const HomeServiceReports = () => {
  const today = limaToday();
  const [range, setRange] = useState({ start: `${today.slice(0, 7)}-01`, end: today });
  const [group, setGroup] = useState('day');
  const [kind, setKind] = useState('');
  const [workerId, setWorkerId] = useState('');
  const [zone, setZone] = useState('');
  const [debouncedZone, setDebouncedZone] = useState('');
  const [workers, setWorkers] = useState([]);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    homeServiceService.getTechnicians().then((r) => setWorkers(r.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedZone(zone.trim()), 400);
    return () => clearTimeout(timer);
  }, [zone]);

  useEffect(() => {
    let alive = true;
    setData(null);
    homeServiceService.getReports({
      date_from: range.start,
      date_to: range.end,
      group,
      service_kind: kind || undefined,
      worker_id: workerId || undefined,
      zone: debouncedZone || undefined
    })
      .then((r) => { if (alive) { setData(r.data); setError(null); } })
      .catch((err) => { if (alive) setError(err.message); });
    return () => { alive = false; };
  }, [range.start, range.end, group, kind, workerId, debouncedZone]);

  const f = data?.finished;

  return (
    <div className="hsa-reports">
      <div className="hsa-toolbar">
        <div className="hsa-range">
          <DateRangePicker
            startDate={range.start}
            endDate={range.end}
            onChange={({ startDate, endDate }) => { if (startDate) setRange({ start: startDate, end: endDate || startDate }); }}
          />
        </div>
        <UiSegmented size="sm" value={group} onChange={setGroup} options={GROUPS} ariaLabel="Agrupar por" />
        <select className="hsa-input hsa-input--inline" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Tipo de servicio">
          {KIND_OPTIONS.map((k) => <option key={k.value} value={k.value}>{k.value ? k.label : 'Todos los servicios'}</option>)}
        </select>
        <select className="hsa-input hsa-input--inline" value={workerId} onChange={(e) => setWorkerId(e.target.value)} aria-label="Repartidor">
          <option value="">Todos los repartidores</option>
          {workers.map((w) => <option key={w.id} value={w.id}>{w.full_name}</option>)}
        </select>
        <input className="hsa-input hsa-input--inline" value={zone} onChange={(e) => setZone(e.target.value)} placeholder="Zona (opcional)" aria-label="Zona" />
      </div>
      <p className="hsa-muted hsx-report-note">
        Ingresos y costos según la fecha en que se finalizó el servicio; cobros según la fecha de pago.
        Utilidad = precio del servicio − (productos e insumos + mano de obra + otros costos directos).
      </p>

      {error && <div className="hsa-alert hsa-alert--error">⚠️ {error}</div>}

      <KpiGrid>
        <KpiCard tone="blue" icon="checkCircle" label="Servicios finalizados" value={f?.count ?? 0} loading={!data}
          caption={data && `${data.requests.total} registrados · ticket prom. ${money(f.average_ticket)}`} />
        <KpiCard tone="green" icon="dollar" label="Ingresos" value={money(f?.billed)} valueTone="green" loading={!data}
          caption={data && `Cobrado: ${money(data.collected.amount)} (${data.collected.payments} pagos)`} />
        <KpiCard tone="orange" icon="receipt" label="Costo total" value={money(f?.costs)} loading={!data}
          caption={data && `Insumos ${money(f.items)} · Mano de obra ${money(f.labor)} · Otros ${money(f.other_costs)}`} />
        <KpiCard tone="violet" icon="trend" label="Utilidad" value={money(f?.profit)} valueTone={f?.profit < 0 ? 'red' : 'navy'} loading={!data} highlight
          caption={data && `Margen ${f.margin ?? '—'}% · Por cobrar ${money(data.pending_collection.amount)} (${data.pending_collection.count})`} />
      </KpiGrid>

      {data && (
        <div className="hsa-report-grid">
          <Table
            title="Por tipo de servicio"
            rows={data.by_kind}
            columns={[{ key: 'label', label: 'Servicio' }, ...COST_COLUMNS]}
          />
          <Table
            title={`Evolución por ${GROUPS.find((g) => g.value === group)?.label.toLowerCase()}`}
            rows={data.series}
            columns={[{ key: 'period', label: 'Periodo', render: (r) => periodLabel(r.period, group) }, ...COST_COLUMNS]}
          />
          <Table
            title="Servicios y utilidad por repartidor"
            rows={data.by_worker}
            columns={[
              { key: 'name', label: 'Repartidor' },
              { key: 'count', label: 'Servicios', num: true },
              { key: 'maintenance_count', label: 'Mant.', num: true },
              { key: 'cleaning_count', label: 'Lavado', num: true },
              { key: 'billed', label: 'Ingresos', num: true, render: (r) => money(r.billed) },
              { key: 'labor', label: 'Mano de obra', num: true, render: (r) => money(r.labor) },
              { key: 'paid', label: 'Cobrado', num: true, render: (r) => money(r.paid) },
              { key: 'profit', label: 'Utilidad', num: true, render: (r) => money(r.profit) },
              { key: 'avg_minutes', label: 'Prom. atención', num: true, render: (r) => (r.avg_minutes ? `${r.avg_minutes} min` : '—') }
            ]}
          />
          <Table
            title="Por tipo de trabajo"
            rows={data.by_work}
            columns={[
              { key: 'label', label: 'Trabajo', render: (r) => <>{r.label}<small className="hsx-item-meta">{r.kind_label}</small></> },
              { key: 'count', label: 'Servicios', num: true },
              { key: 'billed', label: 'Ingresos', num: true, render: (r) => money(r.billed) },
              { key: 'costs', label: 'Costo', num: true, render: (r) => money(r.costs) },
              { key: 'profit', label: 'Utilidad', num: true, render: (r) => money(r.profit) }
            ]}
          />
          <Table
            title="Por zona de atención"
            rows={data.by_zone}
            columns={[
              { key: 'label', label: 'Zona' },
              { key: 'count', label: 'Servicios', num: true },
              { key: 'billed', label: 'Ingresos', num: true, render: (r) => money(r.billed) },
              { key: 'profit', label: 'Utilidad', num: true, render: (r) => money(r.profit) }
            ]}
          />
          <Table
            title="Cobros por método de pago"
            rows={data.by_method}
            columns={[
              { key: 'method', label: 'Método', render: (r) => PAYMENT_METHOD_LABEL[r.method] || r.method },
              { key: 'count', label: 'Pagos', num: true },
              { key: 'amount', label: 'Monto', num: true, render: (r) => money(r.amount) }
            ]}
          />
          <Table
            title="Servicios por estado (registrados en el periodo)"
            rows={Object.entries(data.requests.by_status).filter(([, n]) => n > 0).map(([status, count]) => ({ code: status, status, count }))}
            columns={[
              { key: 'status', label: 'Estado', render: (r) => statusLabel(r.status) },
              { key: 'count', label: 'Cant.', num: true }
            ]}
          />
        </div>
      )}
    </div>
  );
};

export default HomeServiceReports;
