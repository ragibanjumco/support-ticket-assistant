import { LlmConfig } from './assistant/llm.client';

export function llmConfig(env: NodeJS.ProcessEnv = process.env): LlmConfig {
  return {
    baseUrl: env.LLM_BASE_URL || 'https://api.openai.com/v1',
    apiKey: env.LLM_API_KEY || '',
    model: env.LLM_MODEL || '',
    timeoutMs: Number(env.LLM_TIMEOUT_MS) || 20000,
    retries: 2,
    retryDelayMs: 500,
  };
}
