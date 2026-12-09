import { useEffect, useState } from 'react';
import { SpecialPriceBulkAdjust } from './SpecialPriceBulkAdjust';
import { SpecialPriceManualAdjust } from './manual-adjust/SpecialPriceManualAdjust';
import { DatabaseIcon, PencilIcon, TagIcon } from './manual-adjust/ManualAdjustIcons';
import { UiIcon } from '../ui/UiIcon';
import '../../styles/components/specialPriceManualAdjust.css';

// ============================================================
// AJUSTE DE PRECIOS ESPECIALES (solo Gerencia)
// Reúne las dos herramientas sin reemplazar ninguna:
//  - Ajuste Masivo (General): sube/baja S/ o % a muchos clientes a la vez.
//  - Ajuste Manual por Cliente: edita precio por precio, por grupos (lotes).
// ============================================================

const MODE_KEY = 'alo:special-price-adjust-mode';

const MODES = [
  {
    id: 'masivo',
    title: 'Ajuste Masivo (General)',
    text: 'Incrementa o disminuye a varios clientes',
    icon: <DatabaseIcon />,
    info: 'Sube o baja en S/ o % los precios especiales ya configurados, con vista previa, confirmación y reversión.'
  },
  {
    id: 'manual',
    title: 'Ajuste Manual por Cliente',
    text: 'Modifica el precio especial de cada cliente y producto',
    icon: <PencilIcon />,
    info: 'Edita los precios por grupos. Puedes trabajar por lotes (ej. 500 clientes) y continuar luego con los pendientes.'
  }
];

const readMode = () => {
  try {
    return localStorage.getItem(MODE_KEY) === 'masivo' ? 'masivo' : 'manual';
  } catch {
    return 'manual';
  }
};

export const SpecialPriceAdjustModule = ({ initialCustomerId = null, onClose }) => {
  // Si se abrió desde la ficha de un cliente, va directo al ajuste masivo de ese cliente
  const [mode, setMode] = useState(() => (initialCustomerId ? 'masivo' : readMode()));

  useEffect(() => {
    if (initialCustomerId) setMode('masivo');
  }, [initialCustomerId]);

  const choose = (next) => {
    setMode(next);
    try { localStorage.setItem(MODE_KEY, next); } catch { /* sin almacenamiento */ }
  };

  const current = MODES.find((m) => m.id === mode);

  return (
    <div className="spa">
      <section className="spa-card">
        <header className="spa-card__header">
          <span className="spa-card__icon"><TagIcon /></span>
          <h2>Ajuste de Precios Especiales</h2>
          {onClose && (
            <button type="button" className="spa-card__close" onClick={onClose} aria-label="Cerrar">
              <UiIcon name="close" size={20} strokeWidth={2.6} />
            </button>
          )}
        </header>

        <div className="spa-modes" role="tablist" aria-label="Tipo de ajuste">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={mode === m.id}
              className={`spa-mode ${mode === m.id ? 'is-active' : ''}`}
              onClick={() => choose(m.id)}
            >
              <span className="spa-mode__icon">{m.icon}</span>
              <span className="spa-mode__text">
                <strong>{m.title}</strong>
                <span>{m.text}</span>
              </span>
            </button>
          ))}
          <div className="spa-info">
            <span className="spa-info__icon"><UiIcon name="infoOutline" size={22} /></span>
            <p>{current.info}</p>
          </div>
        </div>

        {mode === 'manual' && (
          <div className="spa-card__body">
            <SpecialPriceManualAdjust />
          </div>
        )}
      </section>

      {mode === 'masivo' && (
        <SpecialPriceBulkAdjust embedded initialCustomerId={initialCustomerId} onClose={onClose} />
      )}
    </div>
  );
};
