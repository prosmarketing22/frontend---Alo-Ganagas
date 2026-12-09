import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { specialPriceManualService } from '../../../services/specialPriceAdjustmentService';
import { useDebounce } from '../../../hooks/useDebounce';
import { formatDateTime } from '../../../utils/customerProfile';
import { UiIcon } from '../../ui/UiIcon';
import { UiButton } from '../../ui/UiButton';
import { UiModal } from '../../ui/UiModal';
import { TablePagination } from '../../ui/TablePagination';
import { ManualPriceTable } from './ManualPriceTable';
import { ManualAdjustStart } from './ManualAdjustStart';
import { ManualAdjustLists } from './ManualAdjustLists';
import { useManualDrafts } from './useManualDrafts';
import { useManualList } from './useManualList';
import { exportCustomers } from './manualAdjustExport';
import {
  GROUP_SIZES, MAX_GROUP, MIN_GROUP, PAGE_SIZES, chunk, count, formatPercent, groupRangeLabel, percentOf
} from './manualAdjustUtils';
import {
  CheckIcon, ChevronDownIcon, ClockIcon, FlagIcon, HistoryIcon, LayersIcon, ListIcon, SaveIcon, UsersIcon
} from './ManualAdjustIcons';
import '../../../styles/components/specialPriceBulkAdjust.css';
import '../../../styles/components/specialPriceManualAdjust.css';

// ============================================================
// AJUSTE MANUAL DE PRECIOS ESPECIALES POR GRUPOS (solo Gerencia)
// La cartera se trabaja por grupos (lotes) del tamaño que elija Gerencia.
// Un cliente pasa a "Actualizado" solo cuando el servidor confirma que sus
// precios se guardaron; el avance queda en la base de datos.
// ============================================================

const SAVE_BATCH = 100;

const ConfirmDialog = ({ open, title, icon = 'alert', children, actions, busy, onClose }) => (
  <UiModal open={open} onClose={onClose} title={title} icon={icon} size="sm" busy={busy} footer={actions} className="spm-confirm">
    <div className="spm-confirm__body">{children}</div>
  </UiModal>
);

export const SpecialPriceManualAdjust = () => {
  const [state, setState] = useState({ loading: true, error: null, data: null });
  const data = state.data;
  const campaign = data?.campaign || null;
  const campaignId = campaign?.id || null;
  const stats = data?.stats;
  const group = data?.group;
  const groups = useMemo(() => data?.groups || [], [data?.groups]);
  const products = useMemo(() => data?.products || [], [data?.products]);

  const drafts = useManualDrafts(campaignId);
  // Referencia a los borradores vigentes: los callbacks de la tabla no cambian en
  // cada tecla (así solo se vuelve a dibujar la fila que se edita)
  const draftsRef = useRef(drafts);
  draftsRef.current = drafts;
  const { setCell, discardMany, syncStatuses } = drafts;
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [filters, setFilters] = useState({ search: '', customer_type: '', product_id: '', status: '' });
  const debouncedSearch = useDebounce(filters.search, 350);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [refreshKey, setRefreshKey] = useState(0);
  const [rowErrors, setRowErrors] = useState({});
  const [savingIds, setSavingIds] = useState(() => new Set());
  const [listsTab, setListsTab] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [sizeChoice, setSizeChoice] = useState('500');
  const [customSize, setCustomSize] = useState('');
  const [exporting, setExporting] = useState(false);
  const menuRef = useRef(null);

  // ---------- Carga del proceso ----------
  const loadActive = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const response = await specialPriceManualService.getActive();
      setState({ loading: false, error: null, data: response.data });
    } catch (err) {
      setState((prev) => ({ ...prev, loading: false, error: err.message || 'No se pudo cargar el ajuste manual' }));
    }
  }, []);

  useEffect(() => { loadActive(); }, [loadActive]);

  const applyState = useCallback((next) => {
    if (next) setState((prev) => ({ ...prev, data: { ...prev.data, ...next } }));
  }, []);

  // Tamaño del grupo mostrado en el selector
  useEffect(() => {
    if (!campaign) return;
    const preset = GROUP_SIZES.includes(campaign.group_size);
    setSizeChoice(preset ? String(campaign.group_size) : 'custom');
    if (!preset) setCustomSize(String(campaign.group_size));
  }, [campaign?.group_size]); // eslint-disable-line react-hooks/exhaustive-deps

  // Al entrar a un grupo con avance, se muestran solo sus pendientes (retomar donde se quedó)
  const groupKey = campaign ? `${campaign.id}:${campaign.current_group}:${campaign.group_size}` : null;
  const lastGroupKey = useRef(null);
  useEffect(() => {
    if (!groupKey || !group || lastGroupKey.current === groupKey) return;
    lastGroupKey.current = groupKey;
    setFilters((prev) => ({ ...prev, status: group.updated > 0 && group.pending > 0 ? 'PENDIENTE' : '' }));
    setPage(1);
  }, [groupKey, group]);

  // Cerrar el menú "Ver listas" al hacer clic fuera
  useEffect(() => {
    if (!menuOpen) return undefined;
    const close = (event) => { if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menuOpen]);

  // ---------- Clientes del grupo actual ----------
  const rowParams = {
    group: campaign?.current_group,
    status: filters.status,
    customer_type: filters.customer_type,
    search: debouncedSearch,
    page,
    limit: pageSize
  };
  // Se espera a fijar el filtro del grupo antes de pedir sus clientes
  const listEnabled = Boolean(campaign) && lastGroupKey.current === groupKey;
  const list = useManualList('customers', campaignId, rowParams, refreshKey, listEnabled);

  useEffect(() => { syncStatuses(list.rows); }, [list.rows, syncStatuses]);

  const visibleProducts = useMemo(() => (filters.product_id
    ? products.filter((p) => String(p.id) === String(filters.product_id))
    : products), [products, filters.product_id]);

  const setFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    if (key !== 'product_id') setPage(1);
  };

  // ---------- Guardado ----------
  const performSave = useCallback(async (entries) => {
    const ids = entries.map((entry) => entry.customer_id);
    setSavingIds((prev) => new Set([...prev, ...ids]));
    setMessage(null);
    const okIds = [];
    const failed = {};
    let lastState = null;
    let requestError = null;
    try {
      for (const part of chunk(entries, SAVE_BATCH)) {
        const response = await specialPriceManualService.save(campaignId, part);
        lastState = response.data?.state || lastState;
        (response.data?.results || []).forEach((result) => {
          if (result.ok) okIds.push(result.customer_id);
          else if (result.customer_id) failed[result.customer_id] = result.error;
        });
      }
    } catch (err) {
      requestError = err.message || 'No se pudieron guardar los cambios';
    } finally {
      setSavingIds((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.delete(id));
        return next;
      });
    }

    discardMany(okIds);
    setRowErrors((prev) => {
      const next = { ...prev };
      okIds.forEach((id) => { delete next[id]; });
      return { ...next, ...failed };
    });
    applyState(lastState);
    setRefreshKey((k) => k + 1);

    const failedCount = Object.keys(failed).length;
    if (requestError) {
      setMessage({ type: 'error', text: okIds.length ? `${count(okIds.length)} cliente(s) guardados. Luego falló: ${requestError}` : requestError });
    } else if (failedCount > 0) {
      setMessage({
        type: okIds.length ? 'warning' : 'error',
        text: `${count(okIds.length)} cliente(s) guardados correctamente; ${count(failedCount)} no se pudieron guardar (revisa el mensaje en rojo de cada fila).`
      });
    } else if (okIds.length > 0) {
      setMessage({ type: 'success', text: `${count(okIds.length)} cliente(s) guardados y marcados como actualizados.` });
    }
    return { saved: okIds.length, failed: failedCount + (requestError ? 1 : 0) };
  }, [campaignId, discardMany, applyState]);

  /** Guarda los clientes con cambios; pide confirmación si alguno ya estaba actualizado */
  const requestSave = useCallback((customerIds, { then } = {}) => {
    const current = draftsRef.current;
    const valid = [];
    const invalid = {};
    customerIds.forEach((id) => {
      if (current.hasErrors(id)) invalid[id] = 'Corrige los precios marcados en rojo';
      else if (current.has(id)) valid.push(id);
    });
    const invalidCount = Object.keys(invalid).length;
    if (invalidCount) setRowErrors((prev) => ({ ...prev, ...invalid }));
    if (valid.length === 0) {
      setMessage({ type: 'error', text: 'Corrige los precios marcados en rojo antes de guardar.' });
      return;
    }
    // Los clientes con precios inválidos cuentan como no guardados
    const done = then ? (result) => then({ ...result, failed: result.failed + invalidCount }) : null;
    const resave = valid.filter((id) => current.get(id)?.status === 'ACTUALIZADO');
    if (resave.length > 0) {
      setConfirm({ kind: 'resave', ids: valid, resave, then: done });
      return;
    }
    performSave(valid.map((id) => current.buildEntry(id))).then((result) => done?.(result));
  }, [performSave]);

  const onCellChange = useCallback((row, productId, text) => {
    setCell(row, productId, text);
    setRowErrors((prev) => {
      if (!(row.customer_id in prev)) return prev;
      const next = { ...prev };
      delete next[row.customer_id];
      return next;
    });
  }, [setCell]);

  const onSaveRow = useCallback((row) => {
    if (draftsRef.current.has(row.customer_id)) requestSave([row.customer_id]);
    else if (row.status === 'PENDIENTE') setConfirm({ kind: 'noChanges', row });
  }, [requestSave]);

  const onRestoreRow = useCallback((row) => {
    if (draftsRef.current.has(row.customer_id)) {
      draftsRef.current.discard(row.customer_id);
      setRowErrors((prev) => {
        const next = { ...prev };
        delete next[row.customer_id];
        return next;
      });
    } else if (row.status === 'ACTUALIZADO') {
      setConfirm({ kind: 'restore', row });
    }
  }, []);

  const restoreCustomer = async (row) => {
    setBusy(true);
    try {
      const response = await specialPriceManualService.restore(campaignId, row.customer_id);
      applyState(response.data?.state);
      setRefreshKey((k) => k + 1);
      setMessage({ type: response.data?.conflicts?.length ? 'warning' : 'success', text: `${row.full_name}: ${response.message}` });
      setConfirm(null);
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'No se pudo deshacer la actualización' });
      setConfirm(null);
    } finally {
      setBusy(false);
    }
  };

  // ---------- Grupos ----------
  const updateCampaign = async (payload, successText) => {
    setBusy(true);
    try {
      const response = await specialPriceManualService.update(campaignId, payload);
      applyState(response.data);
      if (successText) setMessage({ type: 'success', text: successText(response.data) });
      return true;
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'No se pudo actualizar el proceso' });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const goToGroup = (number) => updateCampaign(
    { current_group: number },
    (next) => `Grupo ${next.group.number} cargado: clientes del ${count(next.group.from)} al ${count(next.group.to)}.`
  );

  const changeGroupSize = (size) => updateCampaign(
    { group_size: size },
    (next) => `Ahora los grupos son de ${count(next.campaign.group_size)} clientes (${count(next.stats.groups_total)} grupos). Tu avance se mantiene.`
  );

  const handleSizeSelect = (value) => {
    setSizeChoice(value);
    if (value !== 'custom') changeGroupSize(Number(value));
  };

  const customSizeValue = parseInt(customSize, 10);
  const customSizeValid = Number.isInteger(customSizeValue) && customSizeValue >= MIN_GROUP && customSizeValue <= MAX_GROUP;

  const nextTarget = useMemo(() => {
    if (!campaign) return null;
    const current = campaign.current_group;
    return groups.find((g) => g.number > current && g.pending > 0)
      || groups.find((g) => g.number < current && g.pending > 0)
      || null;
  }, [groups, campaign]);

  const handleNextGroup = () => {
    if (!nextTarget) {
      setMessage({
        type: 'success',
        text: group?.pending > 0
          ? `Solo quedan pendientes en este grupo (${count(group.pending)}).`
          : '¡Todos los clientes del proceso están actualizados! Puedes cerrarlo desde «Finalizar y ver resumen».'
      });
      return;
    }
    if (group?.pending > 0 || drafts.count > 0) {
      setConfirm({ kind: 'nextGroup', target: nextTarget });
      return;
    }
    goToGroup(nextTarget.number);
  };

  // ---------- Exportar ----------
  const handleExport = async () => {
    setExporting(true);
    try {
      const response = await specialPriceManualService.customers(campaignId, { ...rowParams, page: undefined, limit: undefined, all: 1 });
      exportCustomers(response.data || [], visibleProducts, `precios_especiales_grupo_${campaign.current_group}`);
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'No se pudo exportar' });
    } finally {
      setExporting(false);
    }
  };

  // ---------- Cierre del proceso ----------
  const finishCampaign = async () => {
    setBusy(true);
    try {
      const response = await specialPriceManualService.finish(campaignId);
      drafts.clearAll();
      setConfirm(null);
      setSummaryOpen(false);
      setListsTab(null);
      lastGroupKey.current = null;
      await loadActive();
      setMessage({ type: 'success', text: response.message });
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'No se pudo cerrar el proceso' });
      setConfirm(null);
    } finally {
      setBusy(false);
    }
  };

  const openList = (tab) => {
    setMenuOpen(false);
    setListsTab(tab);
  };

  // ---------- Render ----------
  if (state.loading && !data) {
    return <div className="spm-state"><span className="spm-spinner" aria-hidden="true" /> Cargando el ajuste manual…</div>;
  }
  if (!data) {
    return (
      <div className="spm-state spm-state--error">
        {state.error}
        <UiButton variant="outline" icon="refresh" onClick={loadActive}>Reintentar</UiButton>
      </div>
    );
  }

  const messageBox = message && (
    <div className={`sa-message sa-message--${message.type} spm-message`} role="status">
      <span>{message.text}</span>
      <button type="button" onClick={() => setMessage(null)} aria-label="Cerrar mensaje"><UiIcon name="close" size={14} /></button>
    </div>
  );

  if (!campaign) {
    return (
      <div className="spm">
        {messageBox}
        <ManualAdjustStart
          available={data.available}
          recent={data.recent}
          onStarted={(next, text) => {
            setState({ loading: false, error: null, data: next });
            setMessage({ type: 'success', text });
          }}
        />
      </div>
    );
  }

  const groupPercent = percentOf(group.updated, group.total);
  const updatedPercent = percentOf(stats.updated, stats.total);
  const pendingPercent = stats.total > 0 ? Math.round((100 - updatedPercent) * 10) / 10 : 0;
  const draftsSaving = savingIds.size > 0;

  return (
    <div className="spm">
      {messageBox}

      <p className="spm-process">
        <strong>{campaign.name}</strong>
        <span>Iniciado el {formatDateTime(campaign.created_at)}{campaign.user_name ? ` por ${campaign.user_name}` : ''}</span>
      </p>

      {/* ---------- Indicadores ---------- */}
      <div className="spm-kpis">
        <div className="spm-kpi spm-kpi--total">
          <span className="spm-kpi__icon"><UsersIcon /></span>
          <div className="spm-kpi__body">
            <span className="spm-kpi__label">Total de clientes</span>
            <strong className="spm-kpi__value">{count(stats.total)}</strong>
          </div>
        </div>
        <div className="spm-kpi spm-kpi--done">
          <span className="spm-kpi__icon"><CheckIcon /></span>
          <div className="spm-kpi__body">
            <span className="spm-kpi__label">Actualizados</span>
            <strong className="spm-kpi__value">{count(stats.updated)}</strong>
            <span className="spm-kpi__share">({formatPercent(updatedPercent)})</span>
          </div>
        </div>
        <div className="spm-kpi spm-kpi--pending">
          <span className="spm-kpi__icon"><ClockIcon /></span>
          <div className="spm-kpi__body">
            <span className="spm-kpi__label">Pendientes por editar</span>
            <strong className="spm-kpi__value">{count(stats.pending)}</strong>
            <span className="spm-kpi__share">({formatPercent(pendingPercent)})</span>
          </div>
        </div>
        <div className="spm-kpi spm-kpi--progress">
          <span className="spm-kpi__label">Progreso general</span>
          <div className="spm-progress">
            <div className="spm-progress__bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={stats.percent} aria-label="Progreso general">
              <span style={{ width: `${Math.min(stats.percent, 100)}%` }} />
            </div>
            <strong>{formatPercent(stats.percent)}</strong>
          </div>
        </div>
        <div className="spm-lists-menu" ref={menuRef}>
          <button type="button" className="spm-lists-btn" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen} aria-haspopup="menu">
            <ListIcon /> Ver listas <ChevronDownIcon />
          </button>
          {menuOpen && (
            <div className="spm-lists-pop" role="menu">
              <button type="button" role="menuitem" onClick={() => openList('updated')}>
                <span className="spm-dot spm-dot--done"><CheckIcon /></span>
                <span>Clientes actualizados ({count(stats.updated)})</span>
                <UiIcon name="chevronRight" size={15} />
              </button>
              <button type="button" role="menuitem" onClick={() => openList('pending')}>
                <span className="spm-dot spm-dot--pending"><ClockIcon /></span>
                <span>Clientes pendientes ({count(stats.pending)})</span>
                <UiIcon name="chevronRight" size={15} />
              </button>
              <button type="button" role="menuitem" onClick={() => openList('history')}>
                <span className="spm-dot spm-dot--history"><HistoryIcon /></span>
                <span>Historial de ajustes</span>
                <UiIcon name="chevronRight" size={15} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ---------- Gestión por grupos ---------- */}
      <section className="spm-groupbar" aria-label="Gestión por grupos">
        <h3 className="spm-groupbar__title"><LayersIcon /> Gestión por grupos (lotes)</h3>
        <div className="spm-groupbar__size">
          <label htmlFor="spm-size">Tamaño del grupo (lote):</label>
          <select id="spm-size" className="spm-select" value={sizeChoice} onChange={(e) => handleSizeSelect(e.target.value)} disabled={busy}>
            {GROUP_SIZES.map((size) => <option key={size} value={size}>{count(size)} clientes</option>)}
            <option value="custom">Personalizado…</option>
          </select>
          {sizeChoice === 'custom' && (
            <>
              <input
                className="spm-input spm-input--small"
                type="number"
                min={MIN_GROUP}
                max={MAX_GROUP}
                value={customSize}
                onChange={(e) => setCustomSize(e.target.value)}
                placeholder="Ej.: 250"
                aria-label="Cantidad personalizada de clientes por grupo"
              />
              <UiButton
                size="sm"
                variant="outline"
                onClick={() => changeGroupSize(customSizeValue)}
                disabled={busy || !customSizeValid || customSizeValue === campaign.group_size}
                title={customSizeValid ? undefined : `Entre ${MIN_GROUP} y ${count(MAX_GROUP)} clientes`}
              >
                Aplicar
              </UiButton>
            </>
          )}
        </div>
        <UiButton icon="refresh" onClick={handleNextGroup} disabled={busy} className="spm-groupbar__next">
          Cargar siguiente grupo
        </UiButton>
        <div className="spm-groupbar__current">
          <label htmlFor="spm-group">
            Grupo actual:
            <select id="spm-group" className="spm-select spm-select--inline" value={campaign.current_group} onChange={(e) => goToGroup(Number(e.target.value))} disabled={busy}>
              {groups.map((g) => (
                <option key={g.number} value={g.number}>
                  {g.number} de {groups.length} · {g.pending > 0 ? `${count(g.pending)} pendiente${g.pending === 1 ? '' : 's'}` : 'completo ✓'}
                </option>
              ))}
            </select>
          </label>
          <span>Clientes del {count(group.from)} al {count(group.to)}</span>
        </div>
      </section>

      {/* ---------- Cambios sin guardar ---------- */}
      {drafts.count > 0 && (
        <div className="spm-unsaved" role="status">
          <span className="spm-unsaved__icon"><UiIcon name="alert" size={18} /></span>
          <p>
            Tienes <strong>{count(drafts.count)} cliente{drafts.count === 1 ? '' : 's'} con cambios sin guardar</strong>.
            {' '}No cuentan como actualizados hasta que los guardes.
          </p>
          <div className="spm-unsaved__actions">
            <button type="button" className="spm-link" onClick={() => setConfirm({ kind: 'discardAll' })} disabled={draftsSaving}>Descartar todo</button>
            <UiButton size="sm" onClick={() => requestSave(drafts.ids)} loading={draftsSaving}>Guardar ahora</UiButton>
          </div>
        </div>
      )}

      {/* ---------- Filtros ---------- */}
      <div className="spm-filters">
        <label className="spm-field">
          <span className="spm-field__label">Buscar cliente</span>
          <span className="spm-search">
            <UiIcon name="search" size={16} />
            <input
              placeholder="Nombre, DNI, RUC, teléfono o dirección…"
              value={filters.search}
              onChange={(e) => setFilter('search', e.target.value)}
            />
          </span>
        </label>
        <label className="spm-field">
          <span className="spm-field__label">Tipo de cliente</span>
          <select className="spm-select" value={filters.customer_type} onChange={(e) => setFilter('customer_type', e.target.value)}>
            <option value="">Todos</option>
            <option value="PERSONA_NATURAL">Persona</option>
            <option value="NEGOCIO">Negocio</option>
          </select>
        </label>
        <label className="spm-field">
          <span className="spm-field__label">Producto</span>
          <select className="spm-select" value={filters.product_id} onChange={(e) => setFilter('product_id', e.target.value)}>
            <option value="">Todos los productos</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className="spm-field">
          <span className="spm-field__label">Estado de edición</span>
          <select className="spm-select" value={filters.status} onChange={(e) => setFilter('status', e.target.value)}>
            <option value="">Todos</option>
            <option value="PENDIENTE">Pendientes</option>
            <option value="ACTUALIZADO">Actualizados</option>
          </select>
        </label>
        <div className="spm-filters__actions">
          <UiButton variant="outline" icon="download" onClick={handleExport} loading={exporting}>Exportar</UiButton>
        </div>
      </div>

      {filters.status === 'PENDIENTE' && group.updated > 0 && (
        <p className="spm-hint">
          Retomando el grupo {group.number}: se muestran solo sus {count(group.pending)} pendientes.
          {' '}Cambia «Estado de edición» a <button type="button" className="spm-link" onClick={() => setFilter('status', '')}>Todos</button> para ver también los {count(group.updated)} actualizados.
        </p>
      )}
      {list.error && <div className="sa-message sa-message--error">{list.error}</div>}

      <ManualPriceTable
        rows={list.rows}
        products={visibleProducts}
        drafts={drafts}
        rowErrors={rowErrors}
        savingIds={savingIds}
        loading={list.loading || !listEnabled}
        emptyText={filters.status === 'PENDIENTE' && !filters.search && !filters.customer_type
          ? '¡Este grupo ya no tiene clientes pendientes! Carga el siguiente grupo.'
          : 'No hay clientes con estos filtros en este grupo.'}
        onCellChange={onCellChange}
        onSaveRow={onSaveRow}
        onRestoreRow={onRestoreRow}
      />

      <div className="spm-pager">
        <TablePagination pagination={list.pagination} onPageChange={setPage} itemLabel="clientes" disabled={list.loading} />
        <label className="spm-pager__size">
          Filas por página
          <select className="spm-select spm-select--inline" value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}>
            {PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
      </div>

      {/* ---------- Pie del grupo ---------- */}
      <div className="spm-footer">
        <div className="spm-footer__card">
          <span className="spm-footer__icon"><UsersIcon /></span>
          <div>
            <span>Grupo actual: <strong>{count(group.total)} clientes</strong></span>
            <small>({groupRangeLabel(group)})</small>
          </div>
        </div>
        <div className="spm-footer__card spm-footer__card--progress">
          <span className="spm-footer__check"><CheckIcon /></span>
          <div>
            <span>En este grupo:</span>
            <span className="spm-footer__counts">
              Actualizados: <strong>{count(group.updated)}</strong>
              <span aria-hidden="true">|</span>
              Pendientes: <strong>{count(group.pending)}</strong>
            </span>
          </div>
        </div>
        <button
          type="button"
          className="spm-btn spm-btn--save"
          onClick={() => requestSave(drafts.ids)}
          disabled={drafts.count === 0 || draftsSaving}
          title="Guarda todos los clientes con cambios sin guardar"
        >
          {draftsSaving ? <span className="spm-spinner" aria-hidden="true" /> : <SaveIcon />}
          Guardar cambios del grupo
          {drafts.count > 0 && <span className="spm-badge">{count(drafts.count)}</span>}
        </button>
        <button type="button" className="spm-btn spm-btn--finish" onClick={() => setSummaryOpen(true)}>
          <FlagIcon /> Finalizar y ver resumen
        </button>
      </div>

      {/* ---------- Resumen ---------- */}
      <UiModal
        open={summaryOpen}
        onClose={() => setSummaryOpen(false)}
        title={`Resumen del grupo ${group.number} de ${groups.length}`}
        subtitle={`Clientes del ${count(group.from)} al ${count(group.to)}`}
        icon={<FlagIcon />}
        size="md"
        className="spm-summary"
        footer={(
          <>
            <UiButton variant="ghost" onClick={() => setConfirm({ kind: 'finish' })} className="spm-summary__close-process">Cerrar proceso</UiButton>
            <UiButton variant="outline" onClick={() => setSummaryOpen(false)}>Seguir en este grupo</UiButton>
            {nextTarget && (
              <UiButton icon="refresh" onClick={() => { setSummaryOpen(false); handleNextGroup(); }}>
                Cargar grupo {nextTarget.number}
              </UiButton>
            )}
          </>
        )}
      >
        <div className="spm-summary__grid">
          <div className="spm-summary__box">
            <span>En este grupo</span>
            <strong>{count(group.total)}</strong>
            <small>clientes</small>
          </div>
          <div className="spm-summary__box spm-summary__box--done">
            <span>Actualizados</span>
            <strong>{count(group.updated)}</strong>
            <small>{formatPercent(groupPercent)}</small>
          </div>
          <div className="spm-summary__box spm-summary__box--pending">
            <span>Pendientes</span>
            <strong>{count(group.pending)}</strong>
            <small>{group.pending > 0 ? 'se retoman después' : 'grupo completo'}</small>
          </div>
        </div>
        <div className="spm-progress spm-progress--wide">
          <div className="spm-progress__bar"><span style={{ width: `${Math.min(groupPercent, 100)}%` }} /></div>
          <strong>{formatPercent(groupPercent)}</strong>
        </div>
        <ul className="spm-summary__list">
          <li>Avance general: <strong>{count(stats.updated)}</strong> de <strong>{count(stats.total)}</strong> clientes ({formatPercent(stats.percent)}).</li>
          <li>Precios modificados en el proceso: <strong>{count(stats.prices_changed)}</strong>.</li>
          {stats.without_changes > 0 && <li>Clientes confirmados sin cambios de precio: <strong>{count(stats.without_changes)}</strong>.</li>}
          <li>Grupos completos: <strong>{count(groups.filter((g) => g.pending === 0).length)}</strong> de {count(groups.length)}.</li>
        </ul>
        {group.pending > 0 && (
          <p className="spm-hint">Los {count(group.pending)} pendientes quedan guardados como pendientes: cuando vuelvas a este grupo se mostrarán solo ellos.</p>
        )}
        {drafts.count > 0 && (
          <div className="spm-unsaved spm-unsaved--inline">
            <p>Tienes <strong>{count(drafts.count)}</strong> cliente(s) con cambios sin guardar.</p>
            <UiButton size="sm" onClick={() => requestSave(drafts.ids)} loading={draftsSaving}>Guardar ahora</UiButton>
          </div>
        )}
      </UiModal>

      {/* ---------- Listas ---------- */}
      {listsTab && (
        <ManualAdjustLists
          tab={listsTab}
          onTabChange={setListsTab}
          onClose={() => setListsTab(null)}
          campaign={campaign}
          stats={stats}
          products={products}
          drafts={drafts}
          rowErrors={rowErrors}
          savingIds={savingIds}
          refreshKey={refreshKey}
          busy={busy}
          onCellChange={onCellChange}
          onSaveRow={onSaveRow}
          onRestoreRow={onRestoreRow}
          onSaveDrafts={() => requestSave(drafts.ids)}
        />
      )}

      {/* ---------- Confirmaciones ---------- */}
      <ConfirmDialog
        open={confirm?.kind === 'resave'}
        title="Clientes ya actualizados"
        busy={draftsSaving}
        onClose={() => setConfirm(null)}
        actions={confirm?.kind === 'resave' && (
          <>
            <UiButton variant="outline" onClick={() => setConfirm(null)}>Cancelar</UiButton>
            {confirm.ids.length > confirm.resave.length && (
              <UiButton
                variant="outline"
                onClick={() => {
                  const { ids, resave, then } = confirm;
                  setConfirm(null);
                  performSave(ids.filter((id) => !resave.includes(id)).map((id) => drafts.buildEntry(id))).then((r) => then?.(r));
                }}
              >
                Guardar solo los pendientes
              </UiButton>
            )}
            <UiButton
              onClick={() => {
                const { ids, resave, then } = confirm;
                setConfirm(null);
                performSave(ids.map((id) => drafts.buildEntry(id, resave.includes(id) ? { allow_resave: true } : {}))).then((r) => then?.(r));
              }}
            >
              Sí, volver a modificar
            </UiButton>
          </>
        )}
      >
        {confirm?.kind === 'resave' && (
          <>
            <p>
              {confirm.resave.length === 1
                ? <>«{drafts.get(confirm.resave[0])?.name}» ya fue actualizado.</>
                : <><strong>{count(confirm.resave.length)}</strong> clientes ya fueron actualizados.</>}
              {' '}¿Seguro que quieres volver a modificar sus precios?
            </p>
            <p className="spm-confirm__note">Esto evita cambiar dos veces un mismo precio por error. Cada cambio queda en el historial.</p>
          </>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={confirm?.kind === 'noChanges'}
        title="Marcar como actualizado"
        icon="checkCircle"
        busy={draftsSaving}
        onClose={() => setConfirm(null)}
        actions={confirm?.kind === 'noChanges' && (
          <>
            <UiButton variant="outline" onClick={() => setConfirm(null)}>Cancelar</UiButton>
            <UiButton
              icon="check"
              onClick={() => {
                const { row } = confirm;
                setConfirm(null);
                performSave([{ customer_id: row.customer_id, prices: [], confirm_without_changes: true }]);
              }}
            >
              Sí, mantener sus precios
            </UiButton>
          </>
        )}
      >
        {confirm?.kind === 'noChanges' && (
          <p>
            No cambiaste ningún precio de <strong>{confirm.row.full_name}</strong>.
            ¿Quieres marcarlo como <strong>actualizado</strong> manteniendo sus precios actuales?
          </p>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={confirm?.kind === 'restore'}
        title="Deshacer la actualización"
        busy={busy}
        onClose={() => setConfirm(null)}
        actions={confirm?.kind === 'restore' && (
          <>
            <UiButton variant="outline" onClick={() => setConfirm(null)} disabled={busy}>Cancelar</UiButton>
            <UiButton onClick={() => restoreCustomer(confirm.row)} loading={busy}>Sí, deshacer</UiButton>
          </>
        )}
      >
        {confirm?.kind === 'restore' && (
          <>
            <p>
              Los precios de <strong>{confirm.row.full_name}</strong> volverán a los que tenía antes de este proceso
              y el cliente regresará a <strong>pendientes</strong>.
            </p>
            <p className="spm-confirm__note">Si alguien cambió un precio después, ese precio se respeta y no se toca.</p>
          </>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={confirm?.kind === 'nextGroup'}
        title={confirm?.kind === 'nextGroup' ? `¿Cargar el grupo ${confirm.target.number}?` : ''}
        icon="info"
        busy={busy || draftsSaving}
        onClose={() => setConfirm(null)}
        actions={confirm?.kind === 'nextGroup' && (
          <>
            <UiButton variant="outline" onClick={() => setConfirm(null)}>Seguir en este grupo</UiButton>
            {drafts.count > 0 && (
              <UiButton
                variant="outline"
                onClick={() => {
                  const { target } = confirm;
                  setConfirm(null);
                  requestSave(drafts.ids, { then: (result) => { if (result && result.failed === 0) goToGroup(target.number); } });
                }}
              >
                Guardar y continuar
              </UiButton>
            )}
            <UiButton
              icon="refresh"
              onClick={() => {
                const { target } = confirm;
                setConfirm(null);
                goToGroup(target.number);
              }}
            >
              Cargar grupo {confirm.target.number}
            </UiButton>
          </>
        )}
      >
        {confirm?.kind === 'nextGroup' && (
          <>
            <p>
              Clientes del {count(confirm.target.from)} al {count(confirm.target.to)}
              {' '}({count(confirm.target.pending)} pendiente{confirm.target.pending === 1 ? '' : 's'}).
            </p>
            {group.pending > 0 && (
              <p>
                El grupo {group.number} aún tiene <strong>{count(group.pending)} pendiente{group.pending === 1 ? '' : 's'}</strong>.
                {' '}Quedarán guardados como pendientes para retomarlos cuando quieras; lo ya actualizado no se pierde.
              </p>
            )}
            {drafts.count > 0 && (
              <p className="spm-confirm__warn">
                Tienes {count(drafts.count)} cliente(s) con cambios <strong>sin guardar</strong>. Se conservan en este navegador,
                pero no cuentan como actualizados hasta guardarlos.
              </p>
            )}
          </>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={confirm?.kind === 'discardAll'}
        title="Descartar cambios sin guardar"
        onClose={() => setConfirm(null)}
        actions={confirm?.kind === 'discardAll' && (
          <>
            <UiButton variant="outline" onClick={() => setConfirm(null)}>Cancelar</UiButton>
            <UiButton
              onClick={() => {
                drafts.clearAll();
                setRowErrors({});
                setConfirm(null);
              }}
            >
              Sí, descartar
            </UiButton>
          </>
        )}
      >
        <p>Se borrarán los cambios sin guardar de {count(drafts.count)} cliente(s). Los precios guardados no cambian.</p>
      </ConfirmDialog>

      <ConfirmDialog
        open={confirm?.kind === 'finish'}
        title="Cerrar el proceso de ajuste"
        busy={busy}
        onClose={() => setConfirm(null)}
        actions={confirm?.kind === 'finish' && (
          <>
            <UiButton variant="outline" onClick={() => setConfirm(null)} disabled={busy}>Cancelar</UiButton>
            <UiButton onClick={finishCampaign} loading={busy}>Sí, cerrar proceso</UiButton>
          </>
        )}
      >
        <p>
          Se cerrará «{campaign.name}» con <strong>{count(stats.updated)}</strong> de <strong>{count(stats.total)}</strong> clientes actualizados.
        </p>
        {stats.pending > 0 && (
          <p className="spm-confirm__warn">
            {count(stats.pending)} cliente(s) quedarán sin actualizar en este proceso (conservan sus precios actuales).
          </p>
        )}
        {drafts.count > 0 && (
          <p className="spm-confirm__warn">Los cambios sin guardar de {count(drafts.count)} cliente(s) se descartarán.</p>
        )}
        <p className="spm-confirm__note">El historial se conserva. Después podrás iniciar un proceso nuevo.</p>
      </ConfirmDialog>
    </div>
  );
};
