// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { App } from './App';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('shows the error and keeps the message when the assistant fails', async () => {
  vi.stubGlobal('fetch', async (url: string) =>
    url === '/api/chat'
      ? Response.json({ message: 'LLM request timed out' }, { status: 504 })
      : Response.json([{ id: 101, subject: 'Cannot log in', status: 'open' }]),
  );
  render(<App />);
  await screen.findByText(/Cannot log in/);

  const input = screen.getByLabelText<HTMLInputElement>('Message');
  fireEvent.change(input, { target: { value: 'Resolve ticket 101' } });
  fireEvent.click(screen.getByText('Send'));

  expect((await screen.findByRole('alert')).textContent).toBe('LLM request timed out');
  expect(input.value).toBe('Resolve ticket 101');
});
