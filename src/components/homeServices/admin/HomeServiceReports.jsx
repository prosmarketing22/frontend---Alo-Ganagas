import { useEffect, useState } from 'react';
import { KpiCard, KpiGrid } from '../../ui';
import { DateRangePicker } from '../../common/DateRangePicker';
import { homeServiceService } from '../../../services/homeServiceService';
import { PAYMENT_METHOD_LABEL, formatDayShort, formatSoles, limaToday, statusLabel } from '../../../utils/homeServiceLabels';

const Table = ({ title, columns, rows, empty = 'Sin datos en el periodo.' }) => (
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
              <tr key={row.code || row.id || row.day || row.method || i}>
                {columns.map((c) => (
                  <td key={c.key} className={c.num ? 'hsa-num' : ''}>{c.render ? c.render(row) : row[c.key]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </section>
);

/**
 * Reportes de Servicios a Domicilio (solo Gerencia): cantidad de servicios, ingresos,
 * gastos (materiales + otros costos), utilidad, cobrado y pendiente de cobro.
 */
export const HomeServiceReports = () => {
  const today = limaToday();
  const [range, setRange] = useState({ start: `${today.slice(0, 7)}-01`, end: today });
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    setData(null);
    homeServiceService.getReports({ date_from: range.start, date_to: range.end })
      .then((r) => { if (alive) { setData(r.data); setError(null); } })
      .catch((err) => { if (alive) setError(err.message); });
    return () => { alive = false; };
  }, [range.start, range.end]);

  const f = data?.finished;
  const money = (v) => formatSoles(v || 0);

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
        <span className="hsa-muted">Ingresos y gastos según la fecha en que se finalizó el servicio; cobros según la fecha de pago.</span>
      </div>

      {error && <div className="hsa-alert hsa-alert--error">⚠️ {error}</div>}

      <KpiGrid>
        <KpiCard tone="blue" icon="checkCircle" label="Servicios finalizados" value={f?.count ?? 0} loading={!data}
          caption={data && `${data.requests.total} solicitudes registradas · ticket prom. ${money(f.average_ticket)}`} />
        <KpiCard tone="green" icon="dollar" label="Ingresos (precio de servicios)" value={money(f?.billed)} valueTone="green" loading={!data}
          caption={data && `Cobrado: ${money(data.collected.amount)} (${data.collected.payments} pagos)`} />
        <KpiCard tone="orange" icon="receipt" label="Gastos" value={money(f?.costs)} loading={!data}
          caption={data && `Materiales ${money(f.materials)} · Otros ${money(f.other_costs)}`} />
        <KpiCard tone="violet" icon="trend" label="Utilidad" value={money(f?.profit)} valueTone={f?.profit < 0 ? 'red' : 'navy'} loading={!data} highlight
          caption={data && `Margen ${f.margin}% · Por cobrar ${money(data.pending_collection.amount)} (${data.pending_collection.count})`} />
      </KpiGrid>

      {data && (
        <div className="hsa-report-grid">
          <Table
            title="Por tipo de limpieza"
            rows={data.by_cleaning_type}
            columns={[
              { key: 'label', label: 'Servicio' },
              { key: 'count', label: 'Cant.', num: true },
              { key: 'billed', label: 'Ingresos', num: true, render: (r) => money(r.billed) },
              { key: 'costs', label: 'Gastos', num: true, render: (r) => money(r.costs) },
              { key: 'profit', label: 'Utilidad', num: true, render: (r) => money(r.profit) }
            ]}
          />
          <Table
            title="Por trabajador"
            rows={data.by_worker}
            columns={[
              { key: 'name', label: 'Trabajador' },
              { key: 'count', label: 'Cant.', num: true },
              { key: 'billed', label: 'Ingresos', num: true, render: (r) => money(r.billed) },
              { key: 'paid', label: 'Cobrado', num: true, render: (r) => money(r.paid) },
              { key: 'profit', label: 'Utilidad', num: true, render: (r) => money(r.profit) }
            ]}
          />
          <Table
            title="Por tipo de cocina"
            rows={data.by_kitchen_type}
            columns={[
              { key: 'label', label: 'Cocina' },
              { key: 'count', label: 'Cant.', num: true },
              { key: 'billed', label: 'Ingresos', num: true, render: (r) => money(r.billed) }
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
            title="Solicitudes por estado (registradas en el periodo)"
            rows={Object.entries(data.requests.by_status).filter(([, n]) => n > 0).map(([status, count]) => ({ code: status, status, count }))}
            columns={[
              { key: 'status', label: 'Estado', render: (r) => statusLabel(r.status) },
              { key: 'count', label: 'Cant.', num: true }
            ]}
          />
          <Table
            title="Servicios finalizados por día"
            rows={data.series}
            columns={[
              { key: 'day', label: 'Día', render: (r) => formatDayShort(r.day) },
              { key: 'count', label: 'Cant.', num: true },
              { key: 'billed', label: 'Ingresos', num: true, render: (r) => money(r.billed) },
              { key: 'profit', label: 'Utilidad', num: true, render: (r) => money(r.profit) }
            ]}
          />
        </div>
      )}
    </div>
  );
};

export default HomeServiceReports;
