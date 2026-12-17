import { randomUUID } from 'node:crypto';
import pg from 'pg';
import type {
  AccessEntry, AdminRole, AdminUser, Clip, Delivery, Device, DomainEvent, Entity, Integration, Op,
  RecordRow, ShareLink, Tenant, UploadState, Webhook,
} from '../types.js';
import type { Store } from './store.js';

const { Pool } = pg;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS tenants (
  id text PRIMARY KEY, name text NOT NULL, email text NOT NULL UNIQUE,
  quota_bytes bigint NOT NULL, created_at bigint NOT NULL);
CREATE TABLE IF NOT EXISTS devices (
  id text PRIMARY KEY, tenant_id text NOT NULL, label text NOT NULL,
  token_hash text NOT NULL UNIQUE, paired_at bigint NOT NULL,
  last_seen bigint NOT NULL DEFAULT 0, revoked boolean NOT NULL DEFAULT false);
CREATE INDEX IF NOT EXISTS idx_devices_tenant ON devices(tenant_id);
CREATE TABLE IF NOT EXISTS integrations (
  id text PRIMARY KEY, tenant_id text NOT NULL, name text NOT NULL,
  key_hash text NOT NULL UNIQUE, scopes text[] NOT NULL,
  created_at bigint NOT NULL, revoked boolean NOT NULL DEFAULT false);
CREATE TABLE IF NOT EXISTS pairings (
  code_hash text PRIMARY KEY, tenant_id text NOT NULL,
  expires_at bigint NOT NULL, used boolean NOT NULL DEFAULT false);
CREATE TABLE IF NOT EXISTS records (
  tenant_id text NOT NULL, entity text NOT NULL, uid text NOT NULL,
  kind text NOT NULL, payload jsonb NOT NULL, updated_at bigint NOT NULL,
  origin text NOT NULL, device_id text, deleted boolean NOT NULL,
  seq bigserial, PRIMARY KEY (tenant_id, entity, uid));
CREATE INDEX IF NOT EXISTS idx_records_seq ON records(tenant_id, seq);
CREATE TABLE IF NOT EXISTS clips (
  tenant_id text NOT NULL, uid text NOT NULL, title text NOT NULL,
  folder_uid text, sha256 text NOT NULL, size bigint NOT NULL, mime text NOT NULL,
  status text NOT NULL, created_at bigint NOT NULL, updated_at bigint NOT NULL,
  deleted_at bigint, PRIMARY KEY (tenant_id, uid));
CREATE TABLE IF NOT EXISTS uploads (
  tenant_id text NOT NULL, id text NOT NULL, sha256 text NOT NULL, size bigint NOT NULL,
  folder_uid text, filename text NOT NULL, mime text NOT NULL,
  received int[] NOT NULL DEFAULT '{}', chunk_size int NOT NULL, created_at bigint NOT NULL,
  PRIMARY KEY (tenant_id, id));
CREATE TABLE IF NOT EXISTS access_log (
  id bigserial PRIMARY KEY, at bigint NOT NULL, tenant_id text NOT NULL,
  actor text NOT NULL, tool text NOT NULL, ok boolean NOT NULL, scopes text[] NOT NULL);
CREATE INDEX IF NOT EXISTS idx_access_tenant ON access_log(tenant_id, at);
CREATE TABLE IF NOT EXISTS webhooks (
  id text PRIMARY KEY, tenant_id text NOT NULL, url text NOT NULL, secret text NOT NULL,
  events text[] NOT NULL, created_at bigint NOT NULL, revoked boolean NOT NULL DEFAULT false);
CREATE TABLE IF NOT EXISTS deliveries (
  id text PRIMARY KEY, tenant_id text NOT NULL, webhook_id text NOT NULL,
  event text NOT NULL, payload jsonb NOT NULL, attempts int NOT NULL,
  next_at bigint NOT NULL, status text NOT NULL, last_error text NOT NULL DEFAULT '');
CREATE INDEX IF NOT EXISTS idx_deliveries_due ON deliveries(status, next_at);
CREATE TABLE IF NOT EXISTS events (
  id bigserial PRIMARY KEY, type text NOT NULL, tenant_id text NOT NULL,
  uid text NOT NULL, at bigint NOT NULL, data jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS admin_users (
  id text PRIMARY KEY, email text NOT NULL UNIQUE, password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'admin', tenant_id text NOT NULL,
  disabled boolean NOT NULL DEFAULT false, version int NOT NULL DEFAULT 1,
  created_at bigint NOT NULL, last_login_at bigint NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS idx_admin_users_tenant ON admin_users(tenant_id);
CREATE TABLE IF NOT EXISTS settings (
  key text PRIMARY KEY, value text NOT NULL, updated_at bigint NOT NULL);
CREATE TABLE IF NOT EXISTS shares (
  id text PRIMARY KEY, tenant_id text NOT NULL, clip_uids text[] NOT NULL,
  note text NOT NULL DEFAULT '', created_by text NOT NULL, created_at bigint NOT NULL,
  expires_at bigint, revoked boolean NOT NULL DEFAULT false,
  views int NOT NULL DEFAULT 0, last_viewed_at bigint,
  allow_download boolean NOT NULL DEFAULT true, passcode_hash text);
CREATE INDEX IF NOT EXISTS idx_shares_tenant ON shares(tenant_id, created_at DESC);
ALTER TABLE shares ADD COLUMN IF NOT EXISTS allow_download boolean NOT NULL DEFAULT true;
ALTER TABLE shares ADD COLUMN IF NOT EXISTS passcode_hash text;
`;

function rowToRecord(row: Record<string, unknown>): RecordRow {
  return {
    seq: Number(row.seq),
    tenant_id: row.tenant_id as string,
    entity: row.entity as Entity,
    uid: row.uid as string,
    kind: row.kind as 'upsert' | 'delete',
    payload: (row.payload ?? {}) as Record<string, unknown>,
    updated_at: Number(row.updated_at),
    origin: row.origin as 'device' | 'server',
    device_id: (row.device_id as string | null) ?? undefined,
    deleted: Boolean(row.deleted),
  };
}

function rowToClip(row: Record<string, unknown>): Clip {
  return {
    uid: row.uid as string,
    tenant_id: row.tenant_id as string,
    title: row.title as string,
    folder_uid: (row.folder_uid as string | null) ?? null,
    sha256: row.sha256 as string,
    size: Number(row.size),
    mime: row.mime as string,
    status: row.status as Clip['status'],
    created_at: Number(row.created_at),
    updated_at: Number(row.updated_at),
    deleted_at: row.deleted_at == null ? null : Number(row.deleted_at),
  };
}

export class PostgresStore implements Store {
  private pool: pg.Pool;

  constructor(databaseUrl: string) {
    this.pool = new Pool({ connectionString: databaseUrl, max: 10 });
  }

  async init(): Promise<void> {
    await this.pool.query(SCHEMA);
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  async createTenant(input: { name: string; email: string; quotaBytes?: number }): Promise<Tenant> {
    const tenant: Tenant = {
      id: randomUUID(), name: input.name, email: input.email,
      quota_bytes: input.quotaBytes ?? 20 * 1024 ** 3, created_at: Date.now(),
    };
    await this.pool.query(
      'INSERT INTO tenants (id, name, email, quota_bytes, created_at) VALUES ($1,$2,$3,$4,$5)',
      [tenant.id, tenant.name, tenant.email, tenant.quota_bytes, tenant.created_at],
    );
    return tenant;
  }
  async getTenant(id: string) {
    const { rows } = await this.pool.query('SELECT * FROM tenants WHERE id=$1', [id]);
    return (rows[0] as Tenant | undefined) ?? null;
  }
  async getTenantByEmail(email: string) {
    const { rows } = await this.pool.query('SELECT * FROM tenants WHERE email=$1', [email]);
    return (rows[0] as Tenant | undefined) ?? null;
  }
  async allTenants() {
    const { rows } = await this.pool.query('SELECT * FROM tenants ORDER BY created_at');
    return rows as Tenant[];
  }
  async updateTenantEmail(id: string, email: string) {
    await this.pool.query('UPDATE tenants SET email=$2 WHERE id=$1', [id, email]);
  }

  async createDevice(input: { tenant_id: string; label: string; token_hash: string }): Promise<Device> {
    const device: Device = {
      id: randomUUID(), ...input, paired_at: Date.now(), last_seen: 0, revoked: false,
    };
    await this.pool.query(
      'INSERT INTO devices (id, tenant_id, label, token_hash, paired_at, last_seen) VALUES ($1,$2,$3,$4,$5,0)',
      [device.id, device.tenant_id, device.label, device.token_hash, device.paired_at],
    );
    return device;
  }
  async getDeviceByTokenHash(hash: string) {
    const { rows } = await this.pool.query(
      'SELECT * FROM devices WHERE token_hash=$1 AND NOT revoked', [hash],
    );
    return (rows[0] as Device | undefined) ?? null;
  }
  async touchDevice(id: string, at: number) {
    await this.pool.query('UPDATE devices SET last_seen=$2 WHERE id=$1', [id, at]);
  }
  async listDevices(tenantId: string) {
    const { rows } = await this.pool.query(
      'SELECT * FROM devices WHERE tenant_id=$1 ORDER BY paired_at', [tenantId],
    );
    return rows as Device[];
  }
  async revokeDevice(id: string, tenantId: string) {
    const result = await this.pool.query(
      'UPDATE devices SET revoked=true WHERE id=$1 AND tenant_id=$2', [id, tenantId],
    );
    return (result.rowCount ?? 0) > 0;
  }

  async createIntegration(input: { tenant_id: string; name: string; key_hash: string; scopes: string[] }): Promise<Integration> {
    const integration: Integration = {
      id: randomUUID(), ...input, created_at: Date.now(), revoked: false,
    };
    await this.pool.query(
      'INSERT INTO integrations (id, tenant_id, name, key_hash, scopes, created_at) VALUES ($1,$2,$3,$4,$5,$6)',
      [integration.id, integration.tenant_id, integration.name, integration.key_hash, integration.scopes, integration.created_at],
    );
    return integration;
  }
  async getIntegrationByKeyHash(hash: string) {
    const { rows } = await this.pool.query(
      'SELECT * FROM integrations WHERE key_hash=$1 AND NOT revoked', [hash],
    );
    return (rows[0] as Integration | undefined) ?? null;
  }
  async listIntegrations(tenantId: string) {
    const { rows } = await this.pool.query(
      'SELECT * FROM integrations WHERE tenant_id=$1 ORDER BY created_at', [tenantId],
    );
    return rows as Integration[];
  }
  async revokeIntegration(id: string, tenantId: string) {
    const result = await this.pool.query(
      'UPDATE integrations SET revoked=true WHERE id=$1 AND tenant_id=$2', [id, tenantId],
    );
    return (result.rowCount ?? 0) > 0;
  }

  async createPairing(codeHash: string, tenantId: string, expiresAt: number) {
    await this.pool.query(
      'INSERT INTO pairings (code_hash, tenant_id, expires_at) VALUES ($1,$2,$3)',
      [codeHash, tenantId, expiresAt],
    );
  }
  async consumePairing(codeHash: string) {
    const { rows } = await this.pool.query(
      'UPDATE pairings SET used=true WHERE code_hash=$1 AND NOT used AND expires_at > $2 RETURNING tenant_id',
      [codeHash, Date.now()],
    );
    return (rows[0] as { tenant_id: string } | undefined) ?? null;
  }

  async applyOp(op: Op): Promise<RecordRow> {
    const { rows } = await this.pool.query(
      `INSERT INTO records (tenant_id, entity, uid, kind, payload, updated_at, origin, device_id, deleted)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (tenant_id, entity, uid) DO UPDATE
         SET kind=$4, payload=$5, updated_at=$6, origin=$7, device_id=$8, deleted=$9
         WHERE records.updated_at <= $6
       RETURNING *`,
      [op.tenant_id, op.entity, op.uid, op.kind, op.payload, op.updated_at,
        op.origin, op.device_id ?? null, op.kind === 'delete'],
    );
    if (rows[0]) return rowToRecord(rows[0]);
    const { rows: existing } = await this.pool.query(
      'SELECT * FROM records WHERE tenant_id=$1 AND entity=$2 AND uid=$3',
      [op.tenant_id, op.entity, op.uid],
    );
    return rowToRecord(existing[0]);
  }

  async since(tenantId: string, seq: number) {
    const { rows } = await this.pool.query(
      'SELECT * FROM records WHERE tenant_id=$1 AND seq>$2 ORDER BY seq', [tenantId, seq],
    );
    const { rows: max } = await this.pool.query(
      'SELECT COALESCE(MAX(seq),0) AS seq FROM records WHERE tenant_id=$1', [tenantId],
    );
    return { rows: rows.map(rowToRecord), seq: Number(max[0].seq) };
  }

  async getRecord(tenantId: string, entity: Entity, uid: string) {
    const { rows } = await this.pool.query(
      'SELECT * FROM records WHERE tenant_id=$1 AND entity=$2 AND uid=$3 AND NOT deleted',
      [tenantId, entity, uid],
    );
    return rows[0] ? rowToRecord(rows[0]) : null;
  }

  async listRecords(tenantId: string, entity: Entity) {
    const { rows } = await this.pool.query(
      'SELECT * FROM records WHERE tenant_id=$1 AND entity=$2 AND NOT deleted ORDER BY updated_at DESC',
      [tenantId, entity],
    );
    return rows.map(rowToRecord);
  }

  async putClip(clip: Clip) {
    await this.pool.query(
      `INSERT INTO clips (tenant_id, uid, title, folder_uid, sha256, size, mime, status, created_at, updated_at, deleted_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT (tenant_id, uid) DO UPDATE SET
         title=$3, folder_uid=$4, sha256=$5, size=$6, mime=$7, status=$8,
         created_at=LEAST(clips.created_at,$9), updated_at=$10, deleted_at=$11`,
      [clip.tenant_id, clip.uid, clip.title, clip.folder_uid, clip.sha256, clip.size,
        clip.mime, clip.status, clip.created_at, clip.updated_at, clip.deleted_at],
    );
  }
  async getClip(tenantId: string, uid: string) {
    const { rows } = await this.pool.query(
      'SELECT * FROM clips WHERE tenant_id=$1 AND uid=$2', [tenantId, uid],
    );
    return rows[0] ? rowToClip(rows[0]) : null;
  }
  async listClips(tenantId: string) {
    const { rows } = await this.pool.query(
      "SELECT * FROM clips WHERE tenant_id=$1 AND status<>'deleted' ORDER BY created_at DESC",
      [tenantId],
    );
    return rows.map(rowToClip);
  }
  async softDeleteClip(tenantId: string, uid: string, at: number) {
    const result = await this.pool.query(
      "UPDATE clips SET status='deleted', deleted_at=$3, updated_at=$3 WHERE tenant_id=$1 AND uid=$2",
      [tenantId, uid, at],
    );
    return (result.rowCount ?? 0) > 0;
  }
  async demoteClipToText(tenantId: string, uid: string, at: number) {
    const result = await this.pool.query(
      "UPDATE clips SET status='text_only', updated_at=$3 WHERE tenant_id=$1 AND uid=$2",
      [tenantId, uid, at],
    );
    return (result.rowCount ?? 0) > 0;
  }

  async putUpload(upload: UploadState) {
    await this.pool.query(
      `INSERT INTO uploads (tenant_id, id, sha256, size, folder_uid, filename, mime, received, chunk_size, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (tenant_id, id) DO UPDATE SET received=$8`,
      [upload.tenant_id, upload.id, upload.sha256, upload.size, upload.folder_uid,
        upload.filename, upload.mime, upload.received, upload.chunk_size, upload.created_at],
    );
  }
  async getUpload(tenantId: string, id: string) {
    const { rows } = await this.pool.query(
      'SELECT * FROM uploads WHERE tenant_id=$1 AND id=$2', [tenantId, id],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      id: row.id as string, tenant_id: row.tenant_id as string, sha256: row.sha256 as string,
      size: Number(row.size), folder_uid: (row.folder_uid as string | null) ?? null,
      filename: row.filename as string, mime: row.mime as string,
      received: (row.received as number[]).map(Number), chunk_size: Number(row.chunk_size),
      created_at: Number(row.created_at),
    } satisfies UploadState;
  }
  async deleteUpload(tenantId: string, id: string) {
    await this.pool.query('DELETE FROM uploads WHERE tenant_id=$1 AND id=$2', [tenantId, id]);
  }

  async logAccess(entry: AccessEntry) {
    await this.pool.query(
      'INSERT INTO access_log (at, tenant_id, actor, tool, ok, scopes) VALUES ($1,$2,$3,$4,$5,$6)',
      [entry.at, entry.tenant_id, entry.actor, entry.tool, entry.ok, entry.scopes],
    );
  }
  async listAccess(tenantId: string, limit: number) {
    const { rows } = await this.pool.query(
      'SELECT at, tenant_id, actor, tool, ok, scopes FROM access_log WHERE tenant_id=$1 ORDER BY at DESC LIMIT $2',
      [tenantId, limit],
    );
    return rows as AccessEntry[];
  }

  async putWebhook(webhook: Webhook) {
    await this.pool.query(
      `INSERT INTO webhooks (id, tenant_id, url, secret, events, created_at, revoked)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (id) DO UPDATE SET url=$3, secret=$4, events=$5, revoked=$7`,
      [webhook.id, webhook.tenant_id, webhook.url, webhook.secret, webhook.events,
        webhook.created_at, webhook.revoked],
    );
  }
  async listWebhooks(tenantId: string) {
    const { rows } = await this.pool.query(
      'SELECT * FROM webhooks WHERE tenant_id=$1 AND NOT revoked', [tenantId],
    );
    return rows as Webhook[];
  }
  async revokeWebhook(id: string, tenantId: string) {
    const result = await this.pool.query(
      'UPDATE webhooks SET revoked=true WHERE id=$1 AND tenant_id=$2', [id, tenantId],
    );
    return (result.rowCount ?? 0) > 0;
  }

  async putDelivery(delivery: Delivery) {
    await this.pool.query(
      `INSERT INTO deliveries (id, tenant_id, webhook_id, event, payload, attempts, next_at, status, last_error)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (id) DO UPDATE SET attempts=$6, next_at=$7, status=$8, last_error=$9`,
      [delivery.id, delivery.tenant_id, delivery.webhook_id, delivery.event,
        delivery.payload, delivery.attempts, delivery.next_at, delivery.status, delivery.last_error],
    );
  }
  async listDueDeliveries(at: number) {
    const { rows } = await this.pool.query(
      "SELECT * FROM deliveries WHERE status='pending' AND next_at<=$1 ORDER BY next_at LIMIT 50", [at],
    );
    return rows.map((row) => ({
      id: row.id as string, tenant_id: row.tenant_id as string,
      webhook_id: row.webhook_id as string, event: row.event as string,
      payload: row.payload as Record<string, unknown>, attempts: Number(row.attempts),
      next_at: Number(row.next_at), status: row.status as Delivery['status'],
      last_error: row.last_error as string,
    }));
  }

  async listDeliveries(tenantId: string, status?: Delivery['status']) {
    const { rows } = await this.pool.query(
      status
        ? 'SELECT * FROM deliveries WHERE tenant_id=$1 AND status=$2 ORDER BY next_at DESC'
        : 'SELECT * FROM deliveries WHERE tenant_id=$1 ORDER BY next_at DESC',
      status ? [tenantId, status] : [tenantId],
    );
    return rows.map((row) => ({
      id: row.id as string, tenant_id: row.tenant_id as string,
      webhook_id: row.webhook_id as string, event: row.event as string,
      payload: row.payload as Record<string, unknown>, attempts: Number(row.attempts),
      next_at: Number(row.next_at), status: row.status as Delivery['status'],
      last_error: row.last_error as string,
    }));
  }
  async getDelivery(id: string) {
    const { rows } = await this.pool.query('SELECT * FROM deliveries WHERE id=$1', [id]);
    const row = rows[0];
    if (!row) return null;
    return {
      id: row.id as string, tenant_id: row.tenant_id as string,
      webhook_id: row.webhook_id as string, event: row.event as string,
      payload: row.payload as Record<string, unknown>, attempts: Number(row.attempts),
      next_at: Number(row.next_at), status: row.status as Delivery['status'],
      last_error: row.last_error as string,
    } satisfies Delivery;
  }

  async appendEvents(events: DomainEvent[]) {
    for (const event of events) {
      await this.pool.query(
        'INSERT INTO events (type, tenant_id, uid, at, data) VALUES ($1,$2,$3,$4,$5)',
        [event.type, event.tenant_id, event.uid, event.at, event.data],
      );
    }
  }
  async consumeEvents(limit: number) {
    const { rows } = await this.pool.query(
      'DELETE FROM events WHERE id IN (SELECT id FROM events ORDER BY id LIMIT $1) RETURNING *', [limit],
    );
    return rows.map((row) => ({
      type: row.type as DomainEvent['type'], tenant_id: row.tenant_id as string,
      uid: row.uid as string, at: Number(row.at),
      data: row.data as Record<string, unknown>,
    }));
  }

  // --- admin accounts + console settings ---------------------------------

  async createAdminUser(input: {
    email: string; password_hash: string; role: AdminRole; tenant_id: string;
  }) {
    const user: AdminUser = {
      id: randomUUID(),
      email: input.email,
      password_hash: input.password_hash,
      role: input.role,
      tenant_id: input.tenant_id,
      disabled: false,
      version: 1,
      created_at: Date.now(),
      last_login_at: 0,
    };
    await this.pool.query(
      `INSERT INTO admin_users (id, email, password_hash, role, tenant_id, disabled, version, created_at, last_login_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [user.id, user.email, user.password_hash, user.role, user.tenant_id,
        user.disabled, user.version, user.created_at, user.last_login_at],
    );
    return user;
  }

  async getAdminUser(id: string) {
    const { rows } = await this.pool.query('SELECT * FROM admin_users WHERE id=$1', [id]);
    return rows[0] ? rowToAdminUser(rows[0]) : null;
  }

  async getAdminUserByEmail(email: string) {
    const { rows } = await this.pool.query(
      'SELECT * FROM admin_users WHERE lower(email)=lower($1)', [email],
    );
    return rows[0] ? rowToAdminUser(rows[0]) : null;
  }

  async listAdminUsers(tenantId?: string) {
    const { rows } = tenantId
      ? await this.pool.query('SELECT * FROM admin_users WHERE tenant_id=$1 ORDER BY created_at', [tenantId])
      : await this.pool.query('SELECT * FROM admin_users ORDER BY created_at');
    return rows.map(rowToAdminUser);
  }

  async countAdminUsers() {
    const { rows } = await this.pool.query('SELECT count(*)::int AS n FROM admin_users');
    return Number(rows[0]?.n ?? 0);
  }

  async updateAdminUser(id: string, patch: Partial<Omit<AdminUser, 'id'>>) {
    const columns = Object.keys(patch).filter((key) => patch[key as keyof typeof patch] !== undefined);
    if (columns.length === 0) return this.getAdminUser(id);
    const sets = columns.map((column, index) => `${column}=$${index + 1}`).join(', ');
    const values = columns.map((column) => patch[column as keyof typeof patch]);
    const { rows } = await this.pool.query(
      `UPDATE admin_users SET ${sets} WHERE id=$${columns.length + 1} RETURNING *`,
      [...values, id],
    );
    return rows[0] ? rowToAdminUser(rows[0]) : null;
  }

  async deleteAdminUser(id: string) {
    const { rowCount } = await this.pool.query('DELETE FROM admin_users WHERE id=$1', [id]);
    return (rowCount ?? 0) > 0;
  }

  // --- share links -------------------------------------------------------

  async putShare(share: ShareLink) {
    await this.pool.query(
      `INSERT INTO shares (id, tenant_id, clip_uids, note, created_by, created_at, expires_at, allow_download, passcode_hash, revoked, views, last_viewed_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       ON CONFLICT (id) DO UPDATE SET clip_uids=$3, note=$4, expires_at=$7, allow_download=$8, passcode_hash=$9, revoked=$10, views=$11, last_viewed_at=$12`,
      [share.id, share.tenant_id, share.clip_uids, share.note, share.created_by,
        share.created_at, share.expires_at, share.allow_download, share.passcode_hash,
        share.revoked, share.views, share.last_viewed_at],
    );
  }
  async getShare(id: string) {
    const { rows } = await this.pool.query('SELECT * FROM shares WHERE id=$1', [id]);
    return rows[0] ? rowToShare(rows[0]) : null;
  }
  async listShares(tenantId: string) {
    const { rows } = await this.pool.query(
      'SELECT * FROM shares WHERE tenant_id=$1 ORDER BY created_at DESC', [tenantId],
    );
    return rows.map(rowToShare);
  }
  async revokeShare(id: string, tenantId: string) {
    const result = await this.pool.query(
      'UPDATE shares SET revoked=true WHERE id=$1 AND tenant_id=$2', [id, tenantId],
    );
    return (result.rowCount ?? 0) > 0;
  }
  async touchShareView(id: string, at: number) {
    await this.pool.query('UPDATE shares SET views=views+1, last_viewed_at=$2 WHERE id=$1', [id, at]);
  }

  async getSetting(key: string) {
    const { rows } = await this.pool.query('SELECT value FROM settings WHERE key=$1', [key]);
    return (rows[0]?.value as string | undefined) ?? null;
  }

  async listSettings() {
    const { rows } = await this.pool.query('SELECT key, value FROM settings');
    return Object.fromEntries(rows.map((row) => [row.key as string, row.value as string]));
  }

  async putSetting(key: string, value: string) {
    await this.pool.query(
      `INSERT INTO settings (key, value, updated_at) VALUES ($1,$2,$3)
       ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=EXCLUDED.updated_at`,
      [key, value, Date.now()],
    );
  }

  async deleteSetting(key: string) {
    await this.pool.query('DELETE FROM settings WHERE key=$1', [key]);
  }
}

function rowToShare(row: Record<string, unknown>): ShareLink {
  return {
    id: row.id as string,
    tenant_id: row.tenant_id as string,
    clip_uids: (row.clip_uids as string[] | null) ?? [],
    note: (row.note as string | null) ?? '',
    created_by: (row.created_by as string | null) ?? '',
    created_at: Number(row.created_at),
    expires_at: row.expires_at == null ? null : Number(row.expires_at),
    allow_download: row.allow_download == null ? true : Boolean(row.allow_download),
    passcode_hash: (row.passcode_hash as string | null) ?? null,
    revoked: Boolean(row.revoked),
    views: Number(row.views ?? 0),
    last_viewed_at: row.last_viewed_at == null ? null : Number(row.last_viewed_at),
  };
}

function rowToAdminUser(row: Record<string, unknown>): AdminUser {
  return {
    id: row.id as string,
    email: row.email as string,
    password_hash: row.password_hash as string,
    role: row.role as AdminRole,
    tenant_id: row.tenant_id as string,
    disabled: Boolean(row.disabled),
    version: Number(row.version),
    created_at: Number(row.created_at),
    last_login_at: Number(row.last_login_at),
  };
}
