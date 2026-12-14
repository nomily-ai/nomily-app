export type StoreDriver = 'memory' | 'postgres';
export type BlobDriver = 'fs' | 'minio';

export interface LlmConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface Config {
  port: number;
  publicUrl: string;
  appSecret: string;
  storeDriver: StoreDriver;
  blobDriver: BlobDriver;
  databaseUrl: string;
  blobDir: string;
  s3Endpoint: string;
  s3Bucket: string;
  s3AccessKey: string;
  s3SecretKey: string;
  retentionDays: number;
  tenantQuotaBytes: number;
  adminEmail: string;
  adminPassword: string;
  llm?: LlmConfig;
  /** Mail relay and the sending domain, for the accounts block on the phone. */
  mail: MailConfig;
}

export interface MailConfig {
  /** SMTP/relay URL; empty means mail delivery is not available. */
  relayUrl: string;
  /** Sending address, e.g. `no-reply@nomily.example.com`. */
  from: string;
}

/** Domain part of the configured sender, for "which mail account is this". */
export function mailDomain(mail: MailConfig): string {
  const at = mail.from.lastIndexOf('@');
  return at >= 0 ? mail.from.slice(at + 1) : '';
}

function required(value: string | undefined, name: string): string {
  if (!value) throw new Error(`${name} is required`);
  return value;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const storeDriver = (env.STORE_DRIVER ?? 'postgres') as StoreDriver;
  const blobDriver = (env.BLOB_DRIVER ?? 'minio') as BlobDriver;
  if (!['memory', 'postgres'].includes(storeDriver)) throw new Error('STORE_DRIVER must be memory or postgres');
  if (!['fs', 'minio'].includes(blobDriver)) throw new Error('BLOB_DRIVER must be fs or minio');

  const config: Config = {
    port: Number(env.PORT ?? 8080),
    publicUrl: env.NOMILY_PUBLIC_URL ?? `http://localhost:${env.PORT ?? 8080}`,
    // A fallback secret would let anyone forge device tokens. Require it
    // explicitly in production; keep a local-only default for `npm run dev`.
    appSecret: env.NOMILY_APP_SECRET ?? env.SECRET
      ?? (env.NODE_ENV === 'production'
        ? required(undefined, 'NOMILY_APP_SECRET')
        : 'dev-only-secret'),
    storeDriver,
    blobDriver,
    databaseUrl: env.DATABASE_URL ?? '',
    blobDir: env.BLOB_DIR ?? '/data/audio',
    s3Endpoint: env.S3_ENDPOINT ?? '',
    s3Bucket: env.S3_BUCKET ?? 'nomily-audio',
    s3AccessKey: env.S3_ACCESS_KEY ?? '',
    s3SecretKey: env.S3_SECRET_KEY ?? '',
    retentionDays: Number(env.RETENTION_DAYS ?? 30),
    tenantQuotaBytes: Number(env.NOMILY_TENANT_QUOTA ?? 20 * 1024 ** 3),
    adminEmail: env.NOMILY_ADMIN_EMAIL ?? 'admin@example.com',
    adminPassword: env.NOMILY_ADMIN_PASSWORD ?? '',
    mail: {
      relayUrl: env.NOMILY_MAIL_RELAY_URL ?? '',
      from: env.NOMILY_MAIL_FROM ?? '',
    },
  };

  if (storeDriver === 'postgres' && !config.databaseUrl) throw new Error('DATABASE_URL is required for postgres');
  if (blobDriver === 'minio' && (!config.s3Endpoint || !config.s3AccessKey || !config.s3SecretKey)) {
    throw new Error('S3_ENDPOINT, S3_ACCESS_KEY and S3_SECRET_KEY are required for minio');
  }
  if (env.NOMILY_LLM_BASE_URL && env.NOMILY_LLM_KEY) {
    config.llm = {
      baseUrl: env.NOMILY_LLM_BASE_URL.replace(/\/+$/, ''),
      apiKey: env.NOMILY_LLM_KEY,
      model: env.NOMILY_LLM_MODEL ?? 'gpt-4o-mini',
    };
  }
  return config;
}
