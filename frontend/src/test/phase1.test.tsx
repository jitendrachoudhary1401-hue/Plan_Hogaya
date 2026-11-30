import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import HomePage from '@/app/page';

describe('Plan_Hogaya Phase 1 Landing Page', () => {
  it('communicates the three core product promises clearly', () => {
    render(<HomePage />);
    expect(screen.getByText(/Book Your Journey\. Connect Every Booking\./i)).toBeInTheDocument();
    expect(screen.getByText(/Book flights, trains, cabs & hotels in one place/i)).toBeInTheDocument();
    expect(screen.getByText(/Connect the entire journey into one itinerary/i)).toBeInTheDocument();
    expect(screen.getByText(/Get intelligent alternatives when disruptions occur/i)).toBeInTheDocument();
  });
});
