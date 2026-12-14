import { useState, useRef, useEffect } from 'react';
import '../../styles/components/combobox.css';

const categoriasLabels = {
  'BALON_GAS': 'Balones de Gas',
  'BIDON_AGUA': 'Bidones de Agua',
  'ACCESORIO': 'Accesorios',
  'LIMPIEZA_HOGAR': 'Limpieza del Hogar',
  'OTROS': 'Otros'
};

const ordenCategorias = ['BALON_GAS', 'BIDON_AGUA', 'ACCESORIO', 'LIMPIEZA_HOGAR', 'OTROS'];

const BoxIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
    <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
    <line x1="12" y1="22.08" x2="12" y2="12" />
  </svg>
);

const CloseIcon = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

/**
 * Selector de productos con búsqueda, agrupado por categoría.
 *
 * @param {Array}   productos  Lista de productos ({ id, code, name, brand_name, product_type })
 * @param {*}       value      id seleccionado, o arreglo de ids cuando `multiple`
 * @param {Function} onChange  Recibe el id (o el arreglo de ids cuando `multiple`)
 * @param {boolean} multiple   Permite seleccionar varios productos
 * @param {'md'|'sm'} size     Tamaño del control ('sm' para barras de filtros)
 * @param {'none'|'box'} icon  Ícono a la izquierda del control
 */
export const ComboBoxProducto = ({
  productos = [],
  value,
  onChange,
  placeholder = 'Buscar producto...',
  disabled = false,
  multiple = false,
  size = 'md',
  icon = 'none',
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  const selectedIds = multiple ? (Array.isArray(value) ? value : []) : [];
  const productosSeleccionados = multiple
    ? selectedIds.map(id => productos.find(p => p.id === id)).filter(Boolean)
    : [];
  const productoSeleccionado = multiple ? null : productos.find(p => p.id === value);
  const hasValue = multiple ? selectedIds.length > 0 : Boolean(value);

  // Filtrar productos por término de búsqueda
  const productosFiltrados = productos.filter(p => {
    const term = searchTerm.toLowerCase();
    return (
      p.name.toLowerCase().includes(term) ||
      p.code.toLowerCase().includes(term) ||
      (p.brand_name && p.brand_name.toLowerCase().includes(term)) ||
      (categoriasLabels[p.product_type] && categoriasLabels[p.product_type].toLowerCase().includes(term))
    );
  });

  // Agrupar productos filtrados por categoría
  const productosAgrupados = productosFiltrados.reduce((acc, producto) => {
    const tipo = producto.product_type || 'OTROS';
    if (!acc[tipo]) {
      acc[tipo] = [];
    }
    acc[tipo].push(producto);
    return acc;
  }, {});

  // Ordenar categorías
  const categoriasOrdenadas = Object.keys(productosAgrupados).sort((a, b) => {
    const indexA = ordenCategorias.indexOf(a);
    const indexB = ordenCategorias.indexOf(b);
    if (indexA === -1 && indexB === -1) return a.localeCompare(b);
    if (indexA === -1) return 1;
    if (indexB === -1) return -1;
    return indexA - indexB;
  });

  // Lista plana para navegación con teclado
  const listaPlana = categoriasOrdenadas.flatMap(cat => productosAgrupados[cat]);

  // Cerrar dropdown al hacer click fuera
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
        if (multiple || !value) {
          setSearchTerm('');
        }
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [value, multiple]);

  // Scroll al elemento destacado
  useEffect(() => {
    if (highlightedIndex >= 0 && listRef.current) {
      const highlightedElement = listRef.current.querySelector(`[data-index="${highlightedIndex}"]`);
      if (highlightedElement) {
        highlightedElement.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [highlightedIndex]);

  const handleInputChange = (e) => {
    setSearchTerm(e.target.value);
    setIsOpen(true);
    setHighlightedIndex(-1);
    if (!multiple && value) {
      onChange(null);
    }
  };

  const handleInputFocus = () => {
    setIsOpen(true);
    if (productoSeleccionado) {
      setSearchTerm('');
    }
  };

  const toggleMultiple = (producto) => {
    const next = selectedIds.includes(producto.id)
      ? selectedIds.filter(id => id !== producto.id)
      : [...selectedIds, producto.id];
    onChange(next);
    inputRef.current?.focus();
  };

  const handleSelect = (producto) => {
    if (multiple) {
      toggleMultiple(producto);
      return;
    }
    onChange(producto.id);
    setSearchTerm(producto.name);
    setIsOpen(false);
    setHighlightedIndex(-1);
  };

  const handleKeyDown = (e) => {
    if (multiple && e.key === 'Backspace' && !searchTerm && selectedIds.length > 0) {
      onChange(selectedIds.slice(0, -1));
      return;
    }

    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter') {
        setIsOpen(true);
        e.preventDefault();
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex(prev =>
          prev < listaPlana.length - 1 ? prev + 1 : prev
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex(prev => prev > 0 ? prev - 1 : 0);
        break;
      case 'Enter':
        e.preventDefault();
        if (highlightedIndex >= 0 && listaPlana[highlightedIndex]) {
          handleSelect(listaPlana[highlightedIndex]);
        }
        break;
      case 'Escape':
        setIsOpen(false);
        setHighlightedIndex(-1);
        break;
      default:
        break;
    }
  };

  const handleClear = () => {
    onChange(multiple ? [] : null);
    setSearchTerm('');
    setIsOpen(false);
    inputRef.current?.focus();
  };

  const removeSelected = (id, event) => {
    event.stopPropagation();
    onChange(selectedIds.filter(selectedId => selectedId !== id));
  };

  const getInputValue = () => {
    if (multiple || isOpen) return searchTerm;
    return productoSeleccionado ? `${productoSeleccionado.code} - ${productoSeleccionado.name}` : searchTerm;
  };

  // En modo múltiple se muestra el primer producto como chip y un contador con el resto
  const visibleChips = productosSeleccionados.slice(0, 1);
  const hiddenCount = productosSeleccionados.length - visibleChips.length;

  const rootClass = [
    'combobox-producto',
    `combobox-producto--${size}`,
    multiple ? 'combobox-producto--multiple' : '',
    icon !== 'none' ? 'combobox-producto--with-icon' : '',
    hasValue ? 'combobox-producto--has-value' : '',
    isOpen ? 'combobox-producto--open' : '',
    className
  ].filter(Boolean).join(' ');

  // Calcular índice global para cada producto
  let globalIndex = 0;

  return (
    <div className={rootClass} ref={containerRef}>
      <div
        className="combobox-producto__input-wrapper"
        onClick={() => { if (!disabled) inputRef.current?.focus(); }}
      >
        {icon === 'box' && (
          <span className="combobox-producto__icon"><BoxIcon /></span>
        )}

        {multiple && visibleChips.map(producto => (
          <span key={producto.id} className="combobox-producto__chip" title={producto.name}>
            <span className="combobox-producto__chip-text">{producto.name}</span>
            <button
              type="button"
              className="combobox-producto__chip-remove"
              onClick={(e) => removeSelected(producto.id, e)}
              tabIndex={-1}
              aria-label={`Quitar ${producto.name}`}
            >
              <CloseIcon size={11} />
            </button>
          </span>
        ))}
        {multiple && hiddenCount > 0 && (
          <span
            className="combobox-producto__chip combobox-producto__chip--count"
            title={productosSeleccionados.slice(1).map(p => p.name).join(', ')}
          >
            +{hiddenCount}
          </span>
        )}

        <input
          ref={inputRef}
          type="text"
          value={getInputValue()}
          onChange={handleInputChange}
          onFocus={handleInputFocus}
          onKeyDown={handleKeyDown}
          placeholder={multiple && hasValue ? '' : placeholder}
          className="combobox-producto__input"
          disabled={disabled}
          autoComplete="off"
        />
        {hasValue && (
          <button
            type="button"
            onClick={handleClear}
            className="combobox-producto__clear"
            tabIndex={-1}
            title={multiple ? 'Quitar todos' : 'Limpiar selección'}
          >
            <CloseIcon />
          </button>
        )}
        <span className="combobox-producto__arrow">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </span>
      </div>

      {isOpen && (
        <div className="combobox-producto__dropdown" ref={listRef}>
          {multiple && (
            <div className="combobox-producto__dropdown-header">
              <span>
                {selectedIds.length > 0
                  ? `${selectedIds.length} seleccionado${selectedIds.length !== 1 ? 's' : ''}`
                  : 'Selecciona uno o varios productos'}
              </span>
              {selectedIds.length > 0 && (
                <button type="button" className="combobox-producto__clear-all" onClick={handleClear}>
                  Limpiar
                </button>
              )}
            </div>
          )}
          {productosFiltrados.length === 0 ? (
            <div className="combobox-producto__empty">
              No se encontraron productos
            </div>
          ) : (
            categoriasOrdenadas.map(categoria => {
              const productosCategoria = productosAgrupados[categoria];
              return (
                <div key={categoria} className="combobox-producto__group">
                  <div className="combobox-producto__group-header">
                    {categoriasLabels[categoria] || categoria}
                  </div>
                  {productosCategoria.map(producto => {
                    const currentIndex = globalIndex++;
                    const isHighlighted = currentIndex === highlightedIndex;
                    const isSelected = multiple ? selectedIds.includes(producto.id) : producto.id === value;
                    return (
                      <div
                        key={producto.id}
                        data-index={currentIndex}
                        className={[
                          'combobox-producto__option',
                          isHighlighted ? 'combobox-producto__option--highlighted' : '',
                          isSelected ? 'combobox-producto__option--selected' : ''
                        ].filter(Boolean).join(' ')}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => handleSelect(producto)}
                        onMouseEnter={() => setHighlightedIndex(currentIndex)}
                        role="option"
                        aria-selected={isSelected}
                      >
                        {multiple && (
                          <span className="combobox-producto__check" aria-hidden="true">
                            {isSelected && (
                              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="20 6 9 17 4 12" />
                              </svg>
                            )}
                          </span>
                        )}
                        <span className="combobox-producto__option-code">{producto.code}</span>
                        <span className="combobox-producto__option-name">{producto.name}</span>
                        {producto.brand_name && (
                          <span className="combobox-producto__option-brand">{producto.brand_name}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
