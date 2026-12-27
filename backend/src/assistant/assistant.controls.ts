import { BadRequestException, Body, Controller, HttpException, HttpStatus, Post } from '@nestjs/common';
import { Answer, AssistantService, Turn } from './assistant.service';
import { LlmError } from './llm.client';

@Controller('chat')
export class AssistantControls {
  constructor(private readonly assistant: AssistantService) {}

  @Post()
  async chat(@Body() body: unknown): Promise<Answer> {
    const turns = parseTurns(body);
    try {
      return await this.assistant.answer(turns);
    } catch (error) {
      if (!(error instanceof LlmError)) throw error;
      const status = {
        timeout: HttpStatus.GATEWAY_TIMEOUT,
        not_configured: HttpStatus.SERVICE_UNAVAILABLE,
        http: HttpStatus.BAD_GATEWAY,
        network: HttpStatus.BAD_GATEWAY,
        invalid_response: HttpStatus.BAD_GATEWAY,
      }[error.kind];
      throw new HttpException(error.message, status);
    }
  }
}

export function parseTurns(body: unknown): Turn[] {
  const turns = (body as any)?.messages;
  const valid =
    Array.isArray(turns) &&
    turns.length > 0 &&
    turns.length <= 20 &&
    turns.every(
      (t) =>
        (t?.role === 'user' || t?.role === 'assistant') &&
        typeof t.content === 'string' &&
        t.content.trim().length > 0 &&
        t.content.length <= 2000,
    ) &&
    turns[turns.length - 1].role === 'user';
  if (!valid) throw new BadRequestException('messages must be 1 to 20 turns and end with a user message');
  return turns.map((t: Turn) => ({ role: t.role, content: t.content }));
}
