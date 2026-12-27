import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Answer, Ticket, Turn, getTickets, sendChat } from './api';

type Message = Turn & { actions?: Answer['actions'] };

export function App() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadTickets = useCallback(
    () => getTickets().then(setTickets).catch((e: Error) => setError(e.message)),
    [],
  );
  useEffect(() => void loadTickets(), [loadTickets]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const content = text.trim();
    if (!content || busy) return;
    const next: Message[] = [...messages, { role: 'user', content }];
    setMessages(next);
    setText('');
    setError('');
    setBusy(true);
    try {
      const { reply, actions } = await sendChat(next.map(({ role, content }) => ({ role, content })));
      setMessages([...next, { role: 'assistant', content: reply, actions }]);
    } catch (e) {
      // Put the question back so it can be sent again.
      setMessages(messages);
      setText(content);
      setError((e as Error).message);
    } finally {
      setBusy(false);
      void loadTickets();
    }
  }

  return (
    <main>
      <section aria-label="Tickets">
        <h2>Tickets</h2>
        <ul>
          {tickets.map((t) => (
            <li key={t.id}>
              <span>
                #{t.id} {t.subject}
              </span>
              <b className={t.status}>{t.status}</b>
            </li>
          ))}
        </ul>
      </section>
      <section aria-label="Assistant">
        <h2>Assistant</h2>
        {messages.map((m, i) => (
          <div key={i} className={`message ${m.role}`}>
            <p>{m.content}</p>
            {m.actions?.map((a, j) => (
              <small key={j} className={a.ok ? 'ok' : 'failed'}>
                {a.tool}: {a.ok ? 'done' : a.detail}
              </small>
            ))}
          </div>
        ))}
        {busy && <p role="status">Working…</p>}
        {error && <p role="alert">{error}</p>}
        <form onSubmit={submit}>
          <input
            aria-label="Message"
            value={text}
            maxLength={2000}
            onChange={(e) => setText(e.target.value)}
            placeholder="Mark ticket 101 as resolved"
          />
          <button disabled={busy || !text.trim()}>Send</button>
        </form>
      </section>
    </main>
  );
}
