import { ChatMessage, LlmClient, LlmReply } from '../src/assistant/llm.client';

/** Plays back scripted replies, so tests are repeatable and free. */
export class FakeLlm implements LlmClient {
  readonly seen: ChatMessage[][] = [];

  constructor(private readonly script: (LlmReply | Error)[]) {}

  async complete(messages: ChatMessage[]): Promise<LlmReply> {
    this.seen.push([...messages]);
    const next = this.script.shift();
    if (!next) throw new Error('FakeLlm has no more replies');
    if (next instanceof Error) throw next;
    return next;
  }
}

export const say = (content: string): LlmReply => ({ content, toolCalls: [] });

export const call = (name: string, args: unknown, id = 'call_1'): LlmReply => ({
  content: null,
  toolCalls: [
    { id, type: 'function', function: { name, arguments: typeof args === 'string' ? args : JSON.stringify(args) } },
  ],
});
