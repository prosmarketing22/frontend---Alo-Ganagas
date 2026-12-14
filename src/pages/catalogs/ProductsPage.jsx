import { useState, useEffect, useCallback } from 'react';
import { useProductApi } from '../../hooks/useApi/useProductApi';
import { useWarehouseApi } from '../../hooks/useApi/useWarehouseApi';
import { useProductCatalog, useProductFavorites } from '../../hooks/useProductCatalog';
import { useAuth } from '../../features/auth/useAuth';
import { productService } from '../../services/productService';
import { ProductForm } from '../../components/products/ProductForm';
import { StockSummaryCards } from '../../components/products/StockSummaryCards';
import { StockByWarehouseModal } from '../../components/products/StockByWarehouseModal';
import { WarehouseStockCards } from '../../components/products/WarehouseStockCards';
import { WarehouseStockTable } from '../../components/products/WarehouseStockTable';
import { ProductCatalog } from '../../components/products/catalog/ProductCatalog';
import { ProductDetailModal } from '../../components/products/catalog/ProductDetailModal';
import { LowStockModal } from '../../components/products/catalog/LowStockModal';
import { ModalConfirmacion } from '../../components/common/ModalConfirmacion';
import { AlertToast } from '../../components/common/AlertToast';
import { UiIcon } from '../../components/ui';
import '../../styles/components/products.css';
import '../../styles/components/productCatalog.css';

const VIEW_STORAGE_KEY = 'products-view-mode';

const readViewMode = () => {
  try {
    return localStorage.getItem(VIEW_STORAGE_KEY) === 'stock' ? 'stock' : 'catalog';
  } catch {
    return 'catalog';
  }
};

const CheckIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

/**
 * Gestión de Productos.
 * - Gerencia: registra, edita, activa/desactiva y elimina productos.
 * - Base / Recepción: consulta el mismo catálogo (fotos, categorías, precios y stock) en solo lectura.
 * El backend también limita la escritura a GERENTE (routes/productRoutes.js).
 */
export const ProductsPage = () => {
  const { user, getUserRole } = useAuth();
  const userRole = getUserRole();
  const canManage = userRole === 'GERENTE';
  const isReadOnly = !canManage;

  const { loading: saving, createProduct, updateProduct, deleteProduct } = useProductApi();
  const { data: warehouses, fetchWarehouses } = useWarehouseApi();

  const [viewMode, setViewMode] = useState(readViewMode);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [stockSummary, setStockSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [stockModalProduct, setStockModalProduct] = useState(null);
  const [selectedWarehouseId, setSelectedWarehouseId] = useState('global');
  const [refreshKey, setRefreshKey] = useState(0);
  const [detailId, setDetailId] = useState(null);
  const [lowStockOpen, setLowStockOpen] = useState(false);
  const [confirm, setConfirm] = useState(null); // { action: 'deactivate'|'delete', product }
  const [actionBusy, setActionBusy] = useState(false);
  const [toast, setToast] = useState(null);

  // Resumen de stock (tarjetas superiores): sin estado de carga en los refrescos para que no parpadee
  const loadStockSummary = useCallback(async () => {
    try {
      const response = await productService.getStockSummary();
      setStockSummary(response.data || []);
    } catch (err) {
      console.error('Error al cargar resumen de stock:', err);
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  // Otro usuario (Gerencia) cambió el catálogo: también se refrescan el resumen y el stock por almacén
  const handleRemoteChange = useCallback(() => {
    setRefreshKey((prev) => prev + 1);
  }, []);

  const { products, loading, error, lastUpdated, refresh } = useProductCatalog({ onRemoteChange: handleRemoteChange });
  const { favorites, toggleFavorite } = useProductFavorites(user?.id);

  useEffect(() => {
    fetchWarehouses({ status: 'active' });
  }, [fetchWarehouses]);

  // Cada vez que el catálogo se actualiza (inicio, aviso en vivo o consulta periódica)
  useEffect(() => {
    loadStockSummary();
  }, [lastUpdated, loadStockSummary]);

  const detailProduct = detailId ? products.find((p) => p.id === detailId) || null : null;

  // Si el producto abierto se eliminó (aquí o desde otro equipo), se cierra su detalle
  useEffect(() => {
    if (detailId && !loading && !detailProduct) setDetailId(null);
  }, [detailId, detailProduct, loading]);

  const showToast = (type, title, message) => setToast({ type, title, errors: message ? [message] : [] });

  const afterChange = async () => {
    await refresh({ silent: true });
    setRefreshKey((prev) => prev + 1);
  };

  const changeViewMode = (mode) => {
    setViewMode(mode);
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, mode);
    } catch {
      /* sin almacenamiento: la vista elegida dura mientras la página esté abierta */
    }
  };

  const handleOpenModal = () => {
    setSelectedProduct(null);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedProduct(null);
  };

  const handleEdit = (product) => {
    if (!canManage) return;
    setDetailId(null);
    setSelectedProduct(product);
    setIsModalOpen(true);
  };

  const handleSubmit = async (formData) => {
    if (!canManage) return;
    try {
      if (selectedProduct) {
        await updateProduct(selectedProduct.id, formData);
      } else {
        await createProduct(formData);
      }
      const wasEditing = Boolean(selectedProduct);
      handleCloseModal();
      await afterChange();
      showToast('success', wasEditing ? 'Producto actualizado' : 'Producto registrado');
    } catch (err) {
      console.error('Error al guardar producto:', err);
      showToast('error', 'No se pudo guardar el producto', err.message);
    }
  };

  const requestDelete = (productOrId) => {
    if (!canManage) return;
    const product = typeof productOrId === 'object' ? productOrId : products.find((p) => p.id === productOrId);
    if (product) setConfirm({ action: 'delete', product });
  };

  const handleToggleStatus = async (product) => {
    if (!canManage) return;
    if (product.status === 'active') {
      setConfirm({ action: 'deactivate', product });
      return;
    }
    await runStatusChange(product, 'active');
  };

  const runStatusChange = async (product, status) => {
    setActionBusy(true);
    try {
      await productService.setStatus(product.id, status);
      await afterChange();
      showToast('success', status === 'active' ? 'Producto activado' : 'Producto desactivado', product.name);
    } catch (err) {
      showToast('error', 'No se pudo cambiar el estado', err.message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirm = async () => {
    if (!confirm) return;
    const { action, product } = confirm;
    if (action === 'deactivate') {
      await runStatusChange(product, 'inactive');
      setConfirm(null);
      return;
    }
    setActionBusy(true);
    try {
      await deleteProduct(product.id);
      setConfirm(null);
      setDetailId(null);
      await afterChange();
      showToast('success', 'Producto eliminado', product.name);
    } catch (err) {
      showToast('error', 'No se pudo eliminar el producto', err.message);
    } finally {
      setActionBusy(false);
    }
  };

  const openDetails = (product) => {
    setLowStockOpen(false);
    setDetailId(product.id);
  };

  const getSelectedWarehouseName = () => {
    if (selectedWarehouseId === 'global') return 'Stock Global';
    const warehouse = warehouses.find((w) => w.id === selectedWarehouseId);
    return warehouse?.name || '';
  };

  return (
    <div className="products-page">
      <div className="products-container">
        <header className="pcat-head">
          <h1 className="pcat-head__title">
            <span className="pcat-head__emoji" aria-hidden="true">📦</span>
            Gestión de Productos
            {isReadOnly && (
              <span className="pcat-readonly">
                <UiIcon name="lock" size={13} strokeWidth={2.4} />
                Solo lectura
              </span>
            )}
          </h1>
          <div className="pcat-roles" role="note">
            <span className="pcat-roles__icon"><UiIcon name="info" size={28} /></span>
            <ul className="pcat-roles__list">
              <li className={`is-manager ${canManage ? 'is-current' : ''}`}>
                <CheckIcon />
                <span><strong>Gerencia:</strong> puede registrar, editar y gestionar productos.</span>
              </li>
              <li className={`is-base ${isReadOnly ? 'is-current' : ''}`}>
                <CheckIcon />
                <span><strong>Base / Recepción:</strong> solo visualiza (solo lectura).</span>
              </li>
            </ul>
          </div>
        </header>

        <div className="pcat-views">
          <div className="pcat-views__tabs" role="tablist" aria-label="Vista de productos">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'stock'}
              className={`pcat-views__tab ${viewMode === 'stock' ? 'is-active' : ''}`}
              onClick={() => changeViewMode('stock')}
            >
              <UiIcon name="warehouse" size={20} />
              Stock por Almacén
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'catalog'}
              className={`pcat-views__tab ${viewMode === 'catalog' ? 'is-active' : ''}`}
              onClick={() => changeViewMode('catalog')}
            >
              <UiIcon name="cart" size={20} />
              Catálogo de Productos
            </button>
          </div>
          {canManage && (
            <button type="button" onClick={handleOpenModal} className="products-btn products-btn--primary">
              <UiIcon name="plus" size={16} strokeWidth={2.4} />
              Nuevo Producto
            </button>
          )}
        </div>

        {viewMode === 'stock' ? (
          <>
            <WarehouseStockCards
              warehouses={warehouses}
              selectedWarehouseId={selectedWarehouseId}
              onSelectWarehouse={setSelectedWarehouseId}
              refreshKey={refreshKey}
            />

            <WarehouseStockTable
              warehouseId={selectedWarehouseId}
              warehouseName={getSelectedWarehouseName()}
              isGlobal={selectedWarehouseId === 'global'}
              refreshKey={refreshKey}
            />
          </>
        ) : (
          <>
            <StockSummaryCards
              summary={stockSummary}
              loading={summaryLoading}
              warehouseCount={warehouses.length}
              onViewLowStock={() => setLowStockOpen(true)}
            />

            <ProductCatalog
              products={products}
              loading={loading}
              error={error}
              lastUpdated={lastUpdated}
              onRefresh={refresh}
              canManage={canManage}
              defaultStatus={canManage ? 'all' : 'active'}
              favorites={favorites}
              onToggleFavorite={toggleFavorite}
              onViewDetails={openDetails}
              onEdit={handleEdit}
              onDelete={requestDelete}
              onViewStock={setStockModalProduct}
            />
          </>
        )}

        {canManage && isModalOpen && (
          <div className="products-modal-overlay">
            <div className="products-modal">
              <div className="products-modal-header">
                <h2 className="products-modal-title">
                  {selectedProduct ? 'Editar Producto' : 'Nuevo Producto'}
                </h2>
              </div>
              <div className="products-modal-body">
                <ProductForm
                  initialData={selectedProduct}
                  onSubmit={handleSubmit}
                  onCancel={handleCloseModal}
                  loading={saving}
                />
              </div>
            </div>
          </div>
        )}

        {detailProduct && (
          <ProductDetailModal
            product={detailProduct}
            canManage={canManage}
            busy={actionBusy}
            onClose={() => setDetailId(null)}
            onEdit={handleEdit}
            onToggleStatus={handleToggleStatus}
            onDelete={requestDelete}
          />
        )}

        <LowStockModal
          open={lowStockOpen}
          products={products}
          onClose={() => setLowStockOpen(false)}
          onViewDetails={openDetails}
        />

        {stockModalProduct && (
          <StockByWarehouseModal
            product={stockModalProduct}
            onClose={() => setStockModalProduct(null)}
          />
        )}

        <ModalConfirmacion
          isOpen={Boolean(confirm)}
          onClose={() => !actionBusy && setConfirm(null)}
          onConfirm={handleConfirm}
          loading={actionBusy}
          type={confirm?.action === 'delete' ? 'danger' : 'warning'}
          title={confirm?.action === 'delete' ? '¿Eliminar producto?' : '¿Desactivar producto?'}
          confirmText={confirm?.action === 'delete' ? 'Sí, eliminar' : 'Sí, desactivar'}
        >
          {confirm?.action === 'delete' ? (
            <p>
              Se eliminará <strong>{confirm?.product?.name}</strong> ({confirm?.product?.code}). Dejará de mostrarse en el
              catálogo, el stock y los reportes.
            </p>
          ) : (
            <p>
              <strong>{confirm?.product?.name}</strong> quedará inactivo y no se podrá elegir en nuevas ventas.
              Puedes volver a activarlo cuando quieras.
            </p>
          )}
        </ModalConfirmacion>

        {toast && (
          <AlertToast
            isOpen
            type={toast.type}
            title={toast.title}
            errors={toast.errors}
            duration={toast.type === 'success' ? 3000 : 6000}
            onClose={() => setToast(null)}
          />
        )}
      </div>
    </div>
  );
};
