import { randomUUID } from 'node:crypto';
import type {
  AccessEntry, AdminRole, AdminUser, Clip, Device, DomainEvent, Integration, Op,
  Pairing, RecordRow, ShareLink, Tenant, UploadState, Webhook, Delivery, Entity,
} from '../types.js';

export interface Store {
  init(): Promise<void>;

  createTenant(input: { name: string; email: string; quotaBytes?: number }): Promise<Tenant>;
  getTenant(id: string): Promise<Tenant | null>;
  getTenantByEmail(email: string): Promise<Tenant | null>;
  allTenants(): Promise<Tenant[]>;
  updateTenantEmail(id: string, email: string): Promise<void>;

  createDevice(input: { tenant_id: string; label: string; token_hash: string }): Promise<Device>;
  getDeviceByTokenHash(hash: string): Promise<Device | null>;
  touchDevice(id: string, at: number): Promise<void>;
  listDevices(tenantId: string): Promise<Device[]>;
  revokeDevice(id: string, tenantId: string): Promise<boolean>;

  createIntegration(input: { tenant_id: string; name: string; key_hash: string; scopes: string[] }): Promise<Integration>;
  getIntegrationByKeyHash(hash: string): Promise<Integration | null>;
  listIntegrations(tenantId: string): Promise<Integration[]>;
  revokeIntegration(id: string, tenantId: string): Promise<boolean>;

  createPairing(codeHash: string, tenantId: string, expiresAt: number): Promise<void>;
  consumePairing(codeHash: string): Promise<{ tenant_id: string } | null>;

  applyOp(op: Op): Promise<RecordRow>;
  since(tenantId: string, seq: number): Promise<{ rows: RecordRow[]; seq: number }>;
  getRecord(tenantId: string, entity: Entity, uid: string): Promise<RecordRow | null>;
  listRecords(tenantId: string, entity: Entity): Promise<RecordRow[]>;

  putClip(clip: Clip): Promise<void>;
  getClip(tenantId: string, uid: string): Promise<Clip | null>;
  listClips(tenantId: string): Promise<Clip[]>;
  softDeleteClip(tenantId: string, uid: string, at: number): Promise<boolean>;
  demoteClipToText(tenantId: string, uid: string, at: number): Promise<boolean>;

  putUpload(upload: UploadState): Promise<void>;
  getUpload(tenantId: string, id: string): Promise<UploadState | null>;
  deleteUpload(tenantId: string, id: string): Promise<void>;

  logAccess(entry: AccessEntry): Promise<void>;
  listAccess(tenantId: string, limit: number): Promise<AccessEntry[]>;

  putWebhook(webhook: Webhook): Promise<void>;
  listWebhooks(tenantId: string): Promise<Webhook[]>;
  revokeWebhook(id: string, tenantId: string): Promise<boolean>;

  putDelivery(delivery: Delivery): Promise<void>;
  listDueDeliveries(at: number): Promise<Delivery[]>;
  listDeliveries(tenantId: string, status?: Delivery['status']): Promise<Delivery[]>;
  getDelivery(id: string): Promise<Delivery | null>;
  appendEvents(events: DomainEvent[]): Promise<void>;
  consumeEvents(limit: number): Promise<DomainEvent[]>;

  putShare(share: ShareLink): Promise<void>;
  getShare(id: string): Promise<ShareLink | null>;
  listShares(tenantId: string): Promise<ShareLink[]>;
  revokeShare(id: string, tenantId: string): Promise<boolean>;
  touchShareView(id: string, at: number): Promise<void>;

  /** Console operators. Passwords are scrypt hashes, never plaintext. */
  createAdminUser(input: {
    email: string; password_hash: string; role: AdminRole; tenant_id: string;
  }): Promise<AdminUser>;
  getAdminUser(id: string): Promise<AdminUser | null>;
  getAdminUserByEmail(email: string): Promise<AdminUser | null>;
  listAdminUsers(tenantId?: string): Promise<AdminUser[]>;
  countAdminUsers(): Promise<number>;
  updateAdminUser(id: string, patch: Partial<Omit<AdminUser, 'id'>>): Promise<AdminUser | null>;
  deleteAdminUser(id: string): Promise<boolean>;

  /** Console settings that used to live only in the environment (LLM, mail). */
  getSetting(key: string): Promise<string | null>;
  listSettings(): Promise<Record<string, string>>;
  putSetting(key: string, value: string): Promise<void>;
  deleteSetting(key: string): Promise<void>;
}

export class MemoryStore implements Store {
  private seq = 0;
  private tenants = new Map<string, Tenant>();
  private devices = new Map<string, Device>();
  private integrations = new Map<string, Integration>();
  private pairings = new Map<string, Pairing>();
  private records = new Map<string, RecordRow>();
  private clips = new Map<string, Clip>();
  private uploads = new Map<string, UploadState>();
  private access: AccessEntry[] = [];
  private webhooks = new Map<string, Webhook>();
  private deliveries = new Map<string, Delivery>();
  private events: DomainEvent[] = [];
  private adminUsers = new Map<string, AdminUser>();
  private settings = new Map<string, string>();
  private shares = new Map<string, ShareLink>();

  async init(): Promise<void> {}

  private recordKey(tenantId: string, entity: string, uid: string): string {
    return `${tenantId}|${entity}|${uid}`;
  }

  async createTenant(input: { name: string; email: string; quotaBytes?: number }): Promise<Tenant> {
    const tenant: Tenant = {
      id: randomUUID(), name: input.name, email: input.email,
      quota_bytes: input.quotaBytes ?? 20 * 1024 ** 3, created_at: Date.now(),
    };
    this.tenants.set(tenant.id, tenant);
    return tenant;
  }
  async getTenant(id: string) { return this.tenants.get(id) ?? null; }
  async getTenantByEmail(email: string) {
    return [...this.tenants.values()].find((t) => t.email === email) ?? null;
  }
  async allTenants() { return [...this.tenants.values()]; }
  async updateTenantEmail(id: string, email: string) {
    const tenant = this.tenants.get(id);
    if (tenant) tenant.email = email;
  }

  async createDevice(input: { tenant_id: string; label: string; token_hash: string }): Promise<Device> {
    const device: Device = {
      id: randomUUID(), ...input, paired_at: Date.now(), last_seen: 0, revoked: false,
    };
    this.devices.set(device.id, device);
    return device;
  }
  async getDeviceByTokenHash(hash: string) {
    return [...this.devices.values()].find((d) => d.token_hash === hash && !d.revoked) ?? null;
  }
  async touchDevice(id: string, at: number) {
    const device = this.devices.get(id);
    if (device) device.last_seen = at;
  }
  async listDevices(tenantId: string) {
    return [...this.devices.values()].filter((d) => d.tenant_id === tenantId);
  }
  async revokeDevice(id: string, tenantId: string) {
    const device = this.devices.get(id);
    if (!device || device.tenant_id !== tenantId) return false;
    device.revoked = true;
    return true;
  }

  async createIntegration(input: { tenant_id: string; name: string; key_hash: string; scopes: string[] }): Promise<Integration> {
    const integration: Integration = {
      id: randomUUID(), ...input, created_at: Date.now(), revoked: false,
    };
    this.integrations.set(integration.id, integration);
    return integration;
  }
  async getIntegrationByKeyHash(hash: string) {
    return [...this.integrations.values()].find((i) => i.key_hash === hash && !i.revoked) ?? null;
  }
  async listIntegrations(tenantId: string) {
    return [...this.integrations.values()].filter((i) => i.tenant_id === tenantId);
  }
  async revokeIntegration(id: string, tenantId: string) {
    const integration = this.integrations.get(id);
    if (!integration || integration.tenant_id !== tenantId) return false;
    integration.revoked = true;
    return true;
  }

  async createPairing(codeHash: string, tenantId: string, expiresAt: number): Promise<void> {
    this.pairings.set(codeHash, { code_hash: codeHash, tenant_id: tenantId, expires_at: expiresAt, used: false });
  }
  async consumePairing(codeHash: string) {
    const pairing = this.pairings.get(codeHash);
    if (!pairing || pairing.used || pairing.expires_at < Date.now()) return null;
    pairing.used = true;
    return { tenant_id: pairing.tenant_id };
  }

  async applyOp(op: Op): Promise<RecordRow> {
    const key = this.recordKey(op.tenant_id, op.entity, op.uid);
    const existing = this.records.get(key);
    if (existing && existing.updated_at > op.updated_at) return existing;
    const row: RecordRow = {
      ...op,
      seq: ++this.seq,
      deleted: op.kind === 'delete',
    };
    this.records.set(key, row);
    return row;
  }
  async since(tenantId: string, seq: number) {
    const rows = [...this.records.values()]
      .filter((r) => r.tenant_id === tenantId && r.seq > seq)
      .sort((a, b) => a.seq - b.seq);
    return { rows, seq: this.seq };
  }
  async getRecord(tenantId: string, entity: Entity, uid: string) {
    const row = this.records.get(this.recordKey(tenantId, entity, uid));
    return row && !row.deleted ? row : null;
  }
  async listRecords(tenantId: string, entity: Entity) {
    return [...this.records.values()].filter(
      (r) => r.tenant_id === tenantId && r.entity === entity && !r.deleted,
    );
  }

  async putClip(clip: Clip) { this.clips.set(`${clip.tenant_id}|${clip.uid}`, { ...clip }); }
  async getClip(tenantId: string, uid: string) { return this.clips.get(`${tenantId}|${uid}`) ?? null; }
  async listClips(tenantId: string) {
    return [...this.clips.values()].filter((c) => c.tenant_id === tenantId && c.status !== 'deleted');
  }
  async softDeleteClip(tenantId: string, uid: string, at: number) {
    const clip = this.clips.get(`${tenantId}|${uid}`);
    if (!clip || clip.tenant_id !== tenantId) return false;
    clip.status = 'deleted';
    clip.deleted_at = at;
    clip.updated_at = at;
    return true;
  }
  async demoteClipToText(tenantId: string, uid: string, at: number) {
    const clip = this.clips.get(`${tenantId}|${uid}`);
    if (!clip || clip.tenant_id !== tenantId) return false;
    clip.status = 'text_only';
    clip.updated_at = at;
    return true;
  }

  async putUpload(upload: UploadState) { this.uploads.set(`${upload.tenant_id}|${upload.id}`, { ...upload }); }
  async getUpload(tenantId: string, id: string) { return this.uploads.get(`${tenantId}|${id}`) ?? null; }
  async deleteUpload(tenantId: string, id: string) { this.uploads.delete(`${tenantId}|${id}`); }

  async logAccess(entry: AccessEntry) { this.access.push(entry); }
  async listAccess(tenantId: string, limit: number) {
    return this.access.filter((a) => a.tenant_id === tenantId).slice(-limit).reverse();
  }

  async putWebhook(webhook: Webhook) { this.webhooks.set(webhook.id, { ...webhook }); }
  async listWebhooks(tenantId: string) {
    return [...this.webhooks.values()].filter((w) => w.tenant_id === tenantId && !w.revoked);
  }
  async revokeWebhook(id: string, tenantId: string) {
    const webhook = this.webhooks.get(id);
    if (!webhook || webhook.tenant_id !== tenantId) return false;
    webhook.revoked = true;
    return true;
  }

  async putDelivery(delivery: Delivery) { this.deliveries.set(delivery.id, { ...delivery }); }
  async listDueDeliveries(at: number) {
    return [...this.deliveries.values()].filter((d) => d.status === 'pending' && d.next_at <= at);
  }
  async listDeliveries(tenantId: string, status?: Delivery['status']) {
    return [...this.deliveries.values()].filter(
      (d) => d.tenant_id === tenantId && (!status || d.status === status),
    );
  }
  async getDelivery(id: string) { return this.deliveries.get(id) ?? null; }

  async appendEvents(events: DomainEvent[]) { this.events.push(...events); }
  async consumeEvents(limit: number) { return this.events.splice(0, limit); }

  // --- share links -------------------------------------------------------

  async putShare(share: ShareLink) { this.shares.set(share.id, { ...share, clip_uids: [...share.clip_uids] }); }
  async getShare(id: string) {
    const share = this.shares.get(id);
    return share ? { ...share, clip_uids: [...share.clip_uids] } : null;
  }
  async listShares(tenantId: string) {
    return [...this.shares.values()]
      .filter((s) => s.tenant_id === tenantId)
      .map((s) => ({ ...s, clip_uids: [...s.clip_uids] }));
  }
  async revokeShare(id: string, tenantId: string) {
    const share = this.shares.get(id);
    if (!share || share.tenant_id !== tenantId) return false;
    share.revoked = true;
    return true;
  }
  async touchShareView(id: string, at: number) {
    const share = this.shares.get(id);
    if (!share) return;
    share.views += 1;
    share.last_viewed_at = at;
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
    this.adminUsers.set(user.id, user);
    return { ...user };
  }
  async getAdminUser(id: string) {
    const user = this.adminUsers.get(id);
    return user ? { ...user } : null;
  }
  async getAdminUserByEmail(email: string) {
    const found = [...this.adminUsers.values()].find(
      (u) => u.email.toLowerCase() === email.toLowerCase(),
    );
    return found ? { ...found } : null;
  }
  async listAdminUsers(tenantId?: string) {
    return [...this.adminUsers.values()]
      .filter((u) => !tenantId || u.tenant_id === tenantId)
      .map((u) => ({ ...u }));
  }
  async countAdminUsers() {
    return this.adminUsers.size;
  }
  async updateAdminUser(id: string, patch: Partial<Omit<AdminUser, 'id'>>) {
    const user = this.adminUsers.get(id);
    if (!user) return null;
    Object.assign(user, patch);
    return { ...user };
  }
  async deleteAdminUser(id: string) {
    return this.adminUsers.delete(id);
  }

  async getSetting(key: string) { return this.settings.get(key) ?? null; }
  async listSettings() { return Object.fromEntries(this.settings); }
  async putSetting(key: string, value: string) { this.settings.set(key, value); }
  async deleteSetting(key: string) { this.settings.delete(key); }
}
