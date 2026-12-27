import { Inject, Injectable } from '@nestjs/common';
import { TICKETS_REPOSITORY, TicketsRepository } from '../tickets/ticket.types';
import { ChatMessage, LLM_CLIENT, LlmClient, LlmError } from './llm.client';
import { SYSTEM_PROMPT } from './prompt';
import { TOOLS, runTool } from './tools';

export interface Turn {
  role: 'user' | 'assistant';
  content: string;
}

export interface Action {
  tool: string;
  ok: boolean;
  detail: string;
}

export interface Answer {
  reply: string;
  actions: Action[];
}

const MAX_STEPS = 5;

@Injectable()
export class AssistantService {
  constructor(
    @Inject(LLM_CLIENT) private readonly llm: LlmClient,
    @Inject(TICKETS_REPOSITORY) private readonly tickets: TicketsRepository,
  ) {}

  async answer(turns: Turn[]): Promise<Answer> {
    const messages: ChatMessage[] = [{ role: 'system', content: SYSTEM_PROMPT }, ...turns];
    const namedIds = ticketIdsIn(turns);
    const actions: Action[] = [];

    for (let step = 0; step < MAX_STEPS; step++) {
      let reply;
      try {
        reply = await this.llm.complete(messages, TOOLS);
      } catch (error) {
        // If a ticket already changed, the agent must hear about it even though the model failed.
        if (error instanceof LlmError && actions.some(isChange)) {
          return { reply: summarise(actions, 'The AI service failed before it could reply.'), actions };
        }
        throw error;
      }

      if (reply.toolCalls.length === 0) return { reply: reply.content!.trim(), actions };

      messages.push({ role: 'assistant', content: reply.content, tool_calls: reply.toolCalls });
      for (const call of reply.toolCalls) {
        const result = await runTool(call.function.name, call.function.arguments, this.tickets, namedIds);
        actions.push({
          tool: call.function.name,
          ok: result.ok,
          detail: result.ok ? JSON.stringify(result.data) : result.error!,
        });
        messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) });
      }
    }
    return { reply: summarise(actions, 'I could not finish this request. Please try a simpler one.'), actions };
  }
}

const isChange = (a: Action) => a.ok && a.tool === 'update_ticket_status';

function summarise(actions: Action[], reason: string): string {
  const changes = actions.filter(isChange).map((a) => {
    const { id, status } = JSON.parse(a.detail);
    return `ticket ${id} is now ${status}`;
  });
  return changes.length ? `${reason} Saved: ${changes.join(', ')}.` : reason;
}

/** Ticket numbers written by the agent (not by the model or by ticket text). */
export function ticketIdsIn(turns: Turn[]): Set<number> {
  const text = turns.filter((t) => t.role === 'user').map((t) => t.content).join(' ');
  return new Set((text.match(/\d+/g) ?? []).map(Number));
}
