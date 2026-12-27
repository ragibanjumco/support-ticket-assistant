import { Controller, Get, Inject } from '@nestjs/common';
import { TICKETS_REPOSITORY, TicketsRepository } from './ticket.types';

@Controller('tickets')
export class TicketsControls {
  constructor(@Inject(TICKETS_REPOSITORY) private readonly tickets: TicketsRepository) {}

  @Get()
  list() {
    return this.tickets.findAll();
  }
}
