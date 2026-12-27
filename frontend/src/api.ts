export interface Ticket {
  id: number;
  subject: string;
  status: 'open' | 'pending' | 'resolved' | 'closed';
}

export interface Turn {
  role: 'user' | 'assistant';
  content: string;
}

export interface Answer {
  reply: string;
  actions: { tool: string; ok: boolean; detail: string }[];
}

async function read<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => null);
  if (!response.ok || body === null) {
    throw new Error(body?.message ?? `Request failed (${response.status})`);
  }
  return body as T;
}

export const getTickets = () => fetch('/api/tickets').then((r) => read<Ticket[]>(r));

export const sendChat = (messages: Turn[]) =>
  fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: messages.slice(-19) }),
  }).then((r) => read<Answer>(r));
