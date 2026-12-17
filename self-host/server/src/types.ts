export const ENTITIES = [
  'clip', 'transcript', 'memory', 'todo', 'person', 'meeting', 'card',
  'folder', 'library_item', 'tag', 'summary_run', 'pending_call',
] as const;
export type Entity = (typeof ENTITIES)[number];

export const SCOPES = ['read:memory', 'write:memory', 'full:transcripts', 'admin:gateway'] as const;
export type Scope = (typeof SCOPES)[number];

export interface Tenant {
  id: string;
  name: string;
  email: string;
  quota_bytes: number;
  created_at: number;
}

export interface Device {
  id: string;
  tenant_id: string;
  label: string;
  token_hash: string;
  paired_at: number;
  last_seen: number;
  revoked: boolean;
}

export interface Integration {
  id: string;
  tenant_id: string;
  name: string;
  key_hash: string;
  scopes: string[];
  created_at: number;
  revoked: boolean;
}

export interface Pairing {
  code_hash: string;
  tenant_id: string;
  expires_at: number;
  used: boolean;
}

export interface Op {
  seq?: number;
  tenant_id: string;
  entity: Entity;
  uid: string;
  kind: 'upsert' | 'delete';
  payload: Record<string, unknown>;
  updated_at: number;
  origin: 'device' | 'server';
  device_id?: string;
}

export interface RecordRow extends Op {
  seq: number;
  deleted: boolean;
}

export interface Clip {
  uid: string;
  tenant_id: string;
  title: string;
  folder_uid: string | null;
  sha256: string;
  size: number;
  mime: string;
  status: 'uploading' | 'available' | 'text_only' | 'deleted';
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

export interface UploadState {
  id: string;
  tenant_id: string;
  sha256: string;
  size: number;
  folder_uid: string | null;
  filename: string;
  mime: string;
  received: number[];
  chunk_size: number;
  created_at: number;
}

export interface AccessEntry {
  at: number;
  tenant_id: string;
  actor: string;
  tool: string;
  ok: boolean;
  scopes: string[];
}

export interface Webhook {
  id: string;
  tenant_id: string;
  url: string;
  secret: string;
  events: string[];
  created_at: number;
  revoked: boolean;
}

export interface Delivery {
  id: string;
  tenant_id: string;
  webhook_id: string;
  event: string;
  payload: Record<string, unknown>;
  attempts: number;
  next_at: number;
  status: 'pending' | 'dead' | 'delivered';
  last_error: string;
}

/**
 * A link that lets someone without a console account listen to one or more
 * clips. `id` doubles as the URL slug, so it is generated from 24 random bytes
 * and never derived from a clip or tenant id.
 */
export interface ShareLink {
  id: string;
  tenant_id: string;
  clip_uids: string[];
  note: string;
  created_by: string;
  created_at: number;
  expires_at: number | null;
  /** Whether recipients may download the original audio files. */
  allow_download: boolean;
  /** scrypt hash of the visitor passcode; null when the link is open. */
  passcode_hash: string | null;
  revoked: boolean;
  views: number;
  last_viewed_at: number | null;
}

export interface DomainEvent {
  type: 'clip.created' | 'audio.ready' | 'transcript.ready' | 'summary.ready' | 'memory.created';
  tenant_id: string;
  uid: string;
  at: number;
  data: Record<string, unknown>;
}

export interface Principal {
  tenant_id: string;
  actor: string;
  kind: 'device' | 'integration' | 'admin';
  scopes: string[];
  device_id?: string;
}

/** Who may sign in to the console, and what they may touch. */
export type AdminRole = 'owner' | 'admin' | 'viewer';

export const ADMIN_ROLES: AdminRole[] = ['owner', 'admin', 'viewer'];

export interface AdminUser {
  id: string;
  email: string;
  password_hash: string;
  role: AdminRole;
  /** Everything this account sees is scoped to this tenant. */
  tenant_id: string;
  disabled: boolean;
  /** Bumped on password change, so older sessions stop verifying. */
  version: number;
  created_at: number;
  last_login_at: number;
}
