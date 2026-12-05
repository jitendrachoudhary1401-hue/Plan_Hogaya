import { describe, expect, it, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import HomePage from '@/app/page';
import { ThemeProvider } from '@/context/ThemeContext';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { ProvenanceBadge, StatusBadge } from '@/components/ui/Badge';
import { formatDuration, formatMoney, formatSignedMoney } from '@/lib/format';

describe('Plan_Hogaya Redesigned UI & Design System', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('light', 'dark');
  });

  it('renders flagship landing page sections and interactive recovery demo', () => {
    render(<HomePage />);
    expect(screen.getByText(/Your Entire Journey\./i)).toBeInTheDocument();
    expect(screen.getByText(/Delhi → Mumbai → Pune Multi-Modal Itinerary/i)).toBeInTheDocument();

    // Toggle recovery preview
    const previewBtn = screen.getByRole('button', { name: /Authorized Plan #1 Preview/i });
    fireEvent.click(previewBtn);
    expect(screen.getByText(/Provider confirmation verified/i)).toBeInTheDocument();
  });

  it('persists dark and light theme switching cleanly', () => {
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>
    );
    const btn = screen.getByRole('button', { name: /switch to light theme/i });
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    fireEvent.click(btn);
    expect(document.documentElement.classList.contains('light')).toBe(true);
    expect(localStorage.getItem('plan_hogaya_theme')).toBe('light');
  });

  it('renders honest provenance and refund status badges', () => {
    render(
      <div>
        <ProvenanceBadge provenance="SANDBOX" />
        <ProvenanceBadge provenance="SIMULATED_EVENT" />
        <StatusBadge status="ESTIMATED_REFUND" />
        <StatusBadge status="NEEDS_VERIFICATION" />
      </div>
    );
    expect(screen.getByText(/Sandbox Provider/i)).toBeInTheDocument();
    expect(screen.getByText(/Simulated Event/i)).toBeInTheDocument();
    expect(screen.getByText(/Estimated Refund/i)).toBeInTheDocument();
    expect(screen.getByText(/Needs Verification/i)).toBeInTheDocument();
  });

  it('formats minor currency and durations accurately', () => {
    expect(formatMoney(629700, 'INR')).toContain('6,297');
    expect(formatSignedMoney(-165000, 'INR')).toContain('-');
    expect(formatDuration(135)).toBe('2h 15m');
  });
});
