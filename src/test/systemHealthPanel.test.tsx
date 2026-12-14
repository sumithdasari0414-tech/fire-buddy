import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SystemHealthPanel } from '@/components/dashboard/SystemHealthPanel';

describe('SystemHealthPanel', () => {
  it('labels simulated indicators separately from verified live health', () => {
    render(<SystemHealthPanel />);
    expect(screen.getByRole('region', { name: 'System health' })).toBeInTheDocument();
    expect(screen.getByText('DEMO INDICATORS — NOT LIVE HEALTH PROBES')).toBeInTheDocument();
    expect(screen.getByText('SYNTHETIC / UNVERIFIED')).toBeInTheDocument();
    expect(screen.getAllByText('NOT CONNECTED')).toHaveLength(2);
    expect(screen.getByText('NOT VERIFIED')).toBeInTheDocument();
  });

  it('keeps the status strip compact and reveals details on demand', () => {
    render(<SystemHealthPanel />);
    const toggle = screen.getByRole('button', { name: 'Details' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('No restoration exercise has been recorded.')).not.toBeInTheDocument();
    fireEvent.click(toggle);
    expect(screen.getByText('No restoration exercise has been recorded.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hide details' })).toHaveAttribute('aria-expanded', 'true');
  });
});
