import '../../styles/components/catalogs.css';

const formatMoney = (value) => `S/ ${(Number(value) || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const TablaProveedores = ({ data, onEdit, onDelete, loading, payables = null, onViewPurchases = null }) => {
  if (loading) {
    return (
      <div className="catalog-loading">
        <div className="catalog-loading-spinner"></div>
        <p>Cargando proveedores...</p>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="catalog-empty">
        <div className="catalog-empty-icon">📦</div>
        <p className="catalog-empty-text">No hay proveedores registrados</p>
        <p>Comienza agregando un nuevo proveedor</p>
      </div>
    );
  }

  return (
    <div className="catalog-table-container">
      <table className="catalog-table">
        <thead>
          <tr>
            <th>RUC</th>
            <th>Razon Social</th>
            <th>Nombre Comercial</th>
            <th>Telefono</th>
            <th>Email</th>
            <th>Estado</th>
            {payables && <th>Por pagar</th>}
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {data.map((supplier) => (
            <tr key={supplier.id}>
              <td>{supplier.ruc}</td>
              <td>{supplier.business_name}</td>
              <td>{supplier.trade_name || '-'}</td>
              <td>{supplier.phone || '-'}</td>
              <td>{supplier.email || '-'}</td>
              <td>
                <span
                  className={`catalog-badge ${
                    supplier.is_active
                      ? 'catalog-badge-active'
                      : 'catalog-badge-inactive'
                  }`}
                >
                  {supplier.is_active ? 'Activo' : 'Inactivo'}
                </span>
              </td>
              {payables && (
                <td>
                  {payables[supplier.id] ? (
                    <div className="catalog-payable">
                      <strong className="catalog-payable__amount">{formatMoney(payables[supplier.id].balance)}</strong>
                      {payables[supplier.id].overdue_amount > 0 ? (
                        <small className="catalog-payable__overdue">Vencido {formatMoney(payables[supplier.id].overdue_amount)}</small>
                      ) : (
                        <small>{payables[supplier.id].pending_count} compra{payables[supplier.id].pending_count === 1 ? '' : 's'}</small>
                      )}
                    </div>
                  ) : (
                    <span className="catalog-payable__none">Sin deuda</span>
                  )}
                </td>
              )}
              <td>
                <div className="catalog-table-actions">
                  {onViewPurchases && (
                    <button
                      className="catalog-btn-icon"
                      onClick={() => onViewPurchases(supplier)}
                      title="Ver compras y pagos"
                    >
                      🧾
                    </button>
                  )}
                  <button
                    className="catalog-btn-icon"
                    onClick={() => onEdit(supplier)}
                    title="Editar"
                  >
                    ✏️
                  </button>
                  <button
                    className="catalog-btn-icon"
                    onClick={() => onDelete(supplier.id)}
                    title="Eliminar"
                  >
                    🗑️
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
