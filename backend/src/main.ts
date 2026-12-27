import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { HttpLlmClient } from './assistant/llm.client';
import { llmConfig } from './config';
import { createMysqlPool } from './db/pool';
import { MemoryTicketsRepository } from './tickets/memory-tickets.repository';
import { MysqlTicketsRepository } from './tickets/tickets.repository';

async function bootstrap() {
  const url = process.env.DATABASE_URL;
  if (!url) console.warn('DATABASE_URL is not set: using in-memory tickets. Changes are lost on restart.');
  const tickets = url ? new MysqlTicketsRepository(createMysqlPool(url)) : new MemoryTicketsRepository();

  const app = await NestFactory.create(AppModule.with(tickets, new HttpLlmClient(llmConfig())));
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT) || 3000);
}
void bootstrap();
