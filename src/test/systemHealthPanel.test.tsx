import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SystemHealthPanel } from '@/components/dashboard/SystemHealthPanel';

describe('SystemHealthPanel', () => {
  it('labels simulated indicators separately from verified live health', () => {
    render(<SystemHealthPanel />);
    expect(screen.getByRole('region', { name: 'System health' })).toBeInTheDocument();
    expect(screen.getByText('DEMO INDICATORS — NOT LIVE HEALTH PROBES')).toBeInTheDocument();
    expect(screen.getByText('SYNTHETIC / UNVERIFIED')).toBeInTheDocument();
    expect(screen.getByText('NOT CONNECTED')).toBeInTheDocument();
    expect(screen.getByText('NOT VERIFIED')).toBeInTheDocument();
  });
});
