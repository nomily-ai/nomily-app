import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Config } from './config.js';
import { hashPassword, newToken, verifyPassword } from './auth.js';
import type { ByteRange } from './blobs/blob.js';
import type { Store } from './store/store.js';
import type { SyncService } from './sync.js';
import type { Clip, ShareLink, Tenant } from './types.js';

/** One link should stay easy to scan for whoever opens it. */
const MAX_CLIPS = 100;
const MAX_DAYS = 365;
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
/** A visitor passcode is short by nature; these bounds stop empty or huge input. */
const PASSCODE_MIN = 4;
const PASSCODE_MAX = 32;
/** How long an unlocked visitor stays unlocked before typing the passcode again. */
const GRANT_TTL_MS = 12 * HOUR_MS;

export interface ShareClipView {
  uid: string;
  title: string;
  size: number;
  mime: string;
  created_at: number;
  /** False when the audio was released; the link then lists the clip as unavailable. */
  has_audio: boolean;
}

export interface ShareView {
  id: string;
  url: string;
  note: string;
  created_by: string;
  created_at: number;
  expires_at: number | null;
  /** Whether the recipient page offers downloads of the original audio. */
  allow_download: boolean;
  /** True when opening the link requires a visitor passcode. The passcode itself is never returned. */
  has_passcode: boolean;
  revoked: boolean;
  expired: boolean;
  views: number;
  last_viewed_at: number | null;
  clips: ShareClipView[];
}

export interface PublicShareView {
  id: string;
  note: string;
  created_at: number;
  expires_at: number | null;
  allow_download: boolean;
  has_passcode: boolean;
  clips: { uid: string; title: string; size: number; mime: string; created_at: number }[];
}

export type PublicShareResult =
  | { status: 'ok'; view: PublicShareView }
  | { status: 'missing' }
  | { status: 'passcode' };

export type SharedAudioResult =
  | { status: 'ok'; share: ShareLink; probe: { clip: Clip; size: number } }
  | { status: 'missing' }
  | { status: 'passcode' };

export interface ShareCreateInput {
  clipUids: unknown;
  note?: unknown;
  /** Legacy: days, or null for no expiry. Defaults to 7 days. */
  expiresInDays?: unknown;
  /** Preferred: seconds, or null for no expiry. Takes precedence over days and hours. */
  expiresInSeconds?: unknown;
  /** Convenience for callers that think in hours. */
  expiresInHours?: unknown;
  allowDownload?: unknown;
  passcode?: unknown;
}

export interface ShareGrant {
  token: string;
  expires_at: number;
}

/**
 * Share links: a capability URL that streams chosen clips without a console
 * session. There is no separate share secret — the random `id` is the secret,
 * so a link is exactly `/s/<id>` and auditors never need a second table.
 *
 * A link may also carry a visitor passcode and a download switch. Both live on
 * the share row; unlocking mints a short-lived HMAC grant scoped to that one
 * share id, so the passcode is never sent again by the player.
 */
export class ShareService {
  constructor(
    private readonly store: Store,
    private readonly sync: SyncService,
    private readonly config: Config,
  ) {}

  url(id: string): string {
    return `${this.config.publicUrl.replace(/\/$/, '')}/s/${id}`;
  }

  async create(tenant: Tenant, actor: string, input: ShareCreateInput): Promise<ShareView> {
    if (!Array.isArray(input.clipUids)) throw new Error('clip_uids must be an array');
    const clipUids = [...new Set(input.clipUids.map((uid) => String(uid ?? '').trim()).filter(Boolean))];
    if (clipUids.length === 0) throw new Error('pick at least one recording');
    if (clipUids.length > MAX_CLIPS) throw new Error(`a share can hold at most ${MAX_CLIPS} recordings`);

    for (const uid of clipUids) {
      const clip = await this.store.getClip(tenant.id, uid);
      if (!clip || clip.status !== 'available') throw new Error(`recording not available: ${uid}`);
    }

    const expiresAt = this.expiryFrom(input);
    const allowDownload = input.allowDownload === undefined ? true : input.allowDownload !== false;
    const passcodeHash = this.passcodeFrom(input.passcode);
    const now = Date.now();
    let id = newToken('sh');
    while (await this.store.getShare(id)) id = newToken('sh');

    const share: ShareLink = {
      id,
      tenant_id: tenant.id,
      clip_uids: clipUids,
      note: String(input.note ?? '').trim().slice(0, 120),
      created_by: actor,
      created_at: now,
      expires_at: expiresAt,
      allow_download: allowDownload,
      passcode_hash: passcodeHash,
      revoked: false,
      views: 0,
      last_viewed_at: null,
    };
    await this.store.putShare(share);
    await this.store.logAccess({ at: now, tenant_id: tenant.id, actor, tool: 'shares.create', ok: true, scopes: [] });
    return this.view(share, await this.clipMap(tenant.id));
  }

  /**
   * `expiresInSeconds` wins when present: null means no expiry, a number is the
   * lifetime in seconds. `expiresInHours` and the legacy `expiresInDays` cover
   * older callers; the default is still one week. The cap keeps a typo from
   * minting a century-long link.
   */
  private expiryFrom(input: ShareCreateInput): number | null {
    let ms: number;
    if (input.expiresInSeconds !== undefined) {
      if (input.expiresInSeconds === null) return null;
      ms = Number(input.expiresInSeconds) * 1000;
    } else if (input.expiresInHours !== undefined) {
      if (input.expiresInHours === null) return null;
      ms = Number(input.expiresInHours) * HOUR_MS;
    } else {
      if (input.expiresInDays === null) return null;
      const days = input.expiresInDays === undefined ? 7 : Number(input.expiresInDays);
      ms = days * DAY_MS;
    }
    if (!Number.isFinite(ms) || ms < 60_000) throw new Error('expiry must be between 1 minute and 365 days');
    if (ms > MAX_DAYS * DAY_MS) throw new Error(`expiry must not exceed ${MAX_DAYS} days`);
    return Date.now() + Math.round(ms);
  }

  private passcodeFrom(raw: unknown): string | null {
    if (raw === undefined || raw === null) return null;
    const code = String(raw).trim();
    if (!code) return null;
    if (code.length < PASSCODE_MIN || code.length > PASSCODE_MAX) {
      throw new Error(`passcode must be ${PASSCODE_MIN}-${PASSCODE_MAX} characters`);
    }
    return hashPassword(code);
  }

  private async clipMap(tenantId: string): Promise<Map<string, Clip>> {
    return new Map((await this.store.listClips(tenantId)).map((clip) => [clip.uid, clip]));
  }

  private view(share: ShareLink, clips: Map<string, Clip>): ShareView {
    return {
      id: share.id,
      url: this.url(share.id),
      note: share.note,
      created_by: share.created_by,
      created_at: share.created_at,
      expires_at: share.expires_at,
      allow_download: share.allow_download !== false,
      has_passcode: !!share.passcode_hash,
      revoked: share.revoked,
      expired: share.expires_at !== null && share.expires_at <= Date.now(),
      views: share.views,
      last_viewed_at: share.last_viewed_at,
      clips: share.clip_uids.map((uid) => {
        const clip = clips.get(uid);
        return {
          uid,
          title: clip?.title ?? uid,
          size: clip ? Number(clip.size) : 0,
          mime: clip?.mime ?? 'audio/ogg',
          created_at: clip?.created_at ?? share.created_at,
          has_audio: clip?.status === 'available',
        };
      }),
    };
  }

  async list(tenantId: string): Promise<ShareView[]> {
    const clips = await this.clipMap(tenantId);
    return (await this.store.listShares(tenantId))
      .sort((a, b) => b.created_at - a.created_at)
      .map((share) => this.view(share, clips));
  }

  async revoke(tenantId: string, id: string, actor = ''): Promise<boolean> {
    const ok = await this.store.revokeShare(id, tenantId);
    if (ok) {
      await this.store.logAccess({
        at: Date.now(), tenant_id: tenantId, actor, tool: 'shares.revoke', ok: true, scopes: [],
      });
    }
    return ok;
  }

  /** A link is live only while it is neither revoked nor past its expiry instant. */
  async liveShare(id: string): Promise<ShareLink | null> {
    const share = await this.store.getShare(id);
    if (!share || share.revoked) return null;
    if (share.expires_at !== null && share.expires_at <= Date.now()) return null;
    return share;
  }

  /** Checks a visitor passcode and mints a grant scoped to this share. */
  async unlock(id: string, passcode: string): Promise<ShareGrant | null> {
    const share = await this.liveShare(id);
    if (!share) return null;
    if (share.passcode_hash && !verifyPassword(String(passcode ?? ''), share.passcode_hash)) return null;
    return this.mintGrant(share);
  }

  private mintGrant(share: ShareLink): ShareGrant {
    const ttl = share.expires_at === null
      ? GRANT_TTL_MS
      : Math.max(1000, Math.min(GRANT_TTL_MS, share.expires_at - Date.now()));
    const expiresAt = Date.now() + ttl;
    const body = Buffer.from(JSON.stringify({ s: share.id, exp: expiresAt })).toString('base64url');
    const mac = createHmac('sha256', this.config.appSecret).update(`share-grant:${body}`).digest('base64url');
    return { token: `${body}.${mac}`, expires_at: expiresAt };
  }

  private grantValid(share: ShareLink, grant: string | null | undefined): boolean {
    if (!grant) return false;
    const [body, mac] = grant.split('.');
    if (!body || !mac) return false;
    const expected = createHmac('sha256', this.config.appSecret).update(`share-grant:${body}`).digest('base64url');
    if (mac.length !== expected.length) return false;
    if (!timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) return false;
    try {
      const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as { s?: string; exp?: number };
      return payload.s === share.id && typeof payload.exp === 'number' && payload.exp > Date.now();
    } catch {
      return false;
    }
  }

  /** Whether the visitor may read this share: open links pass, locked ones need a valid grant. */
  private canRead(share: ShareLink, grant: string | null | undefined): boolean {
    return !share.passcode_hash || this.grantValid(share, grant);
  }

  /**
   * Recipient-facing metadata. Clips whose audio was released are skipped
   * instead of handed back as broken players.
   */
  async publicView(id: string, grant?: string | null): Promise<PublicShareResult> {
    const share = await this.liveShare(id);
    if (!share) return { status: 'missing' };
    if (!this.canRead(share, grant)) return { status: 'passcode' };
    const clips: PublicShareView['clips'] = [];
    for (const uid of share.clip_uids) {
      const probe = await this.sync.headAudio(share.tenant_id, uid);
      if (!probe) continue;
      clips.push({
        uid: probe.clip.uid,
        title: probe.clip.title,
        size: probe.size,
        mime: probe.clip.mime,
        created_at: Number(probe.clip.created_at),
      });
    }
    return {
      status: 'ok',
      view: {
        id: share.id,
        note: share.note,
        created_at: share.created_at,
        expires_at: share.expires_at,
        allow_download: share.allow_download !== false,
        has_passcode: !!share.passcode_hash,
        clips,
      },
    };
  }

  async recordView(id: string): Promise<void> {
    await this.store.touchShareView(id, Date.now());
  }

  /** Metadata for one clip on a live share, or the reason the visitor cannot see it. */
  async probeSharedAudio(id: string, uid: string, grant?: string | null): Promise<SharedAudioResult> {
    const share = await this.liveShare(id);
    if (!share || !share.clip_uids.includes(uid)) return { status: 'missing' };
    if (!this.canRead(share, grant)) return { status: 'passcode' };
    const probe = await this.sync.headAudio(share.tenant_id, uid);
    return probe ? { status: 'ok', share, probe } : { status: 'missing' };
  }

  async openSharedAudio(
    id: string,
    uid: string,
    range?: ByteRange,
    grant?: string | null,
  ): Promise<{ clip: Clip; size: number; stream: NodeJS.ReadableStream } | null> {
    const share = await this.liveShare(id);
    if (!share || !share.clip_uids.includes(uid)) return null;
    if (!this.canRead(share, grant)) return null;
    return this.sync.openAudio(share.tenant_id, uid, range);
  }
}
