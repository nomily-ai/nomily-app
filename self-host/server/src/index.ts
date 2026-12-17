import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { loadConfig, type Config } from './config.js';
import { AuthService } from './auth.js';
import { SettingsService } from './settings.js';
import { FsBlobStore, MinioBlobStore, type BlobStore } from './blobs/blob.js';
import { MemoryStore } from './store/store.js';
import { PostgresStore } from './store/postgres.js';
import { SyncService } from './sync.js';
import { McpService, type Registry } from './mcp.js';
import { WebhookService } from './webhooks.js';
import { AskService } from './ask.js';
import { ShareService } from './shares.js';
import { buildServer } from './http.js';
import type { Store } from './store/store.js';
import { log } from './log.js';

export async function makeStore(config: Config): Promise<Store> {
  const store = config.storeDriver === 'memory'
    ? new MemoryStore()
    : new PostgresStore(config.databaseUrl);
  await store.init();
  return store;
}

export async function makeBlobs(config: Config): Promise<BlobStore> {
  let blobs: BlobStore;
  if (config.blobDriver === 'fs') {
    blobs = new FsBlobStore(config.blobDir);
  } else {
    const url = new URL(config.s3Endpoint);
    blobs = new MinioBlobStore({
      endPoint: url.hostname,
      port: Number(url.port || (url.protocol === 'https:' ? 443 : 80)),
      useSSL: url.protocol === 'https:',
      accessKey: config.s3AccessKey,
      secretKey: config.s3SecretKey,
      bucket: config.s3Bucket,
    });
  }
  await blobs.init();
  return blobs;
}

export async function loadRegistry(): Promise<Registry> {
  const url = new URL('../../docs/gateway-tools.json', import.meta.url);
  return JSON.parse(await readFile(url, 'utf8')) as Registry;
}

/** Shared chat completion for tools that need a model (e.g. summarize_window). */
export function makeCompleter(settings: SettingsService): (prompt: string) => Promise<string | null> {
  return async (prompt: string): Promise<string | null> => {
    const llm = await settings.llm();
    if (!llm) return null;
    const response = await fetch(`${llm.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${llm.apiKey}` },
      body: JSON.stringify({
        model: llm.model,
        messages: [{ role: 'user', content: prompt }],
      }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`LLM answered HTTP ${response.status}`);
    const decoded = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    return decoded.choices?.[0]?.message?.content?.trim() ?? null;
  };
}

async function main(): Promise<void> {
  const config = loadConfig();
  const store = await makeStore(config);
  const blobs = await makeBlobs(config);
  const registry = await loadRegistry();
  const auth = new AuthService(store, config);
  const settings = new SettingsService(store, config);
  const sync = new SyncService(store, blobs, config);
  const mcp = new McpService(store, registry, makeCompleter(settings));
  const hooks = new WebhookService(store, config);
  const ask = new AskService(store, config, fetch, () => settings.llm());
  const shares = new ShareService(store, sync, config);
  const app = buildServer({ config, store, blobs, auth, sync, mcp, hooks, ask, settings, shares });

  await auth.ensureAdminTenant();
  await app.listen({ host: '0.0.0.0', port: config.port });
  hooks.start();

  const retention = setInterval(() => {
    void sync.sweepRetention().catch((error) => log.error('sync', 'retention sweep failed', { error: String(error) }));
  }, 60 * 60 * 1000);
  retention.unref();

  log.info('http', 'listening', {
    port: config.port,
    publicUrl: config.publicUrl,
    store: config.storeDriver,
    blobs: config.blobDriver,
    tools: registry.tools.length,
  });

  const stop = async (): Promise<void> => {
    hooks.stop();
    clearInterval(retention);
    await app.close();
    if (store instanceof PostgresStore) await store.close();
    process.exit(0);
  };
  process.on('SIGINT', () => void stop());
  process.on('SIGTERM', () => void stop());
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void main().catch((error) => {
    log.error('http', 'startup failed', { error: String(error) });
    process.exit(1);
  });
}
