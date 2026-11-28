import { LoanBreakdownSummaryCards } from '../loans/LoanBreakdownSummaryCards';

export const CustomerLoanSummaryCards = ({ summary, loading }) => (
  <LoanBreakdownSummaryCards
    summary={summary}
    loading={loading}
    nosDeben={{ title: 'Clientes Nos Deben', subtitle: 'Envases prestados a clientes' }}
    debemos={{ title: 'Debemos a Clientes', subtitle: 'Envases que clientes nos prestan' }}
  />
);
