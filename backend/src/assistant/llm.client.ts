export interface ToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

export type ChatMessage =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: ToolCall[] }
  | { role: 'tool'; tool_call_id: string; content: string };

export interface LlmReply {
  content: string | null;
  toolCalls: ToolCall[];
}

export interface LlmClient {
  complete(messages: ChatMessage[], tools: readonly object[]): Promise<LlmReply>;
}

export const LLM_CLIENT = Symbol('LLM_CLIENT');

export class LlmError extends Error {
  constructor(
    readonly kind: 'timeout' | 'http' | 'network' | 'invalid_response' | 'not_configured',
    message: string,
    readonly retryable = false,
  ) {
    super(message);
  }
}

export interface LlmConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  timeoutMs: number;
  retries: number;
  retryDelayMs: number;
}

/** Client for any OpenAI-compatible /chat/completions endpoint. */
export class HttpLlmClient implements LlmClient {
  constructor(
    private readonly config: LlmConfig,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async complete(messages: ChatMessage[], tools: readonly object[]): Promise<LlmReply> {
    if (!this.config.apiKey || !this.config.model) {
      throw new LlmError('not_configured', 'Set LLM_API_KEY and LLM_MODEL in .env');
    }
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.request(messages, tools);
      } catch (error) {
        const retry = error instanceof LlmError && error.retryable && attempt < this.config.retries;
        if (!retry) throw error;
        await new Promise((resolve) => setTimeout(resolve, this.config.retryDelayMs * 2 ** attempt));
      }
    }
  }

  private async request(messages: ChatMessage[], tools: readonly object[]): Promise<LlmReply> {
    let body: unknown;
    try {
      const response = await this.fetchFn(`${this.config.baseUrl.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.config.apiKey}`,
        },
        body: JSON.stringify({ model: this.config.model, messages, tools }),
        signal: AbortSignal.timeout(this.config.timeoutMs),
      });
      if (!response.ok) {
        const retryable = response.status === 429 || response.status >= 500;
        throw new LlmError('http', `LLM returned HTTP ${response.status}`, retryable);
      }
      body = await response.json();
    } catch (error) {
      if (error instanceof LlmError) throw error;
      const name = (error as Error).name;
      if (name === 'TimeoutError' || name === 'AbortError') {
        throw new LlmError('timeout', 'LLM request timed out', true);
      }
      if (name === 'SyntaxError') {
        throw new LlmError('invalid_response', 'LLM response was not JSON', true);
      }
      throw new LlmError('network', 'Could not reach the LLM', true);
    }
    return parseReply(body);
  }
}

export function parseReply(body: unknown): LlmReply {
  const message = (body as any)?.choices?.[0]?.message;
  if (!message || typeof message !== 'object') {
    throw new LlmError('invalid_response', 'LLM response had no message', true);
  }
  const content = typeof message.content === 'string' ? message.content : null;
  const rawCalls: any[] = Array.isArray(message.tool_calls) ? message.tool_calls : [];
  const wellFormed = rawCalls.every(
    (c) => typeof c?.id === 'string' && typeof c?.function?.name === 'string' && typeof c?.function?.arguments === 'string',
  );
  if (!wellFormed) throw new LlmError('invalid_response', 'LLM sent a malformed tool call', true);
  if (!content?.trim() && rawCalls.length === 0) {
    throw new LlmError('invalid_response', 'LLM sent an empty reply', true);
  }
  return { content, toolCalls: rawCalls as ToolCall[] };
}
