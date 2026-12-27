import { runTool } from '../../src/assistant/tools';
import { MemoryTicketsRepository } from '../../src/tickets/memory-tickets.repository';

const run = (name: string, args: unknown, named: number[] = [101, 104], repo = new MemoryTicketsRepository()) =>
  runTool(name, typeof args === 'string' ? args : JSON.stringify(args), repo, new Set(named));

describe('runTool', () => {
  it('reads a ticket', async () => {
    expect(await run('get_ticket', { ticket_id: 101 })).toMatchObject({ ok: true, data: { status: 'open' } });
  });

  it.each([
    ['unknown tool', 'delete_ticket', { ticket_id: 101 }, 'Unknown tool'],
    ['broken JSON', 'get_ticket', '{ticket_id:', 'not valid JSON'],
    ['text as id', 'get_ticket', { ticket_id: '101' }, 'positive integer'],
    ['missing ticket', 'get_ticket', { ticket_id: 999 }, 'does not exist'],
    ['bad status', 'update_ticket_status', { ticket_id: 101, status: 'done' }, 'must be one of'],
    ['closed ticket', 'update_ticket_status', { ticket_id: 104, status: 'open' }, 'cannot be moved'],
  ])('rejects %s', async (_label, name, args, error) => {
    const result = await run(name, args);
    expect(result.ok).toBe(false);
    expect(result.error).toContain(error);
  });

  it('changes only tickets the agent named', async () => {
    const repo = new MemoryTicketsRepository();
    const result = await run('update_ticket_status', { ticket_id: 102, status: 'resolved' }, [105], repo);
    expect(result.ok).toBe(false);
    expect((await repo.findById(102))!.status).toBe('pending');
  });

  it('hides database errors behind a safe message', async () => {
    const repo = new MemoryTicketsRepository();
    repo.findById = () => Promise.reject(new Error('ECONNREFUSED 10.0.0.1'));
    expect(await run('get_ticket', { ticket_id: 101 }, [], repo)).toEqual({
      ok: false,
      error: 'The ticket database is not available',
    });
  });
});
