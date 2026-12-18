import { useState, useCallback, useRef } from 'react';
import { profitReportService } from '../../services/profitReportService';

/**
 * Carga de una sección del reporte que descarta respuestas viejas
 * (los filtros pueden cambiar varias veces seguidas).
 */
const useSection = (fetcher, initialData) => {
  const [data, setData] = useState(initialData);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const requestRef = useRef(0);

  const load = useCallback(async (params) => {
    const requestId = ++requestRef.current;
    setLoading(true);
    setError(null);
    try {
      const response = await fetcher(params);
      if (requestId !== requestRef.current) return response;
      setData(response.data ?? initialData);
      setPagination(response.pagination || null);
      return response;
    } catch (err) {
      if (requestId === requestRef.current) setError(err.message || 'Error al cargar el reporte');
      return null;
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
    // initialData es constante por sección
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher]);

  return { data, pagination, loading, error, load };
};

/**
 * Reporte de utilidad: tarjetas, utilidad general (productos + servicios), utilidad por producto, detalle de ventas,
 * bonos Ganagas, otros costos y gastos, catálogos de filtros y exportación.
 */
export const useProfitReportApi = () => {
  const summary = useSection(profitReportService.getSummary, null);
  const byProduct = useSection(profitReportService.getByProduct, []);
  const orders = useSection(profitReportService.getOrders, []);
  const bonuses = useSection(profitReportService.getBonuses, null);
  const expenses = useSection(profitReportService.getExpenses, null);
  const options = useSection(profitReportService.getFilterOptions, null);
  const activities = useSection(profitReportService.getActivities, null);

  const getOrderDetail = useCallback(async (orderId) => {
    const response = await profitReportService.getOrderDetail(orderId);
    return response.data;
  }, []);

  const getExport = useCallback(async (params) => {
    const response = await profitReportService.getExport(params);
    return response.data;
  }, []);

  return { summary, byProduct, orders, bonuses, expenses, activities, options, getOrderDetail, getExport };
};

export default useProfitReportApi;
