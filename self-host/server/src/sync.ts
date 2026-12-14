import { createHash, randomUUID } from 'node:crypto';
import type { Config } from './config.js';
import type { BlobStore, ByteRange } from './blobs/blob.js';
import type { Store } from './store/store.js';
import type { Clip, DomainEvent, Entity, Op, Principal, UploadState } from './types.js';
import { ENTITIES } from './types.js';
import { log } from './log.js';

export const CHUNK_SIZE = 4 * 1024 * 1024;

export class QuotaExceeded extends Error {
  constructor(readonly used: number, readonly limit: number, readonly requested: number) {
    super('quota exceeded');
    this.name = 'QuotaExceeded';
  }
}

export class SyncService {
  constructor(
    private readonly store: Store,
    private readonly blobs: BlobStore,
    private readonly config: Config,
  ) {}

  /** Ledger of what the server holds for a tenant, in bytes. */
  async usage(tenantId: string): Promise<number> {
    const clips = await this.store.listClips(tenantId);
    return clips.reduce((total, clip) => total + (clip.status === 'available' ? clip.size : 0), 0);
  }

  /**
   * Device-originated ops. The tenant always comes from the token, never from
   * the body: a device cannot write into another account.
   */
  async push(principal: Principal, ops: Op[]): Promise<{ applied: number; seq: number; rejected: string[] }> {
    const rejected: string[] = [];
    const events: DomainEvent[] = [];
    let applied = 0;

    for (const incoming of ops) {
      if (!ENTITIES.includes(incoming.entity)) {
        rejected.push(`${incoming.uid}: unknown entity ${incoming.entity}`);
        continue;
      }
      if (!incoming.uid || typeof incoming.updated_at !== 'number') {
        rejected.push(`${incoming.uid ?? '?'}: uid and updated_at are required`);
        continue;
      }
      const op: Op = {
        ...incoming,
        tenant_id: principal.tenant_id,
        origin: 'device',
        device_id: principal.device_id,
        payload: incoming.payload ?? {},
        kind: incoming.kind === 'delete' ? 'delete' : 'upsert',
      };
      const row = await this.store.applyOp(op);
      if (row.seq !== undefined) applied += 1;

      if (op.entity === 'clip' && op.kind === 'upsert') {
        await this.upsertClipFromPayload(op);
      }
      const event = this.eventFor(op);
      if (event) events.push(event);
    }

    if (events.length) await this.store.appendEvents(events);
    const { seq } = await this.store.since(principal.tenant_id, Number.MAX_SAFE_INTEGER);
    log.info('sync', 'push applied', { tenant: principal.tenant_id, applied, rejected: rejected.length });
    return { applied, seq, rejected };
  }

  private async upsertClipFromPayload(op: Op): Promise<void> {
    const payload = op.payload;
    const at = op.updated_at;
    await this.store.putClip({
      uid: op.uid,
      tenant_id: op.tenant_id,
      title: String(payload.title ?? payload.name ?? op.uid),
      folder_uid: payload.folder_uid ? String(payload.folder_uid) : null,
      sha256: String(payload.sha256 ?? ''),
      size: Number(payload.size ?? 0),
      mime: String(payload.mime ?? 'audio/ogg'),
      status: (payload.status as Clip['status']) ?? 'available',
      created_at: Number(payload.created_at ?? at),
      updated_at: at,
      deleted_at: null,
    });
  }

  private eventFor(op: Op): DomainEvent | null {
    if (op.kind === 'delete') return null;
    const base = { tenant_id: op.tenant_id, uid: op.uid, at: op.updated_at };
    switch (op.entity) {
      case 'memory':
        return { ...base, type: 'memory.created', data: op.payload };
      case 'transcript':
        return { ...base, type: 'transcript.ready', data: { ...op.payload, clip_uid: op.payload.clip_uid } };
      case 'clip':
        return { ...base, type: 'clip.created', data: op.payload };
      default:
        return null;
    }
  }

  /** Everything after `since`, tombstones included, plus the server clock. */
  async pull(principal: Principal, since: number): Promise<{ ops: Op[]; seq: number; as_of_ms: number }> {
    const { rows, seq } = await this.store.since(principal.tenant_id, Number.isFinite(since) ? since : 0);
    return {
      ops: rows.map((row) => ({
        seq: row.seq,
        tenant_id: row.tenant_id,
        entity: row.entity as Entity,
        uid: row.uid,
        kind: row.kind,
        payload: row.kind === 'delete' ? {} : row.payload,
        updated_at: row.updated_at,
        origin: row.origin,
        device_id: row.device_id,
      })),
      seq,
      as_of_ms: Date.now(),
    };
  }

  async beginUpload(
    principal: Principal,
    input: { sha256: string; size: number; filename: string; mime: string; folder_uid?: string },
  ): Promise<UploadState> {
    const tenant = await this.store.getTenant(principal.tenant_id);
    if (!tenant) throw new Error('tenant missing');
    if (!input.sha256 || !/^[0-9a-f]{64}$/i.test(input.sha256)) throw new Error('sha256 must be 64 hex characters');
    if (!Number.isFinite(input.size) || input.size <= 0) throw new Error('size must be positive');

    const used = await this.usage(principal.tenant_id);
    if (used + input.size > tenant.quota_bytes) {
      throw new QuotaExceeded(used, tenant.quota_bytes, input.size);
    }

    const upload: UploadState = {
      id: randomUUID(),
      tenant_id: principal.tenant_id,
      sha256: input.sha256.toLowerCase(),
      size: input.size,
      folder_uid: input.folder_uid ?? null,
      filename: input.filename || 'recording.ogg',
      mime: input.mime || 'audio/ogg',
      received: [],
      chunk_size: CHUNK_SIZE,
      created_at: Date.now(),
    };
    await this.store.putUpload(upload);
    return upload;
  }

  private partKey(tenantId: string, uploadId: string, index: number): string {
    return `uploads/${tenantId}/${uploadId}/part-${String(index).padStart(4, '0')}`;
  }

  /** Idempotent: re-sending a chunk overwrites it, so a dropped connection is cheap to recover. */
  async putChunk(principal: Principal, uploadId: string, index: number, data: Buffer): Promise<UploadState> {
    const upload = await this.store.getUpload(principal.tenant_id, uploadId);
    if (!upload) throw new Error('upload not found');
    const total = Math.max(1, Math.ceil(upload.size / upload.chunk_size));
    if (index < 0 || index >= total) throw new Error(`chunk index out of range 0..${total - 1}`);

    await this.blobs.put(this.partKey(upload.tenant_id, upload.id, index), data);
    if (!upload.received.includes(index)) upload.received.push(index);
    upload.received.sort((a, b) => a - b);
    await this.store.putUpload(upload);
    return upload;
  }

  getUploadState(tenantId: string, uploadId: string): Promise<UploadState | null> {
    return this.store.getUpload(tenantId, uploadId);
  }

  async completeUpload(principal: Principal, uploadId: string): Promise<{ clip: Clip; sha256: string }> {
    const upload = await this.store.getUpload(principal.tenant_id, uploadId);
    if (!upload) throw new Error('upload not found');
    const total = Math.max(1, Math.ceil(upload.size / upload.chunk_size));
    const missing = Array.from({ length: total }, (_, i) => i).filter((i) => !upload.received.includes(i));
    if (missing.length) throw new Error(`missing chunks: ${missing.join(', ')}`);

    const key = `audio/${upload.tenant_id}/${upload.id}`;
    const parts = Array.from({ length: total }, (_, i) => this.partKey(upload.tenant_id, upload.id, i));
    await this.blobs.compose(key, parts);

    const digest = await this.digest(key);
    if (digest !== upload.sha256) {
      await this.blobs.delete(key);
      throw new Error(`sha256 mismatch: expected ${upload.sha256}, got ${digest}`);
    }
    for (const part of parts) await this.blobs.delete(part);

    const now = Date.now();
    const clip: Clip = {
      uid: upload.id,
      tenant_id: upload.tenant_id,
      title: upload.filename,
      folder_uid: upload.folder_uid,
      sha256: upload.sha256,
      size: upload.size,
      mime: upload.mime,
      status: 'available',
      created_at: upload.created_at,
      updated_at: now,
      deleted_at: null,
    };
    await this.store.putClip(clip);
    const row = await this.store.applyOp({
      tenant_id: clip.tenant_id,
      entity: 'clip',
      uid: clip.uid,
      kind: 'upsert',
      payload: {
        title: clip.title, folder_uid: clip.folder_uid, sha256: clip.sha256,
        size: clip.size, mime: clip.mime, status: clip.status, created_at: clip.created_at,
      },
      updated_at: now,
      origin: 'device',
      device_id: principal.device_id,
    });
    await this.store.deleteUpload(upload.tenant_id, upload.id);
    await this.store.appendEvents([
      { type: 'audio.ready', tenant_id: clip.tenant_id, uid: clip.uid, at: now, data: { size: clip.size, mime: clip.mime } },
      { type: 'clip.created', tenant_id: clip.tenant_id, uid: clip.uid, at: now, data: { title: clip.title } },
    ]);
    log.info('sync', 'audio upload complete', { tenant: clip.tenant_id, clip: clip.uid, seq: row.seq });
    return { clip, sha256: digest };
  }

  private async digest(key: string): Promise<string> {
    const hash = createHash('sha256');
    const stream = await this.blobs.get(key);
    for await (const chunk of stream) hash.update(chunk as Buffer);
    return hash.digest('hex');
  }

  /**
   * Metadata-only lookup: no stream is opened, so HEAD and Range parsing cannot
   * leak file handles.
   */
  async headAudio(tenantId: string, uid: string): Promise<{ clip: Clip; size: number } | null> {
    const clip = await this.store.getClip(tenantId, uid);
    if (!clip || clip.status !== 'available') return null;
    const info = await this.blobs.stat(`audio/${clip.tenant_id}/${clip.uid}`);
    if (!info) return null;
    return { clip, size: info.size };
  }

  /**
   * Resolve a clip's blob for playback. `range` is already parsed and clamped by
   * the HTTP layer; the full size always comes back so the caller can answer
   * HEAD and 416 correctly.
   */
  async openAudio(
    tenantId: string,
    uid: string,
    range?: ByteRange,
  ): Promise<{ clip: Clip; size: number; stream: NodeJS.ReadableStream } | null> {
    const clip = await this.store.getClip(tenantId, uid);
    if (!clip || clip.status !== 'available') return null;
    const key = `audio/${clip.tenant_id}/${clip.uid}`;
    const info = await this.blobs.stat(key);
    if (!info) return null;
    const stream = range ? await this.blobs.get(key, range) : await this.blobs.get(key);
    return { clip, size: info.size, stream };
  }

  /**
   * Only an explicit user action on the phone reaches this. A local delete never
   * calls it: the audio is the only complete copy once the phone frees space.
   */
  async deleteClipCloud(principal: Principal, uid: string, now = Date.now()): Promise<boolean> {
    const clip = await this.store.getClip(principal.tenant_id, uid);
    if (!clip) return false;
    await this.store.softDeleteClip(principal.tenant_id, uid, now);
    await this.store.applyOp({
      tenant_id: principal.tenant_id,
      entity: 'clip',
      uid,
      kind: 'delete',
      payload: {},
      updated_at: now,
      origin: 'server',
    });
    log.info('sync', 'clip soft deleted', { tenant: principal.tenant_id, clip: uid });
    return true;
  }

  /**
   * Free the audio bytes now instead of waiting for the retention sweep. The
   * row survives as `text_only`: the transcript is what the user actually reads,
   * and an admin tidying up storage should not silently erase their notes.
   */
  async purgeClipAudio(tenantId: string, uid: string, now = Date.now()): Promise<'purged' | 'missing'> {
    const clip = await this.store.getClip(tenantId, uid);
    if (!clip) return 'missing';
    await this.blobs.delete(`audio/${clip.tenant_id}/${clip.uid}`);
    await this.store.demoteClipToText(tenantId, uid, now);
    log.info('sync', 'clip audio purged', { tenant: tenantId, clip: uid, freed: clip.size });
    return 'purged';
  }

  /** Retention sweep: drop the blob, keep the row as a tombstone. */
  async sweepRetention(now = Date.now()): Promise<number> {
    const cutoff = now - this.config.retentionDays * 24 * 60 * 60 * 1000;
    let purged = 0;
    for (const tenant of await this.store.allTenants()) {
      for (const clip of await this.store.listClips(tenant.id)) {
        if (clip.status !== 'deleted') continue;
        if (!clip.deleted_at || clip.deleted_at > cutoff) continue;
        await this.blobs.delete(`audio/${clip.tenant_id}/${clip.uid}`);
        purged += 1;
      }
    }
    return purged;
  }

  /**
   * Over quota: audio goes, words stay. Losing a transcript to a storage limit
   * would be a data loss the user never agreed to.
   */
  async enforceQuota(tenantId: string): Promise<number> {
    const tenant = await this.store.getTenant(tenantId);
    if (!tenant) return 0;
    let used = await this.usage(tenantId);
    if (used <= tenant.quota_bytes) return 0;
    const clips = (await this.store.listClips(tenantId))
      .filter((clip) => clip.status === 'available')
      .sort((a, b) => a.created_at - b.created_at);
    let demoted = 0;
    for (const clip of clips) {
      if (used <= tenant.quota_bytes) break;
      await this.blobs.delete(`audio/${clip.tenant_id}/${clip.uid}`);
      await this.store.demoteClipToText(tenantId, clip.uid, Date.now());
      used -= clip.size;
      demoted += 1;
    }
    if (demoted) log.warning('sync', 'quota enforcement demoted audio to text', { tenant: tenantId, demoted });
    return demoted;
  }
}
