import { TICKET_STATUSES, TicketStatus, TicketsRepository, canMove } from '../tickets/ticket.types';

export const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'get_ticket',
      description: 'Read one support ticket by its number.',
      parameters: {
        type: 'object',
        properties: { ticket_id: { type: 'integer', description: 'Ticket number' } },
        required: ['ticket_id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_ticket_status',
      description: 'Change the status of a ticket that the agent named in their message.',
      parameters: {
        type: 'object',
        properties: {
          ticket_id: { type: 'integer', description: 'Ticket number' },
          status: { type: 'string', enum: [...TICKET_STATUSES] },
        },
        required: ['ticket_id', 'status'],
      },
    },
  },
] as const;

export interface ToolResult {
  ok: boolean;
  data?: unknown;
  error?: string;
}

const fail = (error: string): ToolResult => ({ ok: false, error });

/**
 * Runs one tool call. The model's output is untrusted, so every argument is checked here.
 * `namedIds` holds the ticket numbers the agent typed: only those can be changed.
 */
export async function runTool(
  name: string,
  rawArguments: string,
  tickets: TicketsRepository,
  namedIds: ReadonlySet<number>,
): Promise<ToolResult> {
  if (name !== 'get_ticket' && name !== 'update_ticket_status') return fail(`Unknown tool: ${name}`);

  let args: any;
  try {
    args = JSON.parse(rawArguments);
  } catch {
    return fail('Arguments were not valid JSON');
  }
  const id = args?.ticket_id;
  if (!Number.isInteger(id) || id <= 0) return fail('ticket_id must be a positive integer');

  try {
    const ticket = await tickets.findById(id);
    if (!ticket) return fail(`Ticket ${id} does not exist`);
    if (name === 'get_ticket') return { ok: true, data: ticket };

    const status = args.status as TicketStatus;
    if (!TICKET_STATUSES.includes(status)) return fail(`status must be one of: ${TICKET_STATUSES.join(', ')}`);
    if (!namedIds.has(id)) return fail(`The agent did not ask to change ticket ${id}`);
    if (!canMove(ticket.status, status)) return fail(`A ${ticket.status} ticket cannot be moved to ${status}`);
    if (!(await tickets.updateStatus(id, ticket.status, status))) {
      return fail(`Ticket ${id} changed in the meantime. Read it again.`);
    }
    return { ok: true, data: { id, previous: ticket.status, status } };
  } catch {
    return fail('The ticket database is not available');
  }
}
