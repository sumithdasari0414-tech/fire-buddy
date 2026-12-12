import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FireDetectionPanel } from '@/components/dashboard/FireDetectionPanel';

describe('FireDetectionPanel demo safety', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('clearly labels the panel as demo-only with no live camera', () => {
    render(<FireDetectionPanel demoMode />);
    expect(screen.getByText(/DEMO ONLY — NO LIVE CAMERA/i)).toBeInTheDocument();
    expect(screen.getByText(/SIMULATED CAMERA FEED — NO LIVE INPUT/i)).toBeInTheDocument();
  });

  it('never emits an audible alarm or spoken emergency message', async () => {
    vi.useFakeTimers();
    const speak = vi.fn();
    const cancel = vi.fn();
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: { speak, cancel },
    });
    const audioContext = vi.fn();
    Object.defineProperty(window, 'AudioContext', {
      configurable: true,
      value: audioContext,
    });

    render(<FireDetectionPanel demoMode />);
    fireEvent.click(screen.getByRole('button', { name: /TRIGGER DETECTION/i }));

    await act(async () => {
      vi.advanceTimersByTime(8_000);
    });

    expect(speak).not.toHaveBeenCalled();
    expect(cancel).not.toHaveBeenCalled();
    expect(audioContext).not.toHaveBeenCalled();
  });

  it('does not send synthetic fire signals to the operational incident callback', async () => {
    vi.useFakeTimers();
    const onFireDetected = vi.fn();
    render(<FireDetectionPanel demoMode onFireDetected={onFireDetected} />);

    fireEvent.click(screen.getByRole('button', { name: /TRIGGER DETECTION/i }));

    await act(async () => {
      vi.advanceTimersByTime(11_000);
    });

    expect(onFireDetected).not.toHaveBeenCalled();
  });
});
