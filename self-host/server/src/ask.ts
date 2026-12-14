import type { Config, LlmConfig } from './config.js';
import type { Store } from './store/store.js';
import type { Principal, RecordRow } from './types.js';

export interface AskResult {
  answer: string;
  as_of_ms: number;
  sources: string[];
  mode: 'model' | 'extract';
}

function tokens(text: string): string[] {
  const lower = text.toLowerCase();
  const words = lower.match(/[a-z0-9]+/g) ?? [];
  const cjk = lower.match(/[\u4e00-\u9fff]{2}/g) ?? [];
  return [...words, ...cjk];
}

function score(row: RecordRow, terms: string[]): number {
  const body = JSON.stringify(row.payload).toLowerCase();
  return terms.reduce((total, term) => total + (body.includes(term) ? 1 : 0), 0);
}

/** Answers from the mirrored memory. Every answer states how fresh it is. */
export class AskService {
  private readonly fetchImpl: typeof fetch;

  constructor(
    private readonly store: Store,
    private readonly config: Config,
    fetchImpl: typeof fetch = fetch,
    /** Console-editable credentials; falls back to the environment when absent. */
    private readonly llmProvider?: () => Promise<LlmConfig | undefined>,
  ) {
    this.fetchImpl = fetchImpl;
  }

  private async llm(): Promise<LlmConfig | undefined> {
    if (!this.llmProvider) return this.config.llm;
    return (await this.llmProvider()) ?? this.config.llm;
  }

  async ask(principal: Principal, question: string, limit = 8): Promise<AskResult> {
    const terms = tokens(question);
    if (!terms.length) {
      return { answer: '', as_of_ms: Date.now(), sources: [], mode: 'extract' };
    }

    const candidates: { row: RecordRow; score: number }[] = [];
    for (const entity of ['transcript', 'memory', 'meeting', 'todo'] as const) {
      for (const row of await this.store.listRecords(principal.tenant_id, entity)) {
        const value = score(row, terms);
        if (value > 0) candidates.push({ row, score: value });
      }
    }
    candidates.sort((a, b) => b.score - a.score || b.row.updated_at - a.row.updated_at);
    const picked = candidates.slice(0, Math.max(1, limit));
    const sources = picked.map((item) => item.row.uid);
    const asOf = picked.reduce((latest, item) => Math.max(latest, item.row.updated_at), 0);
    const context = picked
      .map((item) => `[${item.row.entity}:${item.row.uid}] ${JSON.stringify(item.row.payload)}`)
      .join('\n')
      .slice(0, 16000);

    if (!context) {
      return {
        answer: 'Nothing in the mirrored memory matches that question yet.',
        as_of_ms: Date.now(),
        sources: [],
        mode: 'extract',
      };
    }

    const llm = await this.llm();
    if (!llm) {
      return {
        answer: context.slice(0, 1200),
        as_of_ms: asOf || Date.now(),
        sources,
        mode: 'extract',
      };
    }

    const response = await this.fetchImpl(`${llm.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${llm.apiKey}`,
      },
      body: JSON.stringify({
        model: llm.model,
        messages: [
          {
            role: 'system',
            content: 'Answer only from the supplied memory excerpts. Say when the memory is incomplete. Reply in the language of the question.',
          },
          { role: 'user', content: `Question: ${question}\n\nMemory:\n${context}` },
        ],
      }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`LLM answered HTTP ${response.status}`);
    const decoded = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const answer = decoded.choices?.[0]?.message?.content?.trim();
    if (!answer) throw new Error('LLM returned no answer');
    return { answer, as_of_ms: asOf || Date.now(), sources, mode: 'model' };
  }
}
