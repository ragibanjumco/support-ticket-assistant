import { DynamicModule, Module } from '@nestjs/common';
import { AssistantControls } from './assistant/assistant.controls';
import { AssistantService } from './assistant/assistant.service';
import { LLM_CLIENT, LlmClient } from './assistant/llm.client';
import { TICKETS_REPOSITORY, TicketsRepository } from './tickets/ticket.types';
import { TicketsControls } from './tickets/tickets.controls';

@Module({})
export class AppModule {
  /** The database and the model are passed in, so tests can replace both. */
  static with(tickets: TicketsRepository, llm: LlmClient): DynamicModule {
    return {
      module: AppModule,
      controllers: [TicketsControls, AssistantControls],
      providers: [
        AssistantService,
        { provide: TICKETS_REPOSITORY, useValue: tickets },
        { provide: LLM_CLIENT, useValue: llm },
      ],
    };
  }
}
