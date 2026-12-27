export const TICKET_STATUSES = ['open', 'pending', 'resolved', 'closed'] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export interface Ticket {
  id: number;
  subject: string;
  description: string;
  status: TicketStatus;
}

export interface TicketsRepository {
  findAll(): Promise<Ticket[]>;
  findById(id: number): Promise<Ticket | null>;
  /** Changes the status only if it is still `from`. Returns false if nothing changed. */
  updateStatus(id: number, from: TicketStatus, to: TicketStatus): Promise<boolean>;
}

export const TICKETS_REPOSITORY = Symbol('TICKETS_REPOSITORY');

const ALLOWED_MOVES: Record<TicketStatus, TicketStatus[]> = {
  open: ['pending', 'resolved'],
  pending: ['open', 'resolved'],
  resolved: ['open', 'closed'],
  closed: [],
};

export function canMove(from: TicketStatus, to: TicketStatus): boolean {
  return ALLOWED_MOVES[from].includes(to);
}
