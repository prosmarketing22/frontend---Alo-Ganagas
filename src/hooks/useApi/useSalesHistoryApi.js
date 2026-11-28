import { useState, useCallback, useRef } from 'react';
import salesHistoryService from '../../services/salesHistoryService';

/**
 * Historial de ventas: listado paginado, totales (tarjetas) y exportación.
 * Cada consulta descarta respuestas viejas si llega una más nueva (filtros rápidos).
 */
export const useSalesHistoryApi = () => {
  const [data, setData] = useState([]);
  const [stats, setStats] = useState(null);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingStats, setLoadingStats] = useState(false);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0
  });
  const listRequest = useRef(0);
  const statsRequest = useRef(0);

  const fetchSales = useCallback(async (params = {}) => {
    const requestId = ++listRequest.current;
    setLoadingList(true);
    setError(null);
    try {
      const response = await salesHistoryService.getAll(params);
      if (requestId !== listRequest.current) return response;
      setData(response.data || []);
      if (response.pagination) {
        setPagination(response.pagination);
      }
      return response;
    } catch (err) {
      if (requestId === listRequest.current) setError(err.message);
      throw err;
    } finally {
      if (requestId === listRequest.current) setLoadingList(false);
    }
  }, []);

  const fetchStats = useCallback(async (params = {}) => {
    const requestId = ++statsRequest.current;
    setLoadingStats(true);
    try {
      const response = await salesHistoryService.getStats(params);
      if (requestId !== statsRequest.current) return response;
      setStats(response.data || null);
      return response;
    } catch (err) {
      if (requestId === statsRequest.current) setError(err.message);
      throw err;
    } finally {
      if (requestId === statsRequest.current) setLoadingStats(false);
    }
  }, []);

  const exportToExcel = useCallback(async (params = {}) => {
    return salesHistoryService.exportToExcel(params);
  }, []);

  return {
    data,
    stats,
    loading: loadingList,
    loadingStats,
    error,
    pagination,
    fetchSales,
    fetchStats,
    exportToExcel
  };
};

export default useSalesHistoryApi;
