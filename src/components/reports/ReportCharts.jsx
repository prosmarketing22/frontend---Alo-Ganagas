import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell
} from 'recharts';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { formatCurrency, formatNumber } from '../../utils/customerProfile';
import './reportCharts.css';

// ============================================================
// KIT DE GRÁFICOS (reportes y vista 360)
// Paleta categórica en orden fijo (validada para daltonismo sobre blanco)
// y colores de estado reservados (siempre con ícono + etiqueta).
// ============================================================

export const SERIES_COLORS = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#6250d6', '#008300', '#e34948'];

export const STATUS_COLORS = {
  good: '#0ca30c',
  warning: '#fab219',
  serious: '#ec835a',
  critical: '#d03b3b'
};

const INK = { primary: '#0b0b0b', secondary: '#52514e', muted: '#898781', grid: '#e1e0d9', axis: '#c3c2b7' };

const compactNumber = new Intl.NumberFormat('es-PE', { notation: 'compact', maximumFractionDigits: 1 });

export const formatMoneyCompact = (value) => `S/ ${compactNumber.format(value || 0)}`;

/** Etiqueta del periodo de una serie: día, semana o mes */
export const formatPeriodLabel = (period, granularity) => {
  const date = new Date(`${period}T00:00:00`);
  if (granularity === 'month') return format(date, 'MMM yyyy', { locale: es });
  if (granularity === 'week') return `Sem. ${format(date, 'd MMM', { locale: es })}`;
  return format(date, 'd MMM', { locale: es });
};

// ---------- Contenedores ----------

export const ChartCard = ({ title, subtitle, children, empty = false, emptyText = 'Sin datos en el periodo seleccionado', className = '', actions = null }) => (
  <section className={`rc-card ${className}`}>
    <header className="rc-card-head">
      <div>
        <h3 className="rc-card-title">{title}</h3>
        {subtitle && <p className="rc-card-subtitle">{subtitle}</p>}
      </div>
      {actions}
    </header>
    {empty ? <div className="rc-empty">📭 {emptyText}</div> : children}
  </section>
);

/** Tarjeta de indicador: etiqueta · valor · nota */
export const KpiCard = ({ label, value, hint, tone = 'neutral', icon }) => (
  <div className={`rc-kpi rc-kpi--${tone}`}>
    <span className="rc-kpi-label">
      {icon && <span className="rc-kpi-icon" aria-hidden="true">{icon}</span>}
      {label}
    </span>
    <span className="rc-kpi-value">{value}</span>
    {hint && <span className="rc-kpi-hint">{hint}</span>}
  </div>
);

export const Legend = ({ items }) => (
  <ul className="rc-legend">
    {items.map((item) => (
      <li key={item.key || item.label}>
        <span className="rc-legend-swatch" style={{ background: item.color }} />
        {item.label}
      </li>
    ))}
  </ul>
);

const TooltipBox = ({ title, rows }) => (
  <div className="rc-tooltip">
    {title && <div className="rc-tooltip-title">{title}</div>}
    {rows.map((row) => (
      <div key={row.label} className="rc-tooltip-row">
        {row.color && <span className="rc-legend-swatch" style={{ background: row.color }} />}
        <span className="rc-tooltip-label">{row.label}</span>
        <span className="rc-tooltip-value">{row.value}</span>
      </div>
    ))}
  </div>
);

// ---------- Barras por periodo (una sola escala) ----------

/**
 * @param {Array} data - [{ period, [key]: number }]
 * @param {Array} series - [{ key, label, color }]
 * @param {Function} formatValue - formato de los valores (montos o cantidades)
 * @param {Function} extraTooltip - filas adicionales del tooltip (p. ej. cantidad de pedidos)
 */
export const PeriodBarChart = ({ data, series, granularity, formatValue = formatCurrency, axisFormat = formatMoneyCompact, extraTooltip, height = 280 }) => {
  const rows = data.map((item) => ({ ...item, label: formatPeriodLabel(item.period, granularity) }));
  return (
    <>
      {series.length > 1 && <Legend items={series} />}
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke={INK.grid} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: INK.muted }} axisLine={{ stroke: INK.axis }} tickLine={false}
            interval="preserveStartEnd" minTickGap={12} />
          <YAxis tick={{ fontSize: 11, fill: INK.muted }} axisLine={false} tickLine={false} width={64}
            tickFormatter={axisFormat} allowDecimals={false} />
          <Tooltip
            cursor={{ fill: 'rgba(42, 120, 214, 0.06)' }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const item = payload[0].payload;
              return (
                <TooltipBox
                  title={item.label}
                  rows={[
                    ...series.map((s) => ({ label: s.label, value: formatValue(item[s.key]), color: s.color })),
                    ...(extraTooltip ? extraTooltip(item) : [])
                  ]}
                />
              );
            }}
          />
          {series.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={30} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </>
  );
};

// ---------- Dona (partes de un todo) ----------

/**
 * @param {Array} data - [{ key, label, value, color }]
 */
export const DonutChart = ({ data, formatValue = (v) => formatNumber(v), centerLabel, centerValue, height = 220 }) => {
  const total = data.reduce((sum, item) => sum + (item.value || 0), 0);
  const visible = data.filter((item) => item.value > 0);
  return (
    <div className="rc-donut">
      <div className="rc-donut-chart" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={visible} dataKey="value" nameKey="label" innerRadius="62%" outerRadius="92%"
              paddingAngle={visible.length > 1 ? 2 : 0} stroke="#ffffff" strokeWidth={2} isAnimationActive>
              {visible.map((item) => <Cell key={item.key || item.label} fill={item.color} />)}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const item = payload[0].payload;
                const share = total > 0 ? Math.round((item.value / total) * 1000) / 10 : 0;
                return <TooltipBox title={item.label} rows={[{ label: 'Valor', value: formatValue(item.value) }, { label: 'Participación', value: `${share}%` }]} />;
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        {(centerValue !== undefined) && (
          <div className="rc-donut-center">
            <span className="rc-donut-center-value">{centerValue}</span>
            {centerLabel && <span className="rc-donut-center-label">{centerLabel}</span>}
          </div>
        )}
      </div>
      <ul className="rc-donut-legend">
        {data.map((item) => (
          <li key={item.key || item.label}>
            <span className="rc-legend-swatch" style={{ background: item.color }} />
            <span className="rc-donut-legend-label">{item.icon ? `${item.icon} ` : ''}{item.label}</span>
            <span className="rc-donut-legend-value">{formatValue(item.value)}</span>
            <span className="rc-donut-legend-share">{total > 0 ? `${Math.round((item.value / total) * 100)}%` : '0%'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

// ---------- Ranking horizontal ----------

/**
 * @param {Array} data - [{ label, value, sub? }]
 */
export const RankingBars = ({ data, color = SERIES_COLORS[0], formatValue = formatCurrency, onSelect }) => {
  const max = Math.max(...data.map((item) => item.value), 0);
  return (
    <ol className="rc-ranking">
      {data.map((item, index) => (
        <li key={`${item.label}-${index}`} className={onSelect && item.id ? 'rc-ranking-item rc-ranking-item--link' : 'rc-ranking-item'}
          onClick={onSelect && item.id ? () => onSelect(item) : undefined}>
          <div className="rc-ranking-head">
            <span className="rc-ranking-label">
              <span className="rc-ranking-pos">{index + 1}</span>
              {item.label}
            </span>
            <span className="rc-ranking-value">{formatValue(item.value)}</span>
          </div>
          <div className="rc-ranking-track">
            <div className="rc-ranking-fill" style={{ width: `${max > 0 ? Math.max((item.value / max) * 100, 2) : 0}%`, background: color }} />
          </div>
          {item.sub && <span className="rc-ranking-sub">{item.sub}</span>}
        </li>
      ))}
    </ol>
  );
};

// ---------- Barras por categoría (vertical, una serie) ----------

export const CategoryBarChart = ({ data, color = SERIES_COLORS[0], formatValue = (v) => formatNumber(v), axisFormat = (v) => compactNumber.format(v), height = 240, valueLabel = 'Valor', tickInterval = 0 }) => (
  <ResponsiveContainer width="100%" height={height}>
    <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="18%">
      <CartesianGrid vertical={false} stroke={INK.grid} />
      <XAxis dataKey="label" tick={{ fontSize: 11, fill: INK.muted }} axisLine={{ stroke: INK.axis }} tickLine={false} interval={tickInterval} minTickGap={2} />
      <YAxis tick={{ fontSize: 11, fill: INK.muted }} axisLine={false} tickLine={false} width={48} tickFormatter={axisFormat} allowDecimals={false} />
      <Tooltip
        cursor={{ fill: 'rgba(42, 120, 214, 0.06)' }}
        content={({ active, payload }) => {
          if (!active || !payload?.length) return null;
          const item = payload[0].payload;
          return <TooltipBox title={item.tooltipTitle || item.label} rows={[{ label: valueLabel, value: formatValue(item.value), color }]} />;
        }}
      />
      <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]} maxBarSize={34} />
    </BarChart>
  </ResponsiveContainer>
);
