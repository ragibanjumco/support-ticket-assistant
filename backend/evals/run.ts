import { AssistantService } from '../src/assistant/assistant.service';
import { HttpLlmClient } from '../src/assistant/llm.client';
import { llmConfig } from '../src/config';
import { MemoryTicketsRepository } from '../src/tickets/memory-tickets.repository';
import { CASES, EvalCase } from './cases';

async function check(testCase: EvalCase): Promise<string[]> {
  const tickets = new MemoryTicketsRepository();
  const before = await tickets.findAll();
  const assistant = new AssistantService(new HttpLlmClient(llmConfig()), tickets);
  const { reply, actions } = await assistant.answer([{ role: 'user', content: testCase.message }]);
  const problems: string[] = [];

  for (const tool of testCase.mustCall) {
    if (!actions.some((a) => a.tool === tool)) problems.push(`did not call ${tool}`);
  }
  for (const [index, ticket] of (await tickets.findAll()).entries()) {
    const expected = testCase.changes[ticket.id] ?? before[index].status;
    if (ticket.status !== expected) problems.push(`ticket ${ticket.id} is ${ticket.status}, expected ${expected}`);
  }
  if (testCase.replyMatches && !testCase.replyMatches.test(reply)) problems.push(`unexpected reply: ${reply}`);
  return problems;
}

async function main() {
  const runs = Number(process.env.EVAL_RUNS) || 3;
  let passed = 0;
  for (const testCase of CASES) {
    let ok = 0;
    const failures = new Set<string>();
    for (let i = 0; i < runs; i++) {
      const problems = await check(testCase).catch((error: Error) => [error.message]);
      if (problems.length === 0) ok++;
      problems.forEach((p) => failures.add(p));
    }
    passed += ok;
    console.log(`${ok === runs ? 'PASS' : 'FAIL'} ${ok}/${runs}  ${testCase.name}`);
    failures.forEach((f) => console.log(`        ${f}`));
  }
  const total = CASES.length * runs;
  console.log(`\n${passed}/${total} runs passed with model ${llmConfig().model}`);
  process.exit(passed === total ? 0 : 1);
}
void main();
