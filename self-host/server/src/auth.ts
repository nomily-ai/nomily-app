import { createHmac, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import type { Config } from './config.js';
import type { Store } from './store/store.js';
import type { AdminRole, AdminUser, Device, Integration, Principal, Scope, Tenant } from './types.js';
import { log } from './log.js';

const PAIRING_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const SCRYPT_KEY_LENGTH = 32;

export function hashToken(secret: string, token: string): string {
  return createHmac('sha256', secret).update(token).digest('hex');
}

export function newToken(prefix: string): string {
  return `${prefix}_${randomBytes(24).toString('base64url')}`;
}

/** scrypt with a per-password salt; no plaintext ever reaches the database. */
export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const derived = scryptSync(password, salt, SCRYPT_KEY_LENGTH);
  return `scrypt$${salt.toString('base64url')}$${derived.toString('base64url')}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt, digest] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !digest) return false;
  const expected = Buffer.from(digest, 'base64url');
  if (expected.length === 0) return false;
  const actual = scryptSync(password, Buffer.from(salt, 'base64url'), expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

const ROLE_RANK: Record<AdminRole, number> = { viewer: 1, admin: 2, owner: 3 };

/** Whether `role` may do what `required` describes. */
export function roleAtLeast(role: AdminRole, required: AdminRole): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[required];
}

export function newPairingCode(): string {
  let code = '';
  for (let i = 0; i < 6; i += 1) code += PAIRING_ALPHABET[randomInt(PAIRING_ALPHABET.length)];
  return code;
}

interface AdminTokenPayload {
  /** Admin user id. The session is re-checked against the database on every use. */
  uid: string;
  /** Password version at signing time; a password change invalidates the token. */
  v: number;
  exp: number;
}

/** Stateless admin session: HMAC over the payload, so no table is needed. */
export class AuthService {
  constructor(private readonly store: Store, private readonly config: Config) {}

  signAdminToken(user: AdminUser, ttlMs = 12 * 60 * 60 * 1000): string {
    const payload: AdminTokenPayload = { uid: user.id, v: user.version, exp: Date.now() + ttlMs };
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const mac = createHmac('sha256', this.config.appSecret).update(body).digest('base64url');
    return `${body}.${mac}`;
  }

  verifyAdminToken(token: string): AdminTokenPayload | null {
    const [body, mac] = token.split('.');
    if (!body || !mac) return null;
    const expected = createHmac('sha256', this.config.appSecret).update(body).digest('base64url');
    if (mac.length !== expected.length) return null;
    if (!timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) return null;
    try {
      const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as AdminTokenPayload;
      return payload.exp > Date.now() ? payload : null;
    } catch {
      return null;
    }
  }

  /**
   * Resolves a bearer token to the account behind it.
   *
   * Reading the row every time is what makes "disable" and "change password"
   * take effect immediately instead of after the 12-hour session TTL.
   */
  async session(token: string): Promise<AdminUser | null> {
    const payload = this.verifyAdminToken(token);
    if (!payload) return null;
    const user = await this.store.getAdminUser(payload.uid);
    if (!user || user.disabled || user.version !== payload.v) return null;
    return user;
  }

  /** The first boot creates the tenant the admin account belongs to, and its owner. */
  async ensureAdminTenant(): Promise<Tenant> {
    const users = await this.store.listAdminUsers();
    if (users.length > 0) {
      // The account's address can be changed in the console, so the tenant is
      // found through the account, not through the environment's email.
      const owner = users.find((user) => user.role === 'owner') ?? users[0];
      const existing = await this.store.getTenant(owner.tenant_id);
      if (existing) return existing;
    }
    let tenant = await this.store.getTenantByEmail(this.config.adminEmail);
    if (!tenant) {
      tenant = await this.store.createTenant({
        name: 'Personal',
        email: this.config.adminEmail,
        quotaBytes: this.config.tenantQuotaBytes,
      });
      log.info('auth', 'admin tenant created', { tenant: tenant.id });
    }
    if (users.length === 0) {
      if (!this.config.adminPassword) {
        log.warning('auth', 'no console account seeded: NOMILY_ADMIN_PASSWORD is empty');
        return tenant;
      }
      await this.store.createAdminUser({
        email: this.config.adminEmail,
        password_hash: hashPassword(this.config.adminPassword),
        role: 'owner',
        tenant_id: tenant.id,
      });
      log.info('auth', 'owner account seeded from the environment', { email: this.config.adminEmail });
    }
    return tenant;
  }

  async login(email: string, password: string): Promise<string | null> {
    const user = await this.store.getAdminUserByEmail(email.trim());
    if (!user || user.disabled) return null;
    if (!verifyPassword(password, user.password_hash)) return null;
    await this.store.updateAdminUser(user.id, { last_login_at: Date.now() });
    return this.signAdminToken(user);
  }

  async issuePairing(tenantId: string, ttlMs = 10 * 60 * 1000): Promise<{ code: string; expires_at: number }> {
    const code = newPairingCode();
    const expiresAt = Date.now() + ttlMs;
    await this.store.createPairing(hashToken(this.config.appSecret, code), tenantId, expiresAt);
    return { code, expires_at: expiresAt };
  }

  async pairDevice(code: string, label: string): Promise<{ device: Device; token: string; tenant: Tenant } | null> {
    const normalized = code.trim().toUpperCase();
    const pairing = await this.store.consumePairing(hashToken(this.config.appSecret, normalized));
    if (!pairing) return null;
    const tenant = await this.store.getTenant(pairing.tenant_id);
    if (!tenant) return null;
    const token = newToken('nmd');
    const device = await this.store.createDevice({
      tenant_id: tenant.id,
      label: label.slice(0, 80) || 'Phone',
      token_hash: hashToken(this.config.appSecret, token),
    });
    log.info('auth', 'device paired', { tenant: tenant.id, device: device.id });
    return { device, token, tenant };
  }

  /** Adds a console account. The caller has already decided its tenant and role. */
  async createUser(input: {
    email: string; password: string; role: AdminRole; tenantId: string;
  }): Promise<AdminUser> {
    return this.store.createAdminUser({
      email: input.email.trim(),
      password_hash: hashPassword(input.password),
      role: input.role,
      tenant_id: input.tenantId,
    });
  }

  /** Bumps `version`, which drops every session signed with the old password. */
  async setPassword(id: string, password: string): Promise<AdminUser | null> {
    const user = await this.store.getAdminUser(id);
    if (!user) return null;
    return this.store.updateAdminUser(id, {
      password_hash: hashPassword(password),
      version: user.version + 1,
    });
  }

  async createIntegration(tenantId: string, name: string, scopes: Scope[]): Promise<{ integration: Integration; key: string }> {    const key = newToken('nmi');
    const integration = await this.store.createIntegration({
      tenant_id: tenantId,
      name: name.slice(0, 80) || 'Agent',
      key_hash: hashToken(this.config.appSecret, key),
      scopes,
    });
    return { integration, key };
  }

  /** Device tokens and integration keys share one bearer header. */
  async authenticate(header: string | undefined): Promise<Principal | null> {
    if (!header) return null;
    const match = /^Bearer\s+(.+)$/i.exec(header.trim());
    if (!match) return null;
    const token = match[1].trim();
    const hash = hashToken(this.config.appSecret, token);

    const device = await this.store.getDeviceByTokenHash(hash);
    if (device) {
      await this.store.touchDevice(device.id, Date.now());
      return {
        tenant_id: device.tenant_id,
        actor: `device:${device.label}`,
        kind: 'device',
        scopes: ['read:memory', 'write:memory', 'full:transcripts'],
        device_id: device.id,
      };
    }

    const integration = await this.store.getIntegrationByKeyHash(hash);
    if (integration) {
      return {
        tenant_id: integration.tenant_id,
        actor: `integration:${integration.name}`,
        kind: 'integration',
        scopes: integration.scopes,
      };
    }
    return null;
  }

  static allows(principal: Principal, scopes: string[]): string[] {
    return scopes.filter((scope) => !principal.scopes.includes(scope));
  }
}
