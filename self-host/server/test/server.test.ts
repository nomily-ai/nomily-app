import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import type { FastifyInstance } from 'fastify';

import { loadConfig, type Config } from '../src/config.js';
import { AuthService } from '../src/auth.js';
import { FsBlobStore } from '../src/blobs/blob.js';
import { MemoryStore } from '../src/store/store.js';
import { SyncService } from '../src/sync.js';
import { McpService, type Registry } from '../src/mcp.js';
import { WebhookService, signBody } from '../src/webhooks.js';
import { AskService } from '../src/ask.js';
import { buildServer } from '../src/http.js';
import type { Op, Principal } from '../src/types.js';

interface Harness {
  app: FastifyInstance;
  config: Config;
  store: MemoryStore;
  blobs: FsBlobStore;
  auth: AuthService;
  sync: SyncService;
  hooks: WebhookService;
  ask: AskService;
  mcp: McpService;
  dir: string;
}

const registry = JSON.parse(
  await readFile(new URL('../../docs/gateway-tools.json', import.meta.url), 'utf8'),
) as Registry;

let harness: Harness;

async function makeHarness(
  overrides: Record<string, string> = {},
  fetchImpl: typeof fetch = fetch,
): Promise<Harness> {
  const dir = await mkdtemp(join(tmpdir(), 'nomily-test-'));
  const config = loadConfig({
    STORE_DRIVER: 'memory',
    BLOB_DRIVER: 'fs',
    BLOB_DIR: join(dir, 'audio'),
    NOMILY_APP_SECRET: 'test-secret',
    NOMILY_ADMIN_EMAIL: 'admin@test.local',
    NOMILY_ADMIN_PASSWORD: 'password',
    LOG_LEVEL: 'error',
    ...overrides,
  } as NodeJS.ProcessEnv);
  const store = new MemoryStore();
  await store.init();
  const blobs = new FsBlobStore(config.blobDir);
  await blobs.init();
  const auth = new AuthService(store, config);
  const sync = new SyncService(store, blobs, config);
  const mcp = new McpService(store, registry);
  const hooks = new WebhookService(store, config, fetchImpl);
  const ask = new AskService(store, config);
  const app = buildServer({ config, store, blobs, auth, sync, mcp, hooks, ask });
  await auth.ensureAdminTenant();
  return { app, config, store, blobs, auth, sync, hooks, ask, mcp, dir };
}

async function dispose(h: Harness): Promise<void> {
  await h.app.close();
  await rm(h.dir, { recursive: true, force: true });
}

async function pair(h: Harness = harness, label = 'iPhone'): Promise<{ token: string; tenant_id: string; device_id: string }> {
  const login = await h.app.inject({
    method: 'POST', url: '/v1/admin/login',
    payload: { email: 'admin@test.local', password: 'password' },
  });
  assert.equal(login.statusCode, 200);
  const admin = login.json().token as string;
  const issued = await h.app.inject({
    method: 'POST', url: '/v1/admin/pairing', headers: { authorization: `Bearer ${admin}` }, payload: {},
  });
  assert.equal(issued.statusCode, 200);
  const paired = await h.app.inject({
    method: 'POST', url: '/v1/pair', payload: { code: issued.json().code, label },
  });
  assert.equal(paired.statusCode, 200);
  return paired.json();
}

function principal(tenantId: string): Principal {
  return {
    tenant_id: tenantId,
    actor: 'test',
    kind: 'device',
    scopes: ['read:memory', 'write:memory', 'full:transcripts'],
  };
}

function op(entity: Op['entity'], uid: string, payload: Record<string, unknown>, updatedAt = Date.now()): Op {
  return {
    tenant_id: 'ignored-by-server', entity, uid, kind: 'upsert', payload,
    updated_at: updatedAt, origin: 'device',
  };
}

beforeEach(async () => {
  harness = await makeHarness();
});

afterEach(async () => {
  await dispose(harness);
});

describe('config safety', () => {
  const local = { STORE_DRIVER: 'memory', BLOB_DRIVER: 'fs' } as NodeJS.ProcessEnv;
  it('refuses to boot in production without an explicit app secret', () => {
    assert.throws(
      () => loadConfig({ ...local, NODE_ENV: 'production', NOMILY_ADMIN_PASSWORD: 'x' } as NodeJS.ProcessEnv),
      /NOMILY_APP_SECRET is required/,
    );
    // A local run still gets a usable default.
    assert.equal(loadConfig({ ...local } as NodeJS.ProcessEnv).appSecret, 'dev-only-secret');
  });
});

describe('public surface', () => {
  it('serves health, ping and the full tool manifest', async () => {
    const health = await harness.app.inject({ method: 'GET', url: '/v1/health' });
    assert.equal(health.statusCode, 200);
    assert.equal(health.json().ok, true);
    assert.equal(health.json().bridgeVersion, '1.0.0');
    const ping = await harness.app.inject({ method: 'GET', url: '/v1/ping' });
    assert.equal(ping.json().pong, true);
    const manifest = await harness.app.inject({ method: 'GET', url: '/v1/manifest' });
    assert.equal(manifest.json().tools.length, 52);
  });

  it('rejects a bad pairing code and an unauthenticated RPC', async () => {
    const bad = await harness.app.inject({
      method: 'POST', url: '/v1/pair', payload: { code: 'AAAAAA', label: 'x' },
    });
    assert.equal(bad.statusCode, 400);
    const rpc = await harness.app.inject({
      method: 'POST', url: '/v1/mcp', payload: { jsonrpc: '2.0', id: 1, method: 'tools/list' },
    });
    assert.equal(rpc.statusCode, 401);
  });
});

describe('sync', () => {
  it('uses the tenant from the token, not from the body, and returns deltas', async () => {
    const device = await pair();
    const pushed = await harness.app.inject({
      method: 'POST', url: '/v1/sync/push',
      headers: { authorization: `Bearer ${device.token}` },
      payload: { ops: [op('memory', 'm1', { title: 'remember this' })] },
    });
    assert.equal(pushed.statusCode, 200);
    assert.equal(pushed.json().applied, 1);
    const stored = await harness.store.getRecord(device.tenant_id, 'memory', 'm1');
    assert.equal(stored?.tenant_id, device.tenant_id);

    const first = await harness.app.inject({
      method: 'GET', url: '/v1/sync/pull?since=0', headers: { authorization: `Bearer ${device.token}` },
    });
    assert.equal(first.json().ops.length, 1);
    assert.ok(first.json().as_of_ms > 0);
    const second = await harness.app.inject({
      method: 'GET', url: `/v1/sync/pull?since=${first.json().seq}`,
      headers: { authorization: `Bearer ${device.token}` },
    });
    assert.equal(second.json().ops.length, 0);
  });

  it('keeps the newer row when an older update arrives late', async () => {
    const device = await pair();
    await harness.sync.push(principal(device.tenant_id), [op('memory', 'm2', { title: 'newer' }, 2000)]);
    await harness.sync.push(principal(device.tenant_id), [op('memory', 'm2', { title: 'older' }, 1000)]);
    const row = await harness.store.getRecord(device.tenant_id, 'memory', 'm2');
    assert.equal(row?.payload.title, 'newer');
  });
});

describe('agent onboarding and server info', () => {
  async function adminToken(): Promise<string> {
    const login = await harness.app.inject({
      method: 'POST', url: '/v1/admin/login',
      payload: { email: 'admin@test.local', password: 'password' },
    });
    return login.json().token as string;
  }

  it('publishes capabilities without credentials for the phone info card', async () => {
    const info = await harness.app.inject({ method: 'GET', url: '/v1/info' });
    assert.equal(info.statusCode, 200);
    const body = info.json();
    assert.equal(body.name, 'Nomily self-hosted');
    const ids = (body.capabilities as { id: string }[]).map((c) => c.id);
    assert.ok(ids.includes('audio'));
    assert.ok(ids.includes('tools'));
    assert.ok(ids.includes('webhooks'));
    assert.equal(body.limits.tenantQuotaBytes, 20 * 1024 ** 3);
  });

  it('bootstraps an agent key and returns ready-to-paste MCP configs', async () => {
    const token = await adminToken();
    const boot = await harness.app.inject({
      method: 'POST', url: '/v1/admin/agent/bootstrap',
      headers: { authorization: `Bearer ${token}` },
      payload: { name: 'Cursor on laptop' },
    });
    assert.equal(boot.statusCode, 200);
    const body = boot.json();
    assert.match(body.key as string, /^nmi_/);
    assert.match(body.endpoint as string, /\/v1\/mcp$/);
    const configs = body.configs as Record<string, unknown>;
    const claude = configs.claudeDesktop as { mcpServers: Record<string, { url: string; headers: Record<string, string> }> };
    assert.equal(claude.mcpServers.nomily.url, body.endpoint);
    assert.equal(claude.mcpServers.nomily.headers.Authorization, `Bearer ${body.key}`);

    // The key actually works against /v1/mcp.
    const ping = await harness.app.inject({
      method: 'POST', url: '/v1/mcp', headers: { authorization: `Bearer ${body.key}` },
      payload: { jsonrpc: '2.0', id: 1, method: 'ping' },
    });
    assert.equal(ping.statusCode, 200);
    assert.deepEqual(ping.json().result, {});
  });

  it('guards agent bootstrap behind the admin session', async () => {
    const boot = await harness.app.inject({
      method: 'POST', url: '/v1/admin/agent/bootstrap', payload: { name: 'nope' },
    });
    assert.equal(boot.statusCode, 403);
  });

  it('manages webhooks and records automation deliveries', async () => {
    const device = await pair();
    const token = await adminToken();
    const headers = { authorization: `Bearer ${token}` };

    const created = await harness.app.inject({
      method: 'POST', url: '/v1/admin/webhooks', headers,
      payload: { url: 'https://example.test/hook', events: ['audio.ready'] },
    });
    assert.equal(created.statusCode, 200);
    assert.match(created.json().secret as string, /^[0-9a-f]{64}$/);

    const listed = await harness.app.inject({ method: 'GET', url: '/v1/admin/webhooks', headers });
    assert.equal(listed.json().items.length, 1);

    // Uploading audio emits audio.ready, which fans out a delivery to the hook.
    const audioBytes = Buffer.from('12345678');
    const sha = createHash('sha256').update(audioBytes).digest('hex');
    const begun = await harness.app.inject({
      method: 'POST', url: '/v1/audio/uploads', headers: { authorization: `Bearer ${device.token}` },
      payload: { sha256: sha, size: audioBytes.length, filename: 'a.ogg', mime: 'audio/ogg' },
    });
    const upload = begun.json();
    await harness.app.inject({
      method: 'PUT', url: `/v1/audio/uploads/${upload.id}/chunks/0`,
      headers: { authorization: `Bearer ${device.token}`, 'content-type': 'application/octet-stream' },
      payload: audioBytes,
    });
    await harness.app.inject({
      method: 'POST', url: `/v1/audio/uploads/${upload.id}/complete`,
      headers: { authorization: `Bearer ${device.token}` }, payload: {},
    });
    await harness.hooks.drain();

    const automation = await harness.app.inject({ method: 'GET', url: '/v1/admin/automation', headers });
    assert.equal(automation.statusCode, 200);
    assert.ok(automation.json().items.length >= 1);
    assert.ok(automation.json().eventTypes.includes('audio.ready'));

    const revoke = await harness.app.inject({
      method: 'DELETE', url: `/v1/admin/webhooks/${created.json().webhook.id}`, headers,
    });
    assert.equal(revoke.statusCode, 200);
  });

  it('reports the service accounts behind the capabilities', async () => {
    const info = await harness.app.inject({ method: 'GET', url: '/v1/info' });
    const body = info.json();
    // No SMTP relay is configured in the harness, so mail exists but is off —
    // the phone shows it as "off" instead of failing when a transcript is done.
    const mail = (body.capabilities as { id: string; enabled: boolean }[])
      .find((c) => c.id === 'mail');
    assert.ok(mail, 'a mail capability is always advertised');
    assert.equal(mail.enabled, false);

    const ids = (body.accounts as { id: string }[]).map((a) => a.id);
    assert.deepEqual(ids, ['mail', 'llm', 'records', 'audio-store']);
    const records = (body.accounts as { id: string; configured: boolean; value: string }[])
      .find((a) => a.id === 'records');
    assert.equal(records?.configured, true);
    assert.equal(records?.value, 'memory');
  });

  it('reports per-tenant usage and refuses without a token', async () => {
    const anonymous = await harness.app.inject({ method: 'GET', url: '/v1/status' });
    assert.equal(anonymous.statusCode, 401);

    const device = await pair();
    const headers = { authorization: `Bearer ${device.token}` };

    const before = await harness.app.inject({ method: 'GET', url: '/v1/status', headers });
    assert.equal(before.statusCode, 200);
    assert.equal(before.json().used_bytes, 0);
    assert.equal(before.json().clip_count, 0);
    assert.equal(typeof before.json().quota_bytes, 'number');

    const audioBytes = Buffer.from('0123456789');
    const sha = createHash('sha256').update(audioBytes).digest('hex');
    const begun = await harness.app.inject({
      method: 'POST', url: '/v1/audio/uploads', headers,
      payload: { sha256: sha, size: audioBytes.length, filename: 'u.ogg', mime: 'audio/ogg' },
    });
    const upload = begun.json();
    await harness.app.inject({
      method: 'PUT', url: `/v1/audio/uploads/${upload.id}/chunks/0`,
      headers: { ...headers, 'content-type': 'application/octet-stream' },
      payload: audioBytes,
    });
    await harness.app.inject({
      method: 'POST', url: `/v1/audio/uploads/${upload.id}/complete`,
      headers, payload: {},
    });

    const after = await harness.app.inject({ method: 'GET', url: '/v1/status', headers });
    assert.equal(after.json().used_bytes, audioBytes.length);
    assert.equal(after.json().audio_clip_count, 1);
    assert.ok(after.json().last_upload_at > 0);
  });
});

describe('mcp', () => {
  it('lists tools and honours scopes', async () => {
    const device = await pair();
    const list = await harness.app.inject({
      method: 'POST', url: '/v1/mcp', headers: { authorization: `Bearer ${device.token}` },
      payload: { jsonrpc: '2.0', id: 1, method: 'tools/list' },
    });
    assert.equal(list.json().result.tools.length, 52);

    const admin = await harness.app.inject({
      method: 'POST', url: '/v1/admin/login',
      payload: { email: 'admin@test.local', password: 'password' },
    });
    const created = await harness.app.inject({
      method: 'POST', url: '/v1/admin/integrations',
      headers: { authorization: `Bearer ${admin.json().token}` },
      payload: { name: 'readonly agent', scopes: ['read:memory'] },
    });
    const denied = await harness.app.inject({
      method: 'POST', url: '/v1/mcp', headers: { authorization: `Bearer ${created.json().key}` },
      payload: {
        jsonrpc: '2.0', id: 2, method: 'tools/call',
        params: { name: 'create_memory', arguments: { title: 'nope' } },
      },
    });
    assert.equal(denied.json().error.code, -32001);
    assert.equal(denied.json().error.data.requiredScope, 'write:memory');
  });

  it('queues writes for the phone and clears them when the phone applies', async () => {
    const device = await pair();
    const call = await harness.app.inject({
      method: 'POST', url: '/v1/mcp', headers: { authorization: `Bearer ${device.token}` },
      payload: {
        jsonrpc: '2.0', id: 7, method: 'tools/call',
        params: { name: 'create_memory', arguments: { title: 'from an agent' } },
      },
    });
    assert.equal(call.json().result.status, 'queued');
    const pendingUid = call.json().result.pending_uid as string;

    const pulled = await harness.app.inject({
      method: 'GET', url: '/v1/sync/pull?since=0', headers: { authorization: `Bearer ${device.token}` },
    });
    const queued = pulled.json().ops.find((row: Op) => row.entity === 'pending_call');
    assert.equal(queued.payload.tool, 'create_memory');

    const applied = await harness.app.inject({
      method: 'POST', url: `/v1/sync/pending/${pendingUid}/apply`,
      headers: { authorization: `Bearer ${device.token}` }, payload: {},
    });
    assert.equal(applied.json().ok, true);
    assert.equal(await harness.store.getRecord(device.tenant_id, 'pending_call', pendingUid), null);
  });

  it('serves read tools from the mirror', async () => {
    const device = await pair();
    await harness.sync.push(principal(device.tenant_id), [
      op('transcript', 't1', { text: 'the quick brown fox', clip_uid: 'c1' }),
      op('memory', 'm3', { title: 'a decision', kind: 'decision' }),
      op('todo', 'd1', { title: 'open loop', done: false }),
    ]);
    const search = await harness.app.inject({
      method: 'POST', url: '/v1/mcp', headers: { authorization: `Bearer ${device.token}` },
      payload: {
        jsonrpc: '2.0', id: 3, method: 'tools/call',
        params: { name: 'search_evidence', arguments: { query: 'quick brown' } },
      },
    });
    assert.equal(search.json().result.items.length, 1);
    const loops = await harness.mcp.call(principal(device.tenant_id), 'get_open_loops', {});
    assert.equal((loops.items as unknown[]).length, 1);
  });
});

describe('read tools served from the mirror', () => {
  it('answers search, timeline and single-item reads instead of the fallback note', async () => {
    const device = await pair();
    const p = principal(device.tenant_id);
    await harness.sync.push(p, [
      op('memory', 'mem-1', { text: 'decided to ship on Friday', kind: 'decision', importance: 3 }),
      op('transcript', 'tr-1', { text: 'meeting notes about shipping', clip_uid: 'clip-1' }),
      op('todo', 'td-1', { title: 'ship it', done: false }),
      op('card', 'cd-1', { type: 'note', title: 'a card', body: 'body' }),
      op('person', 'ps-1', { name: 'Nia' }),
      op('meeting', 'mt-1', { title: 'ship sync', text: 'shipping plan' }),
    ]);

    const call = async (name: string, args: Record<string, unknown> = {}) =>
      (await harness.app.inject({
        method: 'POST', url: '/v1/mcp', headers: { authorization: `Bearer ${device.token}` },
        payload: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } },
      })).json().result as Record<string, unknown>;

    assert.ok(((await call('search_memories', { query: 'ship' })).items as unknown[]).length >= 1);
    assert.equal(((await call('search_transcripts', { query: 'meeting notes' })).items as unknown[]).length, 1);
    assert.ok(((await call('search_meetings', { query: 'ship' })).items as unknown[]).length >= 1);
    assert.equal(((await call('read_todo', { id: 'td-1' })).item as Record<string, unknown>)?.title, 'ship it');
    assert.equal(((await call('read_card', { id: 'cd-1' })).item as Record<string, unknown>)?.title, 'a card');
    assert.equal(((await call('read_person', { id: 'ps-1' })).item as Record<string, unknown>)?.name, 'Nia');
    assert.ok(((await call('get_timeline', {})).items as unknown[]).length >= 6);
    assert.ok(!String(JSON.stringify(await call('get_timeline', {}))).includes('not served'));
  });

  it('renders a template and reports style / long-term / rejected state', async () => {
    const device = await pair();
    const p = principal(device.tenant_id);
    await harness.sync.push(p, [
      op('library_item', 'tpl-1', { kind: 'template', key: 'daily', body: 'Day:\n{{transcript}}' }),
      op('memory', 'lt-1', { kind: 'long_term', topic: 'preferences', summary: 'likes tea' }),
      op('memory', 'sty-1', { kind: 'conversation_style', name: 'concise' }),
      op('memory', 'rej-1', { text: 'dropped', status: 'rejected' }),
    ]);
    const rendered = await harness.mcp.call(p, 'render_template_prompt', {
      template_key: 'daily', transcript: 'stood up at 9',
    });
    assert.match(String(rendered.prompt), /stood up at 9/);
    assert.ok(!String(rendered.prompt).includes('{{transcript}}'));
    assert.ok(((await harness.mcp.call(p, 'get_long_term_memory', { topic: 'preferences' })).items as unknown[]).length, 1);
    assert.equal(((await harness.mcp.call(p, 'get_conversation_style', {})).style as Record<string, unknown>)?.name, 'concise');
    assert.equal(((await harness.mcp.call(p, 'list_rejected_memories', {})).items as unknown[]).length, 1);
  });
});

describe('admin console', () => {
  async function adminToken(): Promise<string> {
    const login = await harness.app.inject({
      method: 'POST', url: '/v1/admin/login',
      payload: { email: 'admin@test.local', password: 'password' },
    });
    return login.json().token as string;
  }

  it('serves the console page and refuses admin routes without a session', async () => {
    const page = await harness.app.inject({ method: 'GET', url: '/admin' });
    assert.equal(page.statusCode, 200);
    assert.match(page.headers['content-type'] as string, /text\/html/);
    assert.match(page.body, /Nomily 控制台/);

    const guarded = await harness.app.inject({ method: 'GET', url: '/v1/admin/overview' });
    assert.equal(guarded.statusCode, 403);

    const forged = await harness.app.inject({
      method: 'GET', url: '/v1/admin/devices', headers: { authorization: 'Bearer not.a.token' },
    });
    assert.equal(forged.statusCode, 403);
  });

  it('summarises the account without leaking token hashes', async () => {
    await pair();
    const token = await adminToken();
    const headers = { authorization: `Bearer ${token}` };

    const overview = await harness.app.inject({ method: 'GET', url: '/v1/admin/overview', headers });
    assert.equal(overview.statusCode, 200);
    assert.equal(overview.json().counts.devices, 1);
    assert.equal(overview.json().server.storeDriver, 'memory');
    assert.equal(overview.json().tenant.email, 'admin@test.local');

    const devices = await harness.app.inject({ method: 'GET', url: '/v1/admin/devices', headers });
    assert.equal(devices.statusCode, 200);
    assert.equal(devices.json().items.length, 1);
    assert.equal(devices.json().items[0].token_hash, undefined);
  });

  it('revokes a device so its token stops working', async () => {
    const device = await pair();
    const token = await adminToken();
    const headers = { authorization: `Bearer ${token}` };

    const listed = await harness.app.inject({ method: 'GET', url: '/v1/admin/devices', headers });
    const id = listed.json().items[0].id as string;

    const revoked = await harness.app.inject({
      method: 'POST', url: `/v1/admin/devices/${id}/revoke`, headers, payload: {},
    });
    assert.equal(revoked.statusCode, 200);

    const after = await harness.app.inject({
      method: 'GET', url: '/v1/clips', headers: { authorization: `Bearer ${device.token}` },
    });
    assert.equal(after.statusCode, 401);
  });

  it('frees clip audio but keeps the row as text only', async () => {
    const device = await pair();
    const bytes = Buffer.from('audio to purge');
    const sha = createHash('sha256').update(bytes).digest('hex');
    const auth = { authorization: `Bearer ${device.token}` };

    const begun = await harness.app.inject({
      method: 'POST', url: '/v1/audio/uploads', headers: auth,
      payload: { sha256: sha, size: bytes.length, filename: 'p.ogg', mime: 'audio/ogg' },
    });
    const upload = begun.json();
    await harness.app.inject({
      method: 'PUT', url: `/v1/audio/uploads/${upload.id}/chunks/0`,
      headers: { ...auth, 'content-type': 'application/octet-stream' }, payload: bytes,
    });
    await harness.app.inject({
      method: 'POST', url: `/v1/audio/uploads/${upload.id}/complete`, headers: auth, payload: {},
    });

    const token = await adminToken();
    const adminHeaders = { authorization: `Bearer ${token}` };
    const purged = await harness.app.inject({
      method: 'DELETE', url: `/v1/admin/clips/${upload.id}`, headers: adminHeaders,
    });
    assert.equal(purged.statusCode, 200);

    const clip = await harness.store.getClip(device.tenant_id, upload.id);
    assert.equal(clip?.status, 'text_only');
    const playback = await harness.app.inject({
      method: 'GET', url: `/v1/audio/${upload.id}`, headers: auth,
    });
    assert.equal(playback.statusCode, 404);
  });

  it('creates and revokes an integration key', async () => {
    const token = await adminToken();
    const headers = { authorization: `Bearer ${token}` };

    const created = await harness.app.inject({
      method: 'POST', url: '/v1/admin/integrations', headers,
      payload: { name: 'Cursor', scopes: ['read:memory'] },
    });
    assert.equal(created.statusCode, 200);
    assert.match(created.json().key as string, /^nmi_/);

    const listed = await harness.app.inject({ method: 'GET', url: '/v1/admin/integrations', headers });
    const id = listed.json().items[0].id as string;
    assert.equal(listed.json().items[0].key_hash, undefined);

    const revoked = await harness.app.inject({
      method: 'POST', url: `/v1/admin/integrations/${id}/revoke`, headers, payload: {},
    });
    assert.equal(revoked.statusCode, 200);
    const after = await harness.app.inject({ method: 'GET', url: '/v1/admin/integrations', headers });
    assert.equal(after.json().items[0].revoked, true);
  });
});

describe('console accounts and service settings', () => {
  async function tokenFor(email: string, password: string): Promise<string> {
    const res = await harness.app.inject({
      method: 'POST', url: '/v1/admin/login', payload: { email, password },
    });
    return res.statusCode === 200 ? (res.json().token as string) : '';
  }
  const owner = async () => ({ authorization: `Bearer ${await tokenFor('admin@test.local', 'password')}` });

  it('changes the sign-in address only when the current password comes with it', async () => {
    const headers = await owner();
    const wrong = await harness.app.inject({
      method: 'PATCH', url: '/v1/admin/me', headers,
      payload: { email: 'next@test.local', password: 'not-the-password' },
    });
    assert.equal(wrong.statusCode, 403);

    const ok = await harness.app.inject({
      method: 'PATCH', url: '/v1/admin/me', headers,
      payload: { email: 'next@test.local', password: 'password' },
    });
    assert.equal(ok.statusCode, 200);
    assert.equal(ok.json().email, 'next@test.local');

    // The address is the login, so the old one must stop working.
    assert.notEqual(await tokenFor('next@test.local', 'password'), '');
    assert.equal(await tokenFor('admin@test.local', 'password'), '');

    // …and the tenant's display address follows instead of going stale.
    const me = await harness.app.inject({ method: 'GET', url: '/v1/admin/me', headers });
    assert.equal(me.json().email, 'next@test.local');
    assert.equal(me.json().tenant.email, 'next@test.local');
  });

  it('rotates the password and invalidates every older session', async () => {
    const headers = await owner();
    const changed = await harness.app.inject({
      method: 'POST', url: '/v1/admin/me/password', headers,
      payload: { currentPassword: 'password', newPassword: 'a-longer-password' },
    });
    assert.equal(changed.statusCode, 200);
    const fresh = changed.json().token as string;
    assert.ok(fresh);

    const stale = await harness.app.inject({ method: 'GET', url: '/v1/admin/me', headers });
    assert.equal(stale.statusCode, 403);
    const works = await harness.app.inject({
      method: 'GET', url: '/v1/admin/me', headers: { authorization: `Bearer ${fresh}` },
    });
    assert.equal(works.statusCode, 200);
  });

  it('gives a new account its own space and no owner privileges', async () => {
    const headers = await owner();
    const created = await harness.app.inject({
      method: 'POST', url: '/v1/admin/users', headers,
      payload: { email: 'mate@test.local', password: 'mate-password', role: 'viewer' },
    });
    assert.equal(created.statusCode, 200);

    const mate = { authorization: `Bearer ${await tokenFor('mate@test.local', 'mate-password')}` };
    const mine = await harness.app.inject({ method: 'GET', url: '/v1/admin/overview', headers });
    const theirs = await harness.app.inject({ method: 'GET', url: '/v1/admin/overview', headers: mate });
    assert.equal(theirs.statusCode, 200);
    assert.notEqual(theirs.json().tenant.id, mine.json().tenant.id);

    for (const url of ['/v1/admin/users', '/v1/admin/settings']) {
      const refused = await harness.app.inject({ method: 'GET', url, headers: mate });
      assert.equal(refused.statusCode, 403, url);
    }
  });

  it('reuses the space an address left behind instead of colliding on it', async () => {
    const headers = await owner();
    const create = async () => harness.app.inject({
      method: 'POST', url: '/v1/admin/users', headers,
      payload: { email: 'again@test.local', password: 'again-password', role: 'viewer' },
    });

    const first = await create();
    assert.equal(first.statusCode, 200);
    const tenantId = first.json().tenantId as string;

    const removed = await harness.app.inject({
      method: 'DELETE', url: `/v1/admin/users/${first.json().id}`, headers,
    });
    assert.equal(removed.statusCode, 200);

    // Deleting the account keeps the tenant, and tenants.email is unique, so a
    // second create for the same address must adopt that row rather than 500.
    const second = await create();
    assert.equal(second.statusCode, 200);
    assert.equal(second.json().tenantId, tenantId);
  });

  it('saves model and mail settings, hides the key, and clears back to the environment', async () => {
    const headers = await owner();
    const saved = await harness.app.inject({
      method: 'PUT', url: '/v1/admin/settings', headers,
      payload: {
        llm: { baseUrl: 'https://llm.example.com/v1/', model: 'probe-model', apiKey: 'sk-secret-value' },
        mail: { relayUrl: 'smtp://relay.example.com:25', from: 'noreply@test.local' },
      },
    });
    assert.equal(saved.statusCode, 200);
    assert.equal(saved.json().llm.baseUrl, 'https://llm.example.com/v1');
    assert.equal(saved.json().llm.hasKey, true);
    assert.equal(saved.body.includes('sk-secret-value'), false);

    const overview = await harness.app.inject({ method: 'GET', url: '/v1/admin/overview', headers });
    assert.equal(overview.json().server.llmModel, 'probe-model');
    assert.equal(overview.json().server.mailReady, true);

    await harness.app.inject({
      method: 'PUT', url: '/v1/admin/settings', headers,
      payload: { llm: { baseUrl: '', model: '', apiKey: '' }, mail: { relayUrl: '', from: '' } },
    });
    const cleared = await harness.app.inject({ method: 'GET', url: '/v1/admin/settings', headers });
    assert.equal(cleared.json().llm.baseUrl, '');
    assert.equal(cleared.json().llm.hasKey, false);
    assert.equal(cleared.json().mail.relayUrl, '');
  });
});

describe('audio', () => {
  /** Upload once so range tests do not each re-implement the chunk dance. */
  async function uploadClip(bytes: Buffer): Promise<{ id: string; headers: Record<string, string> }> {
    const device = await pair();
    const headers = { authorization: `Bearer ${device.token}` };
    const sha = createHash('sha256').update(bytes).digest('hex');
    const begun = await harness.app.inject({
      method: 'POST', url: '/v1/audio/uploads', headers,
      payload: { sha256: sha, size: bytes.length, filename: 'a.ogg', mime: 'audio/ogg' },
    });
    const upload = begun.json();
    const chunkSize = upload.chunk_size as number;
    for (let i = 0; i * chunkSize < bytes.length; i += 1) {
      const part = bytes.subarray(i * chunkSize, Math.min((i + 1) * chunkSize, bytes.length));
      await harness.app.inject({
        method: 'PUT', url: `/v1/audio/uploads/${upload.id}/chunks/${i}`,
        headers: { ...headers, 'content-type': 'application/octet-stream' },
        payload: part,
      });
    }
    await harness.app.inject({
      method: 'POST', url: `/v1/audio/uploads/${upload.id}/complete`, headers, payload: {},
    });
    return { id: upload.id as string, headers };
  }

  it('answers range requests so the phone can seek while streaming', async () => {
    const bytes = Buffer.from('0123456789abcdefghij');
    const { id, headers } = await uploadClip(bytes);

    const middle = await harness.app.inject({
      method: 'GET', url: `/v1/audio/${id}`, headers: { ...headers, range: 'bytes=2-5' },
    });
    assert.equal(middle.statusCode, 206);
    assert.equal(middle.headers['accept-ranges'], 'bytes');
    assert.equal(middle.headers['content-range'], `bytes 2-5/${bytes.length}`);
    assert.equal(middle.rawPayload.toString(), '2345');

    // AVPlayer's opening probe.
    const probe = await harness.app.inject({
      method: 'GET', url: `/v1/audio/${id}`, headers: { ...headers, range: 'bytes=0-1' },
    });
    assert.equal(probe.statusCode, 206);
    assert.equal(probe.rawPayload.length, 2);

    const suffix = await harness.app.inject({
      method: 'GET', url: `/v1/audio/${id}`, headers: { ...headers, range: 'bytes=-4' },
    });
    assert.equal(suffix.statusCode, 206);
    assert.equal(suffix.rawPayload.toString(), 'ghij');

    // Open-ended range runs to the end.
    const tail = await harness.app.inject({
      method: 'GET', url: `/v1/audio/${id}`, headers: { ...headers, range: 'bytes=18-' },
    });
    assert.equal(tail.statusCode, 206);
    assert.equal(tail.rawPayload.toString(), 'ij');

    const past = await harness.app.inject({
      method: 'GET', url: `/v1/audio/${id}`, headers: { ...headers, range: `bytes=${bytes.length}-` },
    });
    assert.equal(past.statusCode, 416);
    assert.equal(past.headers['content-range'], `bytes */${bytes.length}`);

    const head = await harness.app.inject({
      method: 'HEAD', url: `/v1/audio/${id}`, headers,
    });
    assert.equal(head.statusCode, 200);
    assert.equal(head.headers['content-length'], String(bytes.length));
    assert.equal(head.rawPayload.length, 0);
  });

  it('uploads in chunks, verifies the hash and streams the audio back', async () => {
    const device = await pair();
    const bytes = Buffer.alloc(5 * 1024 * 1024, 7);
    const sha = createHash('sha256').update(bytes).digest('hex');
    const headers = { authorization: `Bearer ${device.token}` };

    const begun = await harness.app.inject({
      method: 'POST', url: '/v1/audio/uploads', headers,
      payload: { sha256: sha, size: bytes.length, filename: 'a.ogg', mime: 'audio/ogg' },
    });
    assert.equal(begun.statusCode, 200);
    const upload = begun.json();
    assert.equal(upload.received.length, 0);

    const chunkSize = upload.chunk_size as number;
    for (let i = 0; i * chunkSize < bytes.length; i += 1) {
      const part = bytes.subarray(i * chunkSize, Math.min((i + 1) * chunkSize, bytes.length));
      const chunk = await harness.app.inject({
        method: 'PUT', url: `/v1/audio/uploads/${upload.id}/chunks/${i}`,
        headers: { ...headers, 'content-type': 'application/octet-stream' },
        payload: part,
      });
      assert.equal(chunk.statusCode, 200);
    }
    const status = await harness.app.inject({
      method: 'GET', url: `/v1/audio/uploads/${upload.id}`, headers,
    });
    assert.equal(status.json().received.length, 2);

    const complete = await harness.app.inject({
      method: 'POST', url: `/v1/audio/uploads/${upload.id}/complete`, headers, payload: {},
    });
    assert.equal(complete.statusCode, 200);
    assert.equal(complete.json().sha256, sha);

    const download = await harness.app.inject({
      method: 'GET', url: `/v1/audio/${upload.id}`, headers,
    });
    assert.equal(download.statusCode, 200);
    assert.equal(download.rawPayload.length, bytes.length);

    const badDelete = await harness.app.inject({
      method: 'DELETE', url: `/v1/audio/${upload.id}`, headers,
    });
    assert.equal(badDelete.statusCode, 400);
    const deleted = await harness.app.inject({
      method: 'DELETE', url: `/v1/audio/${upload.id}?scope=cloud`, headers,
    });
    assert.equal(deleted.statusCode, 200);
    assert.equal((await harness.store.getClip(device.tenant_id, upload.id))?.status, 'deleted');
  });

  it('rejects a corrupt file', async () => {
    const device = await pair();
    const bytes = Buffer.from('small audio');
    const headers = { authorization: `Bearer ${device.token}` };
    const begun = await harness.app.inject({
      method: 'POST', url: '/v1/audio/uploads', headers,
      payload: { sha256: 'a'.repeat(64), size: bytes.length, filename: 'x.ogg' },
    });
    const upload = begun.json();
    await harness.app.inject({
      method: 'PUT', url: `/v1/audio/uploads/${upload.id}/chunks/0`,
      headers: { ...headers, 'content-type': 'application/octet-stream' }, payload: bytes,
    });
    const complete = await harness.app.inject({
      method: 'POST', url: `/v1/audio/uploads/${upload.id}/complete`, headers, payload: {},
    });
    assert.equal(complete.statusCode, 400);
    assert.match(complete.json().error, /sha256 mismatch/);
  });

  it('refuses an upload that would exceed the tenant quota', async () => {
    const small = await makeHarness({ NOMILY_TENANT_QUOTA: '1' });
    try {
      const device = await pair(small);
      const rejected = await small.app.inject({
        method: 'POST', url: '/v1/audio/uploads',
        headers: { authorization: `Bearer ${device.token}` },
        payload: { sha256: 'b'.repeat(64), size: 200, filename: 'x.ogg' },
      });
      assert.equal(rejected.statusCode, 507);
      assert.match(rejected.json().error, /quota/);
    } finally {
      await dispose(small);
    }
  });
});

describe('webhooks and ask', () => {
  it('signs deliveries with the per-hook secret', async () => {
    const calls: { signature: string; event: string; body: string }[] = [];
    const hooked = await makeHarness({}, async (_url, init) => {
      calls.push({
        signature: String((init?.headers as Record<string, string>)['x-nomily-signature']),
        event: String((init?.headers as Record<string, string>)['x-nomily-event']),
        body: String(init?.body),
      });
      return new Response('', { status: 200 });
    });
    try {
      const device = await pair(hooked);
      const hook = await hooked.hooks.register(
        principal(device.tenant_id), 'https://example.test/hook', ['memory.created'],
      );
      await hooked.hooks.drain();
      await hooked.sync.push(principal(device.tenant_id), [op('memory', 'hooked', { title: 'webhook test' })]);
      const sent = await hooked.hooks.drain();
      assert.equal(sent, 1);
      assert.equal(calls.length, 1);
      assert.equal(calls[0].event, 'memory.created');
      assert.equal(calls[0].signature, signBody(calls[0].body, hook.secret));
      assert.equal((await hooked.hooks.dead(principal(device.tenant_id))).length, 0);
    } finally {
      await dispose(hooked);
    }
  });

  it('marks the freshness of an answer and uses a configured model', async () => {
    const device = await pair();
    const updated = 1_700_000_000_000;
    await harness.sync.push(principal(device.tenant_id), [
      op('transcript', 'asked', { text: 'Paris is the capital of France' }, updated),
    ]);
    const answer = await harness.ask.ask(principal(device.tenant_id), 'capital of France');
    assert.equal(answer.mode, 'extract');
    assert.equal(answer.as_of_ms, updated);
    assert.ok(answer.sources.includes('asked'));

    const withModel = await makeHarness({
      NOMILY_LLM_BASE_URL: 'https://llm.test/v1',
      NOMILY_LLM_KEY: 'k',
      NOMILY_LLM_MODEL: 'test-model',
    });
    try {
      const askWithModel = new AskService(withModel.store, withModel.config, async () =>
        new Response(JSON.stringify({ choices: [{ message: { content: 'Paris' } }] }), { status: 200 }));
      await withModel.store.applyOp({
        ...op('transcript', 't9', { text: 'Paris is the capital of France' }, updated),
        tenant_id: device.tenant_id,
      });
      const modelAnswer = await askWithModel.ask(principal(device.tenant_id), 'capital of France');
      assert.equal(modelAnswer.mode, 'model');
      assert.equal(modelAnswer.answer, 'Paris');
    } finally {
      await dispose(withModel);
    }
  });
});
