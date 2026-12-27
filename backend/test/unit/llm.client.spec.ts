import { HttpLlmClient, LlmConfig } from '../../src/assistant/llm.client';

const config: LlmConfig = {
  baseUrl: 'http://llm.test/v1',
  apiKey: 'test-key',
  model: 'test-model',
  timeoutMs: 50,
  retries: 2,
  retryDelayMs: 1,
};
const ok = () => Response.json({ choices: [{ message: { content: 'Hello' } }] });
const client = (fetchFn: jest.Mock, extra: Partial<LlmConfig> = {}) =>
  new HttpLlmClient({ ...config, ...extra }, fetchFn as unknown as typeof fetch);

describe('HttpLlmClient', () => {
  it('returns the reply', async () => {
    const fetchFn = jest.fn().mockResolvedValue(ok());
    await expect(client(fetchFn).complete([], [])).resolves.toEqual({ content: 'Hello', toolCalls: [] });
    expect(fetchFn.mock.calls[0][0]).toBe('http://llm.test/v1/chat/completions');
  });

  it.each([429, 503])('retries HTTP %i', async (status) => {
    const fetchFn = jest.fn().mockResolvedValueOnce(new Response('', { status })).mockResolvedValue(ok());
    await client(fetchFn).complete([], []);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('does not retry a bad API key', async () => {
    const fetchFn = jest.fn().mockResolvedValue(new Response('', { status: 401 }));
    await expect(client(fetchFn).complete([], [])).rejects.toMatchObject({ kind: 'http' });
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('times out after all retries', async () => {
    const fetchFn = jest.fn().mockImplementation(
      (_url, init: RequestInit) =>
        new Promise((_resolve, reject) => init.signal!.addEventListener('abort', () => reject(init.signal!.reason))),
    );
    await expect(client(fetchFn, { timeoutMs: 5 }).complete([], [])).rejects.toMatchObject({ kind: 'timeout' });
    expect(fetchFn).toHaveBeenCalledTimes(3);
  });

  it.each([
    ['not JSON', () => new Response('<html>')],
    ['no choices', () => Response.json({})],
    ['empty reply', () => Response.json({ choices: [{ message: { content: ' ' } }] })],
    ['malformed tool call', () => Response.json({ choices: [{ message: { tool_calls: [{ id: 'x' }] } }] })],
  ])('rejects a response that is %s', async (_label, response) => {
    const fetchFn = jest.fn().mockImplementation(async () => response());
    await expect(client(fetchFn).complete([], [])).rejects.toMatchObject({ kind: 'invalid_response' });
  });

  it('fails clearly without a key', async () => {
    const fetchFn = jest.fn();
    await expect(client(fetchFn, { apiKey: '' }).complete([], [])).rejects.toMatchObject({ kind: 'not_configured' });
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
