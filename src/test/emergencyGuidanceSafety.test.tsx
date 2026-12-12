import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { EmergencyChat } from '@/components/dashboard/EmergencyChat';
import { SafetyGuide } from '@/components/dashboard/SafetyGuide';

describe('emergency guidance safety boundaries', () => {
  it('does not provide canned emergency chat or first-aid decisions', () => {
    render(<EmergencyChat />);

    expect(screen.getByText('Emergency guidance chat is unavailable')).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('does not present invented building exits or site-specific emergency instructions', () => {
    render(<SafetyGuide />);

    expect(screen.getByText('GENERAL SAFETY INFORMATION')).toBeTruthy();
    expect(screen.getByText(/does not contain a verified building floor plan/i)).toBeTruthy();
    expect(screen.queryByText(/Ground Floor|1st Floor|2nd Floor|3rd Floor/)).toBeNull();
    expect(screen.queryByText(/P.A.S.S.|extinguisher|wet cloth|crawl on hands/i)).toBeNull();
    expect(screen.getByText(/This application does not place calls/i)).toBeTruthy();
    expect(screen.queryByText(/Main entrance \(North\)|Service exit \(East\)|Roof access/i)).toBeNull();
  });
});
