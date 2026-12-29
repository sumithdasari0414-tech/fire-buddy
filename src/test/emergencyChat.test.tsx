import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const invokeFirebaseFunction = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/firebase/edgeFunctions', () => ({ invokeFirebaseFunction }));

import { EmergencyChat } from '@/components/dashboard/EmergencyChat';

describe('EmergencyChat', () => {
  it('sends the user conversation to the secured backend and displays its reply', async () => {
    if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = vi.fn();
    invokeFirebaseFunction.mockResolvedValue({ data: { reply: 'I do not have live building exit information.' }, error: null });
    render(<EmergencyChat />);

    fireEvent.change(screen.getByPlaceholderText('Ask for general safety guidance...'), {
      target: { value: 'Where is the nearest exit?' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

    expect(await screen.findByText('I do not have live building exit information.')).toBeTruthy();
    await waitFor(() => expect(invokeFirebaseFunction).toHaveBeenCalledTimes(1));
    expect(invokeFirebaseFunction.mock.calls[0][0]).toBe('firewatch-ai-assistant');
    expect(invokeFirebaseFunction.mock.calls[0][1].body.messages.at(-1)).toEqual({
      role: 'user', content: 'Where is the nearest exit?',
    });
  });
});


