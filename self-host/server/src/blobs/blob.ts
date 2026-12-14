import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rm, stat, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import * as Minio from 'minio';

/**
 * Half-open byte window, matching HTTP semantics: `end` is inclusive and both
 * bounds are already clamped to the object size by the caller.
 */
export interface ByteRange {
  start: number;
  end: number;
}

/** Audio blobs never go into the database: one hour of Opus is 15-20 MB. */
export interface BlobStore {
  init(): Promise<void>;
  put(key: string, data: Buffer): Promise<void>;
  get(key: string, range?: ByteRange): Promise<Readable>;
  stat(key: string): Promise<{ size: number } | null>;
  delete(key: string): Promise<void>;
  /** Concatenate `parts` into `key` without pulling them through the process when the backend can. */
  compose(key: string, parts: string[]): Promise<void>;
}

export class FsBlobStore implements BlobStore {
  constructor(private readonly root: string) {}

  private path(key: string): string {
    const safe = key.split('/').filter((p) => p && p !== '..').join('/');
    return join(this.root, safe);
  }

  async init(): Promise<void> {
    await mkdir(this.root, { recursive: true });
  }

  async put(key: string, data: Buffer): Promise<void> {
    const target = this.path(key);
    await mkdir(dirname(target), { recursive: true });
    await pipeline(Readable.from(data), createWriteStream(target));
  }

  async get(key: string, range?: ByteRange): Promise<Readable> {
    // Ranged reads are what let the phone stream instead of downloading: the
    // player asks for a window first and seeks by asking again.
    return createReadStream(this.path(key), range ? { start: range.start, end: range.end } : undefined);
  }

  async stat(key: string): Promise<{ size: number } | null> {
    try {
      const info = await stat(this.path(key));
      return { size: info.size };
    } catch {
      return null;
    }
  }

  async delete(key: string): Promise<void> {
    const target = this.path(key);
    await rm(target, { force: true });
    const dir = dirname(target);
    const entries = await readdir(dir).catch(() => [] as string[]);
    if (entries.length === 0) await rm(dir, { recursive: true, force: true });
  }

  async compose(key: string, parts: string[]): Promise<void> {
    const target = this.path(key);
    await mkdir(dirname(target), { recursive: true });
    const out = createWriteStream(target);
    for (const part of parts) {
      await pipeline(createReadStream(this.path(part)), out, { end: false });
    }
    await new Promise<void>((resolve, reject) => {
      out.end((error?: Error | null) => (error ? reject(error) : resolve()));
    });
  }
}

export class MinioBlobStore implements BlobStore {
  private client: Minio.Client;

  constructor(
    private readonly options: {
      endPoint: string;
      port: number;
      useSSL: boolean;
      accessKey: string;
      secretKey: string;
      bucket: string;
    },
  ) {
    this.client = new Minio.Client({
      endPoint: options.endPoint,
      port: options.port,
      useSSL: options.useSSL,
      accessKey: options.accessKey,
      secretKey: options.secretKey,
    });
  }

  async init(): Promise<void> {
    const exists = await this.client.bucketExists(this.options.bucket);
    if (!exists) await this.client.makeBucket(this.options.bucket);
  }

  async put(key: string, data: Buffer): Promise<void> {
    await this.client.putObject(this.options.bucket, key, data, data.length);
  }

  async get(key: string, range?: ByteRange): Promise<Readable> {
    if (!range) return this.client.getObject(this.options.bucket, key);
    const length = range.end - range.start + 1;
    return this.client.getPartialObject(this.options.bucket, key, range.start, length);
  }

  async stat(key: string): Promise<{ size: number } | null> {
    try {
      const info = await this.client.statObject(this.options.bucket, key);
      return { size: info.size };
    } catch {
      return null;
    }
  }

  async delete(key: string): Promise<void> {
    await this.client.removeObject(this.options.bucket, key);
  }

  async compose(key: string, parts: string[]): Promise<void> {
    const bucket = this.options.bucket;
    const client = this.client;
    // Stream the parts into one object. MinIO can compose server-side, but the
    // SDK call needs bucket-item plumbing that changes between versions, and a
    // wrong guess here would corrupt audio silently. Uploads are chunk-sized
    // and infrequent; correctness first.
    const body = Readable.from(
      (async function* () {
        for (const part of parts) {
          const object = await client.getObject(bucket, part);
          for await (const chunk of object) yield chunk as Buffer;
        }
      })(),
    );
    await this.client.putObject(bucket, key, body);
  }
}
