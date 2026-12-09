import { useState } from 'react';
import { specialPriceManualService } from '../../../services/specialPriceAdjustmentService';
import { formatDateTime } from '../../../utils/customerProfile';
import { UiButton } from '../../ui/UiButton';
import { GROUP_SIZES, MAX_GROUP, MIN_GROUP, count } from './manualAdjustUtils';
import { LayersIcon, HistoryIcon } from './ManualAdjustIcons';

const SCOPE_OPTIONS = [
  { value: 'TODOS', label: 'Todos los clientes activos', key: 'todos' },
  { value: 'CON_PRECIO', label: 'Solo clientes con precio especial', key: 'con_precio' }
];

const SORT_OPTIONS = [
  { value: 'NOMBRE', label: 'Nombre (A → Z)' },
  { value: 'DIRECCION', label: 'Distrito y dirección' },
  { value: 'REGISTRO', label: 'Fecha de registro (más antiguos primero)' }
];

/**
 * Inicio de un proceso de ajuste manual: tamaño del grupo, qué clientes entran
 * y en qué orden. Muestra también los procesos cerrados recientes.
 */
export const ManualAdjustStart = ({ available, recent = [], onStarted }) => {
  const [name, setName] = useState('');
  const [size, setSize] = useState(500);
  const [custom, setCustom] = useState('');
  const [useCustom, setUseCustom] = useState(false);
  const [scope, setScope] = useState('TODOS');
  const [sort, setSort] = useState('NOMBRE');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const groupSize = useCustom ? parseInt(custom, 10) : size;
  const validSize = Number.isInteger(groupSize) && groupSize >= MIN_GROUP && groupSize <= MAX_GROUP;
  const total = available ? available[SCOPE_OPTIONS.find((o) => o.value === scope).key] : 0;
  const groups = validSize && total > 0 ? Math.ceil(total / groupSize) : 0;

  const handleStart = async () => {
    setSaving(true);
    setError(null);
    try {
      const response = await specialPriceManualService.start({ name, group_size: groupSize, scope, sort_order: sort });
      onStarted(response.data, response.message);
    } catch (err) {
      setError(err.message || 'No se pudo iniciar el proceso');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`spm-start ${recent.length === 0 ? 'spm-start--single' : ''}`}>
      <section className="spm-start__card">
        <header className="spm-start__head">
          <span className="spm-start__icon"><LayersIcon /></span>
          <div>
            <h3>Inicia un proceso de ajuste por grupos</h3>
            <p>Organiza la cartera en grupos (lotes) y avanza a tu ritmo: el sistema recuerda quién ya fue actualizado y quién sigue pendiente.</p>
          </div>
        </header>

        {error && <div className="sa-message sa-message--error">{error}</div>}

        <div className="spm-start__grid">
          <label className="spm-field spm-field--wide">
            <span className="spm-field__label">Nombre del proceso (opcional)</span>
            <input
              className="spm-input"
              maxLength={120}
              placeholder="Ej.: Alza de precios diciembre 2026"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>

          <div className="spm-field spm-field--wide">
            <span className="spm-field__label">Tamaño del grupo (lote)</span>
            <div className="spm-chips" role="radiogroup" aria-label="Tamaño del grupo">
              {GROUP_SIZES.map((option) => (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={!useCustom && size === option}
                  className={`spm-chip ${!useCustom && size === option ? 'is-active' : ''}`}
                  onClick={() => { setUseCustom(false); setSize(option); }}
                >
                  {count(option)} clientes
                </button>
              ))}
              <button
                type="button"
                role="radio"
                aria-checked={useCustom}
                className={`spm-chip ${useCustom ? 'is-active' : ''}`}
                onClick={() => setUseCustom(true)}
              >
                Personalizado
              </button>
              {useCustom && (
                <input
                  className="spm-input spm-input--small"
                  type="number"
                  min={MIN_GROUP}
                  max={MAX_GROUP}
                  autoFocus
                  placeholder="Ej.: 250"
                  value={custom}
                  onChange={(e) => setCustom(e.target.value)}
                  aria-label="Cantidad personalizada de clientes por grupo"
                />
              )}
            </div>
            {useCustom && !validSize && (
              <span className="spm-field__hint spm-field__hint--error">Entre {MIN_GROUP} y {count(MAX_GROUP)} clientes por grupo.</span>
            )}
          </div>

          <label className="spm-field">
            <span className="spm-field__label">Clientes incluidos</span>
            <select className="spm-select" value={scope} onChange={(e) => setScope(e.target.value)}>
              {SCOPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}{available ? ` (${count(available[option.key])})` : ''}
                </option>
              ))}
            </select>
          </label>

          <label className="spm-field">
            <span className="spm-field__label">Orden de los clientes</span>
            <select className="spm-select" value={sort} onChange={(e) => setSort(e.target.value)}>
              {SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
        </div>

        <div className="spm-start__preview">
          <span>
            {groups > 0 ? (
              <>Se organizarán <strong>{count(total)}</strong> clientes en <strong>{count(groups)}</strong> grupo{groups === 1 ? '' : 's'} de hasta <strong>{count(groupSize)}</strong>. Grupo 1: clientes del 1 al {count(Math.min(groupSize, total))}.</>
            ) : total === 0 && available ? (
              'No hay clientes para incluir con esta opción.'
            ) : (
              'Elige el tamaño del grupo para ver cómo se organizarán los clientes.'
            )}
          </span>
          <span className="spm-start__note">Los clientes nuevos se suman al final automáticamente. Puedes cambiar el tamaño del grupo cuando quieras sin perder el avance.</span>
        </div>

        <div className="spm-start__actions">
          <UiButton icon="check" onClick={handleStart} loading={saving} disabled={!validSize || groups === 0}>
            Iniciar proceso
          </UiButton>
        </div>
      </section>

      {recent.length > 0 && (
        <section className="spm-start__recent">
          <h4><HistoryIcon /> Procesos anteriores</h4>
          <ul>
            {recent.map((item) => (
              <li key={item.id}>
                <strong>{item.name}</strong>
                <span>
                  {formatDateTime(item.created_at)} → {formatDateTime(item.finished_at)}
                  {item.finished_by_name ? ` · cerrado por ${item.finished_by_name}` : ''}
                </span>
                <span>
                  {count(item.final_updated)} de {count(item.final_total)} clientes actualizados · {count(item.prices_changed)} precio(s) modificados
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
