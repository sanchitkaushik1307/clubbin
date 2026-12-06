import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../contexts/AuthContext';
import { ToastProvider } from '../contexts/ToastContext';
import { LandingPage } from '../pages/LandingPage';

globalThis.fetch = vi.fn().mockResolvedValue({
  ok: false,
  status: 401,
  json: async () => ({ success: false }),
}) as unknown as typeof fetch;

function renderWithProviders(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <ToastProvider>
          <MemoryRouter>{ui}</MemoryRouter>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

describe('CLUBBIN Redesigned LandingPage', () => {
  it('renders brand identity, headline, illustrated card preview, and Featured Places link', () => {
    renderWithProviders(<LandingPage />);

    expect(screen.getAllByText('clubbin').length).toBeGreaterThan(0);
    expect(screen.getByText(/Your night\./i)).toBeInTheDocument();
    expect(screen.getAllByText(/Your people\./i).length).toBeGreaterThan(0);
    expect(screen.getByText('Find your people')).toBeInTheDocument();
    expect(screen.getByText('Explore tonight')).toBeInTheDocument();
    expect(screen.getByText('Illustrative sample card')).toBeInTheDocument();
  });
});
