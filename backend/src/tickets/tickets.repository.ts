import { Pool, RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { Ticket, TicketStatus, TicketsRepository } from './ticket.types';

export class MysqlTicketsRepository implements TicketsRepository {
  constructor(private readonly pool: Pool) {}

  async findAll(): Promise<Ticket[]> {
    const [rows] = await this.pool.query<(Ticket & RowDataPacket)[]>(
      'SELECT id, subject, description, status FROM tickets ORDER BY id',
    );
    return rows;
  }

  async findById(id: number): Promise<Ticket | null> {
    const [rows] = await this.pool.execute<(Ticket & RowDataPacket)[]>(
      'SELECT id, subject, description, status FROM tickets WHERE id = ?',
      [id],
    );
    return rows[0] ?? null;
  }

  async updateStatus(id: number, from: TicketStatus, to: TicketStatus): Promise<boolean> {
    const [result] = await this.pool.execute<ResultSetHeader>(
      'UPDATE tickets SET status = ? WHERE id = ? AND status = ?',
      [to, id, from],
    );
    return result.affectedRows === 1;
  }
}
