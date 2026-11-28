import { LoanBreakdownSummaryCards } from '../loans/LoanBreakdownSummaryCards';

export const SupplierLoanSummaryCards = ({ summary, loading }) => (
  <LoanBreakdownSummaryCards
    summary={summary}
    loading={loading}
    nosDeben={{ title: 'Proveedores Nos Deben', subtitle: 'Envases prestados a proveedores' }}
    debemos={{ title: 'Debemos a Proveedores', subtitle: 'Envases que proveedores nos prestan' }}
  />
);
