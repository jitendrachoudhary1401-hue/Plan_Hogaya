import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { PublicPortalPage } from '../pages/PublicPortalPage';
import { TrustBadge } from '../components/TrustBadge';
import { formatMinorCurrency, formatZonedDateTime } from '../lib/format';

describe('ResolveTrip UI & Formatting', () => {
  it('formats minor currency units and missing prices safely', () => {
    expect(formatMinorCurrency(65000, 'INR')).toContain('650');
    expect(formatMinorCurrency(null, 'INR')).toBe('Needs verification');
  });

  it('formats timestamps with explicit IANA timezone context', () => {
    const out = formatZonedDateTime('2026-11-18T15:15:00Z', 'Asia/Kolkata');
    expect(out).toContain('20:45');
    expect(out).toContain('Asia/Kolkata');
    expect(formatZonedDateTime(null, 'Asia/Kolkata')).toContain('needs verification');
  });

  it('renders trust badges clearly', () => {
    render(<TrustBadge variant="needs_verification" />);
    expect(screen.getByText('Needs Verification')).toBeInTheDocument();
  });

  it('renders redesigned Public Portal with 3D scenario toggle', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 401, json: async () => ({}) })
    );

    render(
      <AuthProvider>
        <MemoryRouter>
          <PublicPortalPage />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(screen.getByText(/Interactive Disruption Preview/i)).toBeInTheDocument();
    const previewBtn = screen.getByRole('button', { name: /Preview Applied Plan A/i });
    fireEvent.click(previewBtn);
    expect(screen.getByText(/Draft Recovery Plan Applied/i)).toBeInTheDocument();
  });
});
