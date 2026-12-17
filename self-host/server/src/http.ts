import { readFileSync } from 'node:fs';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import type { Config } from './config.js';
import { mailDomain } from './config.js';
import { AuthService, hashPassword, roleAtLeast, verifyPassword } from './auth.js';
import { SettingsService } from './settings.js';
import type { Store } from './store/store.js';
import type { BlobStore } from './blobs/blob.js';
import type { SyncService, QuotaExceeded } from './sync.js';
import type { McpService } from './mcp.js';
import type { WebhookService } from './webhooks.js';
import type { AskService } from './ask.js';
import { ShareService } from './shares.js';
import type { AdminRole, AdminUser, Clip, Op, Principal, Scope, Tenant } from './types.js';
import { ADMIN_ROLES } from './types.js';
import { log } from './log.js';

export interface Services {
  config: Config;
  store: Store;
  blobs: BlobStore;
  auth: AuthService;
  sync: SyncService;
  mcp: McpService;
  hooks: WebhookService;
  ask: AskService;
  settings?: SettingsService;
  shares?: ShareService;
}

interface RpcBody {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: { name?: string; arguments?: Record<string, unknown> };
}

/**
 * Read once at boot. `src/http.ts` and `dist/http.js` are both one level below
 * the server root, so the same relative path works for `npm run dev` and for
 * the container.
 */
const adminPage = ((): string | null => {
  try {
    return readFileSync(new URL('../admin/index.html', import.meta.url), 'utf8');
  } catch {
    return null;
  }
})();

/**
 * Recipient-facing page for `/s/<id>`. It is plain static markup: the page
 * itself fetches the share metadata and streams audio through the public
 * routes below, so the same file works for every link.
 */
const sharePage = ((): string | null => {
  try {
    return readFileSync(new URL('../share/index.html', import.meta.url), 'utf8');
  } catch {
    return null;
  }
})();

/**
 * Stream one clip with Range support. Shared by the device audio route and
 * the public share route: both players probe with `bytes=0-1` first and seek
 * by asking for new windows.
 */
async function streamAudio(
  request: FastifyRequest,
  reply: FastifyReply,
  probe: { clip: Clip; size: number },
  open: (range?: { start: number; end: number }) => Promise<NodeJS.ReadableStream | null>,
): Promise<unknown> {
  const total = probe.size;

  // Range is resolved before any audio headers go out: once content-type is
  // audio/*, Fastify rejects a JSON error body for the same reply.
  const range = parseRange(request.headers.range, total);
  if (range === 'unsatisfiable') {
    reply.code(416).header('content-range', `bytes */${total}`);
    return reply.send({ error: 'range not satisfiable', size: total });
  }

  const status = range ? 206 : 200;
  const length = range ? range.end - range.start + 1 : total;
  // Clip titles are user text and often not ASCII (a Chinese title would make
  // Node reject the whole response as an invalid header). Send an ASCII
  // fallback plus the RFC 5987 UTF-8 form so browsers show the real name.
  const rawName = probe.clip.title.replace(/["\\\r\n]/g, '').trim() || probe.clip.uid;
  const asciiName = rawName.replace(/[^\x20-\x7e]/g, '_') || 'recording';
  const encodedName = encodeURIComponent(rawName).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
  const headers: Record<string, string | number> = {
    'accept-ranges': 'bytes',
    'content-type': probe.clip.mime,
    'content-length': length,
    'content-disposition': `inline; filename="${asciiName}"; filename*=UTF-8''${encodedName}`,
    'cache-control': 'private, max-age=0, must-revalidate',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
  };
  if (range) headers['content-range'] = `bytes ${range.start}-${range.end}/${total}`;

  if (request.method === 'HEAD') {
    // Fastify rewrites content-length to 0 on an empty body. A player probing
    // with HEAD needs the real size, so answer straight on the socket.
    reply.hijack();
    reply.raw.writeHead(status, headers);
    reply.raw.end();
    return;
  }

  const stream = await open(range ?? undefined);
  if (!stream) {
    reply.code(404).send({ error: 'audio not available' });
    return;
  }
  reply.code(status);
  for (const [name, value] of Object.entries(headers)) reply.header(name, String(value));
  return reply.send(stream);
}

function unauthorized(reply: FastifyReply): void {
  reply.code(401).send({ error: 'unauthorized' });
}

/**
 * Parse a single `bytes=` range against a known object size.
 *
 * Playback on the phone depends on this: AVPlayer opens with `bytes=0-1`, then
 * seeks by asking for new windows. `null` means "no usable range header, send
 * the whole thing"; `'unsatisfiable'` means answer 416. Multi-range requests are
 * intentionally collapsed to their first span — players never send them for
 * progressive audio, and answering one span is legal.
 */
function parseRange(header: string | undefined, size: number): { start: number; end: number } | 'unsatisfiable' | null {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match) return null;
  const [, rawStart, rawEnd] = match;
  if (!rawStart && !rawEnd) return null;
  let start: number;
  let end: number;
  if (!rawStart) {
    // Suffix form: `bytes=-500` means the last 500 bytes.
    const suffix = Number(rawEnd);
    if (!Number.isFinite(suffix) || suffix <= 0) return 'unsatisfiable';
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(rawStart);
    end = rawEnd ? Number(rawEnd) : size - 1;
  }
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  if (start > end || start >= size) return 'unsatisfiable';
  return { start, end: Math.min(end, size - 1) };
}

export function buildServer(services: Services): FastifyInstance {
  const { config, store, auth, sync, mcp, hooks, ask } = services;
  const settings = services.settings ?? new SettingsService(store, config);
  const shares = services.shares ?? new ShareService(store, sync, config);
  const app = Fastify({ logger: false, bodyLimit: 64 * 1024 * 1024 });

  app.addContentTypeParser('application/octet-stream', { parseAs: 'buffer' }, (_request, body, done) => {
    done(null, body as Buffer);
  });

  app.setErrorHandler((error: unknown, _request, reply) => {
    const failure = error as Error & { statusCode?: number };
    if (failure.name === 'QuotaExceeded') {
      const quota = failure as QuotaExceeded;
      reply.code(507).send({
        error: 'quota exceeded',
        used: quota.used,
        limit: quota.limit,
        requested: quota.requested,
        hint: 'the server can keep the transcript and drop the audio only',
      });
      return;
    }
    const status = failure.statusCode ?? 500;
    log.error('http', 'request failed', { status, error: failure.message });
    reply.code(status).send({ error: status === 500 ? 'internal error' : failure.message });
  });

  const principalOf = async (request: FastifyRequest, reply: FastifyReply): Promise<Principal | null> => {
    const principal = await auth.authenticate(request.headers.authorization);
    if (!principal) unauthorized(reply);
    return principal;
  };

  // The session is checked against the database on every call, so disabling an
  // account or changing its password takes effect immediately.
  const sessions = new WeakMap<FastifyRequest, AdminUser>();

  const adminOf = async (
    request: FastifyRequest,
    reply: FastifyReply,
    required: AdminRole = 'viewer',
  ): Promise<boolean> => {
    const header = request.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const session = token ? await auth.session(token) : null;
    if (!session) {
      reply.code(403).send({ error: 'admin session required' });
      return false;
    }
    if (!roleAtLeast(session.role, required)) {
      reply.code(403).send({ error: 'insufficient role' });
      return false;
    }
    sessions.set(request, session);
    return true;
  };

  /** Mutating console routes: viewers may only read. */
  const adminWrite = (request: FastifyRequest, reply: FastifyReply): Promise<boolean> =>
    adminOf(request, reply, 'admin');

  const ownerOnly = (request: FastifyRequest, reply: FastifyReply): Promise<boolean> =>
    adminOf(request, reply, 'owner');

  const sessionOf = (request: FastifyRequest): AdminUser => {
    const session = sessions.get(request);
    if (!session) throw new Error('admin session missing');
    return session;
  };

  /** Everything a console action reads or writes belongs to the signed-in account. */
  const tenantOf = async (request: FastifyRequest): Promise<Tenant> => {
    const session = sessionOf(request);
    const tenant = await store.getTenant(session.tenant_id);
    if (!tenant) throw new Error('tenant missing for the signed-in account');
    return tenant;
  };

  // Admin actions on webhooks/ask run as the account's tenant, which owns the
  // mirrored data. The admin session proves who is asking; this principal is
  // only the scope those actions are performed under.
  const adminPrincipal = (session: AdminUser): Principal => ({
    tenant_id: session.tenant_id,
    actor: `admin:${session.email}`,
    kind: 'integration',
    scopes: ['read:memory', 'write:memory', 'full:transcripts'],
  });

  app.get('/v1/health', async () => ({
    ok: true,
    version: '0.1.0',
    // The bridge is what agents actually install; report the protocol version
    // it speaks so a client can check compatibility before calling /v1/mcp.
    bridgeVersion: '1.0.0',
    contractVersion: '1.0.0',
    capabilities: ['tools', 'sync', 'audio', 'ask', 'webhooks', 'shares'],
    stores: { records: config.storeDriver, audio: config.blobDriver },
  }));

  /**
   * Human-readable server identity and capabilities. The phone uses this to
   * show what this server can do before pairing; it needs no credentials.
   */
  app.get('/v1/info', async () => {
    // Read through the settings service: values edited in the console must show
    // up here on the next call, not after a restart.
    const [llm, mail] = await Promise.all([settings.llm(), settings.mail()]);
    return {
    name: 'Nomily self-hosted',
    version: '0.1.0',
    publicUrl: config.publicUrl,
    capabilities: [
      { id: 'audio', enabled: true, label: '录音上传与流式播放' },
      { id: 'sync', enabled: true, label: '记忆/待办/卡片双向同步' },
      { id: 'tools', enabled: true, label: 'MCP 工具（Agent 可调用）', count: mcp.tools().length },
      { id: 'ask', enabled: true, label: '基于镜像记忆的问答' },
      { id: 'webhooks', enabled: true, label: '事件 Webhook（录完/转录完自动通知）' },
      { id: 'shares', enabled: true, label: '录音分享链接（免登录播放）' },
      { id: 'llm', enabled: Boolean(llm), label: '服务端大模型（问答与摘要）', detail: llm?.model },
      { id: 'mail', enabled: Boolean(mail.relayUrl), label: '邮件通知（转录完成）' },
    ],
    /**
     * The service accounts behind the capabilities above: which mail domain,
     * which model, which stores. The phone shows this so a user can tell
     * "feature missing" from "feature present but unconfigured".
     */
    accounts: [
      {
        id: 'mail',
        label: '邮件域名',
        value: mail.from ? mailDomain(mail) : '',
        configured: Boolean(mail.relayUrl && mail.from),
      },
      {
        id: 'llm',
        label: '大模型',
        value: llm ? `${llm.model}` : '',
        configured: Boolean(llm),
      },
      { id: 'records', label: '记录存储', value: config.storeDriver, configured: true },
      { id: 'audio-store', label: '音频存储', value: config.blobDriver, configured: true },
    ],
    limits: {
      retentionDays: config.retentionDays,
      tenantQuotaBytes: config.tenantQuotaBytes,
    },
    stores: { records: config.storeDriver, audio: config.blobDriver },
    };
  });

  /**
   * Usage for this account, as the phone's self-host page shows it. Authed,
   * unlike `/v1/info`, because it counts this tenant's clips rather than
   * describing the build. Answers the only question that really matters once
   * uploads are automatic: how close is the quota.
   */
  app.get('/v1/status', async (request, reply) => {
    const principal = await principalOf(request, reply);
    if (!principal) return;
    const [tenant, clips, devices, integrations, webhooks] = await Promise.all([
      store.getTenant(principal.tenant_id),
      store.listClips(principal.tenant_id),
      store.listDevices(principal.tenant_id),
      store.listIntegrations(principal.tenant_id),
      store.listWebhooks(principal.tenant_id),
    ]);
    const available = clips.filter((clip) => clip.status === 'available');
    const usedBytes = available.reduce((total, clip) => total + Number(clip.size), 0);
    const lastUpload = available.reduce((latest, clip) => Math.max(latest, Number(clip.created_at)), 0);
    return {
      tenant: principal.tenant_id,
      quota_bytes: Number(tenant?.quota_bytes ?? config.tenantQuotaBytes),
      used_bytes: usedBytes,
      clip_count: clips.length,
      audio_clip_count: available.length,
      text_only_count: clips.filter((clip) => clip.status === 'text_only').length,
      device_count: devices.filter((device) => !device.revoked).length,
      integration_count: integrations.filter((key) => !key.revoked).length,
      webhook_count: webhooks.length,
      last_upload_at: lastUpload,
      retention_days: config.retentionDays,
    };
  });

  app.get('/v1/ping', async () => ({ pong: true, epochMs: Date.now() }));
  app.get('/v1/manifest', async () => ({
    tools: mcp.tools(),
    capabilities: ['tools'],
    scopes: ['read:memory', 'write:memory', 'full:transcripts', 'admin:gateway'],
  }));

  // --- admin --------------------------------------------------------------
  app.post('/v1/admin/login', async (request, reply) => {
    const body = request.body as { email?: string; password?: string };
    const token = await auth.login(String(body.email ?? ''), String(body.password ?? ''));
    if (!token) {
      reply.code(401).send({ error: 'invalid credentials' });
      return;
    }
    return { token };
  });

  // --- the signed-in account ---------------------------------------------
  app.get('/v1/admin/me', async (request, reply) => {
    if (!(await adminOf(request, reply))) return;
    const session = sessionOf(request);
    const tenant = await store.getTenant(session.tenant_id);
    return {
      id: session.id,
      email: session.email,
      role: session.role,
      tenant: tenant ? { id: tenant.id, name: tenant.name, email: tenant.email } : null,
      createdAt: session.created_at,
      lastLoginAt: session.last_login_at,
      sessionHours: 12,
    };
  });

  /** Changing the sign-in address needs the current password, not just a session. */
  app.patch('/v1/admin/me', async (request, reply) => {
    if (!(await adminOf(request, reply))) return;
    const session = sessionOf(request);
    const body = request.body as { email?: string; password?: string };
    const email = String(body.email ?? '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      reply.code(400).send({ error: '邮箱格式不正确' });
      return;
    }
    if (!verifyPassword(String(body.password ?? ''), session.password_hash)) {
      reply.code(403).send({ error: '当前密码不正确' });
      return;
    }
    const taken = await store.getAdminUserByEmail(email);
    if (taken && taken.id !== session.id) {
      reply.code(409).send({ error: '这个邮箱已经被占用' });
      return;
    }
    const updated = await store.updateAdminUser(session.id, { email });
    // The tenant carries the account's address for display purposes only, so a
    // collision with another (possibly orphaned) tenant must not fail the move.
    const tenant = await store.getTenant(session.tenant_id);
    if (tenant && tenant.email === session.email) {
      const holder = await store.getTenantByEmail(email);
      if (!holder || holder.id === tenant.id) {
        await store.updateTenantEmail(tenant.id, email);
      }
    }
    return { ok: true, email: updated?.email ?? email };
  });

  app.post('/v1/admin/me/password', async (request, reply) => {
    if (!(await adminOf(request, reply))) return;
    const session = sessionOf(request);
    const body = request.body as { currentPassword?: string; newPassword?: string };
    if (!verifyPassword(String(body.currentPassword ?? ''), session.password_hash)) {
      reply.code(403).send({ error: '当前密码不正确' });
      return;
    }
    const next = String(body.newPassword ?? '');
    if (next.length < 8) {
      reply.code(400).send({ error: '新密码至少 8 位' });
      return;
    }
    await auth.setPassword(session.id, next);
    // Every other session was signed with the old version and stops verifying.
    const refreshed = await store.getAdminUser(session.id);
    return { ok: true, token: refreshed ? auth.signAdminToken(refreshed) : null };
  });

  // --- accounts (owner only) ---------------------------------------------
  app.get('/v1/admin/users', async (request, reply) => {
    if (!(await ownerOnly(request, reply))) return;
    const [users, tenants] = await Promise.all([store.listAdminUsers(), store.allTenants()]);
    const nameOf = new Map(tenants.map((tenant) => [tenant.id, tenant.name]));
    return {
      items: users
        .sort((a, b) => a.created_at - b.created_at)
        .map((user) => ({
          id: user.id,
          email: user.email,
          role: user.role,
          tenantId: user.tenant_id,
          tenantName: nameOf.get(user.tenant_id) ?? '—',
          disabled: user.disabled,
          createdAt: user.created_at,
          lastLoginAt: user.last_login_at,
        })),
      self: sessionOf(request).id,
    };
  });

  app.post('/v1/admin/users', async (request, reply) => {
    if (!(await ownerOnly(request, reply))) return;
    const body = request.body as {
      email?: string; password?: string; role?: string; tenantId?: string; tenantName?: string;
    };
    const email = String(body.email ?? '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      reply.code(400).send({ error: '邮箱格式不正确' });
      return;
    }
    const password = String(body.password ?? '');
    if (password.length < 8) {
      reply.code(400).send({ error: '密码至少 8 位' });
      return;
    }
    const role = String(body.role ?? 'admin') as AdminRole;
    if (!ADMIN_ROLES.includes(role)) {
      reply.code(400).send({ error: '角色只能是 owner / admin / viewer' });
      return;
    }
    if (await store.getAdminUserByEmail(email)) {
      reply.code(409).send({ error: '这个邮箱已经有账号了' });
      return;
    }
    let tenantId = String(body.tenantId ?? '').trim();
    if (tenantId) {
      if (!(await store.getTenant(tenantId))) {
        reply.code(400).send({ error: '租户不存在' });
        return;
      }
    } else {
      // Deleting an account deliberately keeps its space and its data, so the
      // same address can come back to what it left behind. `tenants.email` is
      // unique, so reuse that orphan instead of inserting a second row for it.
      const orphan = await store.getTenantByEmail(email);
      const claimed = orphan
        ? (await store.listAdminUsers()).some((user) => user.tenant_id === orphan.id)
        : false;
      if (orphan && !claimed) {
        tenantId = orphan.id;
      } else {
        const tenant = await store.createTenant({
          name: String(body.tenantName ?? '').trim() || email.split('@')[0],
          email,
          quotaBytes: config.tenantQuotaBytes,
        });
        tenantId = tenant.id;
      }
    }
    let user: AdminUser;
    try {
      user = await auth.createUser({ email, password, role, tenantId });
    } catch (error) {
      // Two owners creating the same address at once: report it instead of 500.
      if (String((error as Error).message).includes('duplicate key')) {
        reply.code(409).send({ error: '这个邮箱已经有账号了' });
        return;
      }
      throw error;
    }
    log.info('http', 'console account created', { email: user.email, role: user.role });
    return { ok: true, id: user.id, tenantId: user.tenant_id };
  });

  app.patch('/v1/admin/users/:id', async (request, reply) => {
    if (!(await ownerOnly(request, reply))) return;
    const session = sessionOf(request);
    const { id } = request.params as { id: string };
    const body = request.body as { role?: string; disabled?: boolean };
    if (id === session.id && body.disabled === true) {
      reply.code(400).send({ error: '不能停用自己' });
      return;
    }
    const patch: { role?: AdminRole; disabled?: boolean } = {};
    if (body.role !== undefined) {
      const role = String(body.role) as AdminRole;
      if (!ADMIN_ROLES.includes(role)) {
        reply.code(400).send({ error: '角色只能是 owner / admin / viewer' });
        return;
      }
      patch.role = role;
    }
    if (body.disabled !== undefined) patch.disabled = Boolean(body.disabled);
    // Never leave the console without a working owner.
    if ((patch.role && patch.role !== 'owner') || patch.disabled === true) {
      const owners = (await store.listAdminUsers()).filter((u) => u.role === 'owner' && !u.disabled);
      if (owners.length === 1 && owners[0].id === id) {
        reply.code(400).send({ error: '至少保留一个 owner' });
        return;
      }
    }
    const updated = await store.updateAdminUser(id, patch);
    return updated ? { ok: true } : reply.code(404).send({ error: '账号不存在' });
  });

  app.post('/v1/admin/users/:id/password', async (request, reply) => {
    if (!(await ownerOnly(request, reply))) return;
    const { id } = request.params as { id: string };
    const body = request.body as { password?: string };
    const password = String(body.password ?? '');
    if (password.length < 8) {
      reply.code(400).send({ error: '密码至少 8 位' });
      return;
    }
    const updated = await auth.setPassword(id, password);
    return updated ? { ok: true } : reply.code(404).send({ error: '账号不存在' });
  });

  app.delete('/v1/admin/users/:id', async (request, reply) => {
    if (!(await ownerOnly(request, reply))) return;
    const session = sessionOf(request);
    const { id } = request.params as { id: string };
    if (id === session.id) {
      reply.code(400).send({ error: '不能删除自己' });
      return;
    }
    const owners = (await store.listAdminUsers()).filter((u) => u.role === 'owner' && !u.disabled);
    if (owners.length === 1 && owners[0].id === id) {
      reply.code(400).send({ error: '至少保留一个 owner' });
      return;
    }
    return { ok: await store.deleteAdminUser(id) };
  });

  // --- service settings (LLM, mail) --------------------------------------
  app.get('/v1/admin/settings', async (request, reply) => {
    if (!(await ownerOnly(request, reply))) return;
    return settings.view();
  });

  app.put('/v1/admin/settings', async (request, reply) => {
    if (!(await ownerOnly(request, reply))) return;
    const body = request.body as {
      llm?: { baseUrl?: string; apiKey?: string; model?: string };
      mail?: { relayUrl?: string; from?: string };
    };
    const from = String(body.mail?.from ?? '').trim();
    if (from && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(from)) {
      reply.code(400).send({ error: '发信地址格式不正确' });
      return;
    }
    await settings.write({ llm: body.llm, mail: body.mail });
    return settings.view();
  });

  app.post('/v1/admin/settings/test-llm', async (request, reply) => {
    if (!(await ownerOnly(request, reply))) return;
    return settings.testLlm();
  });

  app.post('/v1/admin/pairing', async (request, reply) => {
    if (!(await adminWrite(request, reply))) return;
    const tenant = await tenantOf(request);
    return auth.issuePairing(tenant.id);
  });

  app.post('/v1/admin/integrations', async (request, reply) => {
    if (!(await adminWrite(request, reply))) return;
    const body = request.body as { name?: string; scopes?: string[] };
    const tenant = await tenantOf(request);
    const scopes = body.scopes?.length ? body.scopes : ['read:memory'];
    const created = await auth.createIntegration(tenant.id, String(body.name ?? 'Agent'), scopes as Scope[]);
    return { key: created.key, integration: created.integration };
  });

  app.get('/v1/admin/tenants', async (request, reply) => {
    if (!(await adminOf(request, reply))) return;
    return { items: await store.allTenants() };
  });

  app.get('/v1/admin/overview', async (request, reply) => {
    if (!(await adminOf(request, reply))) return;
    const tenant = await tenantOf(request);
    const [devices, clips] = await Promise.all([
      store.listDevices(tenant.id),
      store.listClips(tenant.id),
    ]);
    const audioBytes = clips
      .filter((clip) => clip.status === 'available')
      .reduce((total, clip) => total + Number(clip.size), 0);
    const [llm, mail] = await Promise.all([settings.llm(), settings.mail()]);
    return {
      server: {
        publicUrl: config.publicUrl,
        storeDriver: config.storeDriver,
        blobDriver: config.blobDriver,
        retentionDays: config.retentionDays,
        // Service accounts: what this deployment actually has credentials for.
        llmModel: llm?.model ?? '',
        mailDomain: mail.from ? mailDomain(mail) : '',
        mailReady: Boolean(mail.relayUrl && mail.from),
      },
      tenant: {
        id: tenant.id,
        name: tenant.name,
        email: tenant.email,
        quotaBytes: Number(tenant.quota_bytes),
      },
      counts: {
        devices: devices.filter((d) => !d.revoked).length,
        revokedDevices: devices.filter((d) => d.revoked).length,
        clips: clips.length,
        availableClips: clips.filter((c) => c.status === 'available').length,
        textOnlyClips: clips.filter((c) => c.status === 'text_only').length,
        audioBytes,
      },
    };
  });

  app.get('/v1/admin/devices', async (request, reply) => {
    if (!(await adminOf(request, reply))) return;
    const tenant = await tenantOf(request);
    // The token hash never leaves the server, not even to an admin session.
    return {
      items: (await store.listDevices(tenant.id)).map((device) => ({
        id: device.id,
        label: device.label,
        paired_at: Number(device.paired_at),
        last_seen: Number(device.last_seen),
        revoked: device.revoked,
      })),
    };
  });

  app.post('/v1/admin/devices/:id/revoke', async (request, reply) => {
    if (!(await adminWrite(request, reply))) return;
    const tenant = await tenantOf(request);
    const { id } = request.params as { id: string };
    const ok = await store.revokeDevice(id, tenant.id);
    if (!ok) {
      reply.code(404).send({ error: 'device not found' });
      return;
    }
    log.info('auth', 'device revoked from admin', { tenant: tenant.id, device: id });
    return { ok: true };
  });

  app.get('/v1/admin/clips', async (request, reply) => {
    if (!(await adminOf(request, reply))) return;
    const tenant = await tenantOf(request);
    const clips = await store.listClips(tenant.id);
    return {
      items: clips
        .map((clip) => ({
          uid: clip.uid,
          title: clip.title,
          size: Number(clip.size),
          mime: clip.mime,
          status: clip.status,
          created_at: clip.created_at,
          folder_uid: clip.folder_uid,
        }))
        .sort((a, b) => b.created_at - a.created_at),
    };
  });

  app.delete('/v1/admin/clips/:uid', async (request, reply) => {
    if (!(await adminWrite(request, reply))) return;
    const tenant = await tenantOf(request);
    const { uid } = request.params as { uid: string };
    const result = await sync.purgeClipAudio(tenant.id, uid);
    if (result === 'missing') {
      reply.code(404).send({ error: 'clip not found' });
      return;
    }
    // The transcript stays: only the bytes are gone.
    return { ok: true, purged: 'audio', kept: 'transcript' };
  });

  // --- share links (console) ------------------------------------------------
  // A share is a capability URL: listening needs no console account. Only
  // admins and owners may mint, list or revoke them; viewers stay read-only.
  app.get('/v1/admin/shares', async (request, reply) => {
    if (!(await adminWrite(request, reply))) return;
    const tenant = await tenantOf(request);
    return { items: await shares.list(tenant.id) };
  });

  app.post('/v1/admin/shares', async (request, reply) => {
    if (!(await adminWrite(request, reply))) return;
    const tenant = await tenantOf(request);
    const session = sessionOf(request);
    const body = (request.body ?? {}) as {
      clip_uids?: unknown; note?: unknown; expires_in_days?: unknown;
      expires_in_seconds?: unknown; expires_in_hours?: unknown;
      allow_download?: unknown; passcode?: unknown;
    };
    try {
      const share = await shares.create(tenant, `admin:${session.email}`, {
        clipUids: body.clip_uids,
        note: body.note,
        expiresInDays: body.expires_in_days,
        expiresInSeconds: body.expires_in_seconds,
        expiresInHours: body.expires_in_hours,
        allowDownload: body.allow_download,
        passcode: body.passcode,
      });
      log.info('shares', 'share link created from admin', {
        tenant: tenant.id, share: share.id.slice(0, 6), clips: share.clips.length,
      });
      return { share };
    } catch (error) {
      reply.code(400).send({ error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.delete('/v1/admin/shares/:id', async (request, reply) => {
    if (!(await adminWrite(request, reply))) return;
    const tenant = await tenantOf(request);
    const { id } = request.params as { id: string };
    const ok = await shares.revoke(tenant.id, id, `admin:${sessionOf(request).email}`);
    if (!ok) {
      reply.code(404).send({ error: 'share not found' });
      return;
    }
    log.info('shares', 'share link revoked from admin', { tenant: tenant.id, share: id.slice(0, 6) });
    return { ok: true };
  });

  app.get('/v1/admin/integrations', async (request, reply) => {
    if (!(await adminOf(request, reply))) return;
    const tenant = await tenantOf(request);
    return {
      items: (await store.listIntegrations(tenant.id)).map((item) => ({
        id: item.id,
        name: item.name,
        scopes: item.scopes,
        created_at: item.created_at,
        revoked: item.revoked,
      })),
    };
  });

  app.post('/v1/admin/integrations/:id/revoke', async (request, reply) => {
    if (!(await adminWrite(request, reply))) return;
    const tenant = await tenantOf(request);
    const { id } = request.params as { id: string };
    const ok = await store.revokeIntegration(id, tenant.id);
    if (!ok) {
      reply.code(404).send({ error: 'integration not found' });
      return;
    }
    log.info('auth', 'integration revoked from admin', { tenant: tenant.id, integration: id });
    return { ok: true };
  });

/**
 * Ready-to-paste MCP client configs. All three clients speak JSON-RPC over
 * HTTP POST to the same /v1/mcp endpoint with a Bearer header; only the shape
 * of the config file differs.
 */
function mcpClientConfigs(endpoint: string, key: string): Record<string, unknown> {
  const headers = { Authorization: `Bearer ${key}` };
  return {
    claudeDesktop: {
      mcpServers: {
        nomily: { type: 'http', url: endpoint, headers },
      },
    },
    cursor: {
      mcpServers: {
        nomily: { type: 'http', url: endpoint, headers },
      },
    },
    generic: {
      mcpServers: {
        nomily: {
          command: 'npx',
          args: ['-y', 'mcp-remote', endpoint, '--header', `Authorization:Bearer ${key}`],
        },
      },
    },
    cli: `export NOMILY_MCP_URL='${endpoint}'\nexport NOMILY_MCP_KEY='${key}'`,
  };
}

/**
 * One-shot Agent onboarding: mint an `nmi_` key with the scopes an agent
   * needs, then hand back ready-to-paste MCP client configs. The plaintext key
   * is only ever returned here, never stored.
   */
  app.post('/v1/admin/agent/bootstrap', async (request, reply) => {
    if (!(await adminWrite(request, reply))) return;
    const body = request.body as { name?: string; scopes?: string[] };
    const tenant = await tenantOf(request);
    const scopes = (body.scopes?.length ? body.scopes : ['read:memory', 'write:memory', 'full:transcripts']) as Scope[];
    const { key, integration } = await auth.createIntegration(
      tenant.id,
      String(body.name ?? 'Local Agent'),
      scopes,
    );
    const endpoint = `${config.publicUrl.replace(/\/$/, '')}/v1/mcp`;
    log.info('auth', 'agent key bootstrapped from admin', { tenant: tenant.id, integration: integration.id });
    return {
      key,
      integration: { id: integration.id, name: integration.name, scopes: integration.scopes },
      endpoint,
      configs: mcpClientConfigs(endpoint, key),
    };
  });

  /** MCP client config templates without a key, for preview before minting. */
  app.get('/v1/admin/agent/config', async (request, reply) => {
    if (!(await adminOf(request, reply))) return;
    const endpoint = `${config.publicUrl.replace(/\/$/, '')}/v1/mcp`;
    return { endpoint, configs: mcpClientConfigs(endpoint, '<YOUR_NMI_KEY>') };
  });

  // --- admin webhooks + automation ----------------------------------------
  app.get('/v1/admin/webhooks', async (request, reply) => {
    if (!(await adminOf(request, reply))) return;
    const principal = await adminPrincipal(sessionOf(request));
    return { items: await hooks.list(principal), dead: await hooks.dead(principal) };
  });

  app.post('/v1/admin/webhooks', async (request, reply) => {
    if (!(await adminWrite(request, reply))) return;
    const body = request.body as { url?: string; events?: string[] };
    try {
      return await hooks.register(await adminPrincipal(sessionOf(request)), String(body.url ?? ''), body.events ?? []);
    } catch (error) {
      reply.code(400).send({ error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.delete('/v1/admin/webhooks/:id', async (request, reply) => {
    if (!(await adminWrite(request, reply))) return;
    const { id } = request.params as { id: string };
    return { ok: await hooks.revoke(await adminPrincipal(sessionOf(request)), id) };
  });

  app.post('/v1/admin/webhooks/dead/:id/replay', async (request, reply) => {
    if (!(await adminWrite(request, reply))) return;
    const { id } = request.params as { id: string };
    return { ok: await hooks.replay(await adminPrincipal(sessionOf(request)), id) };
  });

  /**
   * Automation log: webhook delivery attempts with status and errors. This is
   * the record of "recording finished → message sent" and "transcript ready →
   * API called"; failures are kept so they can be replayed from the console.
   */
  app.get('/v1/admin/automation', async (request, reply) => {
    if (!(await adminOf(request, reply))) return;
    const tenant = await tenantOf(request);
    const deliveries = await store.listDeliveries(tenant.id);
    return {
      items: deliveries
        .map((d) => ({
          id: d.id,
          event: d.event,
          status: d.status,
          attempts: d.attempts,
          next_at: Number(d.next_at),
          last_error: d.last_error,
          payload: d.payload,
        }))
        .sort((a, b) => b.next_at - a.next_at)
        .slice(0, 100),
      eventTypes: [
        'clip.created', 'audio.ready', 'transcript.ready', 'summary.ready', 'memory.created',
      ],
    };
  });

  /** Console API playground: ask the mirrored memory, as the admin tenant. */
  app.post('/v1/admin/ask', async (request, reply) => {
    if (!(await adminWrite(request, reply))) return;
    const body = request.body as { question?: string };
    try {
      return await ask.ask(await adminPrincipal(sessionOf(request)), String(body.question ?? ''));
    } catch (error) {
      reply.code(502).send({ error: error instanceof Error ? error.message : String(error) });
    }
  });

  /** Console API playground: call an MCP tool, as the admin tenant. */
  app.post('/v1/admin/mcp', async (request, reply) => {
    if (!(await adminWrite(request, reply))) return;
    const body = request.body as { name?: string; arguments?: Record<string, unknown> };
    try {
      return await mcp.call(await adminPrincipal(sessionOf(request)), String(body.name ?? ''), body.arguments ?? {});
    } catch (error) {
      reply.code(400).send({ error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.get('/v1/admin/audit', async (request, reply) => {
    if (!(await adminOf(request, reply))) return;
    const tenant = await tenantOf(request);
    return { items: await store.listAccess(tenant.id, 100) };
  });

  // --- pairing ------------------------------------------------------------
  app.post('/v1/pair', async (request, reply) => {
    const body = request.body as { code?: string; label?: string };
    const paired = await auth.pairDevice(String(body.code ?? ''), String(body.label ?? 'Phone'));
    if (!paired) {
      reply.code(400).send({ error: 'invalid or expired pairing code' });
      return;
    }
    return {
      token: paired.token,
      device_id: paired.device.id,
      tenant_id: paired.tenant.id,
      scopes: ['read:memory', 'write:memory', 'full:transcripts'],
    };
  });

  // --- MCP ----------------------------------------------------------------
  app.post('/v1/mcp', async (request, reply) => {
    const principal = await principalOf(request, reply);
    if (!principal) return;
    const rpc = request.body as RpcBody;
    if (rpc?.jsonrpc !== '2.0' || typeof rpc.method !== 'string') {
      return { jsonrpc: '2.0', id: rpc?.id ?? null, error: { code: -32600, message: 'Invalid request' } };
    }
    const id = rpc.id ?? null;
    if (rpc.method === 'tools/list') {
      return { jsonrpc: '2.0', id, result: { tools: mcp.tools() } };
    }
    if (rpc.method === 'ping') {
      return { jsonrpc: '2.0', id, result: {} };
    }
    if (rpc.method !== 'tools/call') {
      return { jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } };
    }
    const name = String(rpc.params?.name ?? '');
    if (!mcp.knows(name)) {
      return {
        jsonrpc: '2.0', id,
        error: {
          code: -32602,
          message: `Unknown tool: ${name}`,
          data: { availableTools: mcp.tools().map((tool) => tool.name) },
        },
      };
    }
    const missing = AuthService.allows(principal, mcp.scopesFor(name));
    await store.logAccess({
      at: Date.now(), tenant_id: principal.tenant_id, actor: principal.actor,
      tool: name, ok: missing.length === 0, scopes: principal.scopes,
    });
    if (missing.length) {
      return {
        jsonrpc: '2.0', id,
        error: {
          code: -32001,
          message: `This tool needs the ${missing[0]} scope.`,
          data: { requiredScope: missing[0], tool: name },
        },
      };
    }
    const result = await mcp.call(principal, name, rpc.params?.arguments ?? {});
    return { jsonrpc: '2.0', id, result };
  });

  // --- sync ---------------------------------------------------------------
  app.post('/v1/sync/push', async (request, reply) => {
    const principal = await principalOf(request, reply);
    if (!principal) return;
    const body = request.body as { ops?: Op[] };
    if (!Array.isArray(body.ops)) {
      reply.code(400).send({ error: 'ops must be an array' });
      return;
    }
    // Bound the batch so one request cannot monopolise the event loop or flood
    // the mirror. A phone syncing after a long offline stretch stays well below
    // this; anything larger is retried in smaller pages by the client.
    if (body.ops.length > 500) {
      reply.code(413).send({ error: 'too many ops in one push (max 500)' });
      return;
    }
    return sync.push(principal, body.ops);
  });

  app.get('/v1/sync/pull', async (request, reply) => {
    const principal = await principalOf(request, reply);
    if (!principal) return;
    return sync.pull(principal, Number((request.query as { since?: string }).since ?? 0));
  });

  app.post('/v1/sync/pending/:uid/apply', async (request, reply) => {
    const principal = await principalOf(request, reply);
    if (!principal) return;
    const { uid } = request.params as { uid: string };
    const pending = await store.getRecord(principal.tenant_id, 'pending_call', uid);
    if (!pending) {
      reply.code(404).send({ error: 'pending call not found' });
      return;
    }
    await store.applyOp({
      tenant_id: principal.tenant_id,
      entity: 'pending_call',
      uid,
      kind: 'delete',
      payload: {},
      updated_at: Date.now(),
      origin: 'device',
      device_id: principal.device_id,
    });
    return { ok: true };
  });

  // --- audio --------------------------------------------------------------
  app.post('/v1/audio/uploads', async (request, reply) => {
    const principal = await principalOf(request, reply);
    if (!principal) return;
    const body = request.body as {
      sha256?: string; size?: number; filename?: string; mime?: string; folder_uid?: string;
    };
    try {
      return await sync.beginUpload(principal, {
        sha256: String(body.sha256 ?? ''),
        size: Number(body.size ?? 0),
        filename: String(body.filename ?? 'recording.ogg'),
        mime: String(body.mime ?? 'audio/ogg'),
        folder_uid: body.folder_uid,
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'QuotaExceeded') throw error;
      reply.code(400).send({ error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.get('/v1/audio/uploads/:id', async (request, reply) => {
    const principal = await principalOf(request, reply);
    if (!principal) return;
    const { id } = request.params as { id: string };
    const upload = await sync.getUploadState(principal.tenant_id, id);
    if (!upload) {
      reply.code(404).send({ error: 'upload not found' });
      return;
    }
    return upload;
  });

  app.put('/v1/audio/uploads/:id/chunks/:index', async (request, reply) => {
    const principal = await principalOf(request, reply);
    if (!principal) return;
    const { id, index } = request.params as { id: string; index: string };
    const data = request.body as Buffer;
    if (!Buffer.isBuffer(data)) {
      reply.code(400).send({ error: 'raw octet-stream body required' });
      return;
    }
    try {
      return await sync.putChunk(principal, id, Number(index), data);
    } catch (error) {
      reply.code(400).send({ error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.post('/v1/audio/uploads/:id/complete', async (request, reply) => {
    const principal = await principalOf(request, reply);
    if (!principal) return;
    const { id } = request.params as { id: string };
    try {
      return await sync.completeUpload(principal, id);
    } catch (error) {
      reply.code(400).send({ error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.get('/v1/audio/:uid', async (request, reply) => {
    const principal = await principalOf(request, reply);
    if (!principal) return;
    const { uid } = request.params as { uid: string };

    // Size first: a Range header cannot be interpreted without it.
    const probe = await sync.headAudio(principal.tenant_id, uid);
    if (!probe) {
      reply.code(404).send({ error: 'audio not available' });
      return;
    }
    return streamAudio(request, reply, probe, async (range) => {
      const found = await sync.openAudio(principal.tenant_id, uid, range);
      return found?.stream ?? null;
    });
  });

  app.delete('/v1/audio/:uid', async (request, reply) => {
    const principal = await principalOf(request, reply);
    if (!principal) return;
    const scope = String((request.query as { scope?: string }).scope ?? '');
    if (scope !== 'cloud') {
      reply.code(400).send({ error: 'use ?scope=cloud for an explicit server deletion' });
      return;
    }
    const { uid } = request.params as { uid: string };
    const ok = await sync.deleteClipCloud(principal, uid);
    if (!ok) {
      reply.code(404).send({ error: 'clip not found' });
      return;
    }
    return { ok: true, deleted: 'cloud', retention_days: config.retentionDays };
  });

  app.get('/v1/clips', async (request, reply) => {
    const principal = await principalOf(request, reply);
    if (!principal) return;
    // bigint columns come back from the Postgres driver as strings; hand the
    // phone real numbers so its typed parser does not trip.
    return {
      items: (await store.listClips(principal.tenant_id)).map((clip) => ({
        uid: clip.uid,
        title: clip.title,
        folder_uid: clip.folder_uid,
        sha256: clip.sha256,
        size: Number(clip.size),
        mime: clip.mime,
        status: clip.status,
        created_at: Number(clip.created_at),
        updated_at: Number(clip.updated_at),
      })),
    };
  });

  // --- webhooks -----------------------------------------------------------
  app.post('/v1/webhooks', async (request, reply) => {
    const principal = await principalOf(request, reply);
    if (!principal) return;
    const body = request.body as { url?: string; events?: string[] };
    try {
      return await hooks.register(principal, String(body.url ?? ''), body.events ?? []);
    } catch (error) {
      reply.code(400).send({ error: error instanceof Error ? error.message : String(error) });
    }
  });
  app.get('/v1/webhooks', async (request, reply) => {
    const principal = await principalOf(request, reply);
    if (!principal) return;
    return { items: await hooks.list(principal), dead: await hooks.dead(principal) };
  });
  app.delete('/v1/webhooks/:id', async (request, reply) => {
    const principal = await principalOf(request, reply);
    if (!principal) return;
    const { id } = request.params as { id: string };
    return { ok: await hooks.revoke(principal, id) };
  });
  app.post('/v1/webhooks/dead/:id/replay', async (request, reply) => {
    const principal = await principalOf(request, reply);
    if (!principal) return;
    const { id } = request.params as { id: string };
    return { ok: await hooks.replay(principal, id) };
  });

  // --- ask ----------------------------------------------------------------
  app.post('/v1/ask', async (request, reply) => {
    const principal = await principalOf(request, reply);
    if (!principal) return;
    const body = request.body as { question?: string };
    if (!body.question) {
      reply.code(400).send({ error: 'question is required' });
      return;
    }
    try {
      return await ask.ask(principal, String(body.question));
    } catch (error) {
      reply.code(502).send({ error: error instanceof Error ? error.message : String(error) });
    }
  });

  // --- public share links ---------------------------------------------------
  // These routes carry no session: the unguessable share id in the path is the
  // capability. Everything else stays scoped to the share's own clip list.
  app.get('/s/:id', async (_request, reply) => {
    if (!sharePage) {
      reply.code(404).send({ error: 'share page not bundled' });
      return;
    }
    reply.header('cache-control', 'no-store');
    reply.header('referrer-policy', 'no-referrer');
    reply.header('x-robots-tag', 'noindex, nofollow');
    reply.header('x-content-type-options', 'nosniff');
    reply.type('text/html; charset=utf-8');
    return reply.send(sharePage);
  });

  // The visitor grant travels in `?k=` (an <audio> element cannot set headers)
  // or in the `x-share-token` header for fetch calls.
  const shareGrant = (request: FastifyRequest): string => {
    const query = (request.query ?? {}) as { k?: unknown };
    const header = request.headers['x-share-token'];
    const raw = (typeof query.k === 'string' && query.k) || (typeof header === 'string' ? header : '');
    return raw.trim();
  };

  app.get('/v1/shares/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const result = await shares.publicView(id, shareGrant(request));
    if (result.status === 'missing') {
      reply.header('cache-control', 'no-store');
      reply.code(404).send({ error: 'share not found or expired', code: 'missing' });
      return;
    }
    if (result.status === 'passcode') {
      reply.header('cache-control', 'no-store');
      reply.code(401).send({ error: 'passcode required', code: 'passcode_required' });
      return;
    }
    await shares.recordView(id);
    reply.header('cache-control', 'no-store');
    reply.header('referrer-policy', 'no-referrer');
    reply.header('x-robots-tag', 'noindex, nofollow');
    return result.view;
  });

  app.post('/v1/shares/:id/unlock', async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = (request.body ?? {}) as { passcode?: unknown };
    const grant = await shares.unlock(id, String(body.passcode ?? ''));
    reply.header('cache-control', 'no-store');
    reply.header('referrer-policy', 'no-referrer');
    if (!grant) {
      // A missing or expired share and a wrong passcode look the same on purpose.
      reply.code(401).send({ error: 'passcode incorrect or link inactive', code: 'passcode_invalid' });
      return;
    }
    return grant;
  });

  app.get('/v1/shares/:id/clips/:uid/audio', async (request, reply) => {
    const { id, uid } = request.params as { id: string; uid: string };
    const result = await shares.probeSharedAudio(id, uid, shareGrant(request));
    if (result.status === 'missing') {
      reply.code(404).send({ error: 'audio not available' });
      return;
    }
    if (result.status === 'passcode') {
      reply.code(401).send({ error: 'passcode required', code: 'passcode_required' });
      return;
    }
    const wantsDownload = String((request.query as { dl?: unknown }).dl ?? '') === '1';
    if (wantsDownload && result.share.allow_download === false) {
      reply.code(403).send({ error: 'downloads are disabled for this link', code: 'download_disabled' });
      return;
    }
    reply.header('referrer-policy', 'no-referrer');
    reply.header('x-robots-tag', 'noindex, nofollow');
    return streamAudio(request, reply, result.probe, async (range) => {
      const found = await shares.openSharedAudio(id, uid, range, shareGrant(request));
      return found?.stream ?? null;
    });
  });

  // --- admin ui -----------------------------------------------------------
  // One self-contained page: no build step, no CDN, no separate origin to
  // configure. It talks to the /v1/admin/* routes above with a session token.
  app.get('/admin', async (_request, reply) => {
    if (!adminPage) {
      reply.code(404).send({ error: 'admin page not bundled' });
      return;
    }
    reply.header('cache-control', 'no-store');
    reply.type('text/html; charset=utf-8');
    return reply.send(adminPage);
  });

  return app;
}
