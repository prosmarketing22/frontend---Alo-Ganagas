import { useNavigate } from 'react-router-dom';
import { PageHeader, UiButton } from '../../components/ui';
import { StoveIcon } from '../../components/homeServices/HomeServiceIcons';
import { HomeServiceReports } from '../../components/homeServices/admin/HomeServiceReports';
import '../../styles/components/homeServices.css';
import '../../styles/components/homeServicesAdmin.css';

/** Servicios › Reporte de servicios (solo Gerencia) */
export const HomeServiceReportsPage = () => {
  const navigate = useNavigate();
  return (
    <div className="hsa-page">
      <PageHeader
        icon={<StoveIcon size={30} strokeWidth={1.9} />}
        title="Reporte de servicios"
        subtitle="Mantenimiento y Reparación · Lavado de Cocina: cantidad, ingresos, insumos, mano de obra, utilidad y productividad por repartidor."
        actions={<UiButton variant="outline" icon="pieChart" onClick={() => navigate('/profit-reports?tab=general')}>Utilidad General</UiButton>}
      />
      <HomeServiceReports />
    </div>
  );
};

export default HomeServiceReportsPage;
