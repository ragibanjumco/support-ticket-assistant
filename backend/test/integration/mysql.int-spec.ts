import { readFileSync } from 'fs';
import { createConnection } from 'mysql2/promise';
import { join } from 'path';
import { createMysqlPool } from '../../src/db/pool';
import { MysqlTicketsRepository } from '../../src/tickets/tickets.repository';

// Runs only against a disposable database: TEST_DATABASE_URL=mysql://user:pass@host:3306/tickets_test
const url = process.env.TEST_DATABASE_URL;

(url ? describe : describe.skip)('MysqlTicketsRepository', () => {
  const pool = url ? createMysqlPool(url) : undefined!;

  beforeAll(async () => {
    const connection = await createConnection({ uri: url!, multipleStatements: true });
    await connection.query('DROP TABLE IF EXISTS tickets');
    await connection.query(readFileSync(join(__dirname, '../../../db/schema.sql'), 'utf8'));
    await connection.end();
  });
  afterAll(() => pool.end());

  it('reads and updates a ticket, and refuses a stale update', async () => {
    const repo = new MysqlTicketsRepository(pool);
    expect(await repo.findAll()).toHaveLength(5);
    expect(await repo.updateStatus(101, 'open', 'resolved')).toBe(true);
    expect(await repo.updateStatus(101, 'open', 'pending')).toBe(false);
    expect((await repo.findById(101))!.status).toBe('resolved');
  });
});
