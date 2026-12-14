import { randomUUID } from 'node:crypto';
import type { Store } from './store/store.js';
import type { Op, Principal, RecordRow } from './types.js';

export interface ToolDef {
  name: string;
  scopes: string[];
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface Registry {
  contractVersion: string;
  tools: ToolDef[];
}

type Args = Record<string, unknown>;

const PREVIEW = 500;

function asNumber(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function textOf(payload: Record<string, unknown>): string {
  return Object.entries(payload)
    .filter(([, v]) => typeof v === 'string')
    .map(([, v]) => v as string)
    .join('\n');
}

function dayOf(payload: Record<string, unknown>): string {
  const stamp = asNumber(payload.created_at ?? payload.updated_at ?? payload.start_ms, Date.now());
  return new Date(stamp).toISOString().slice(0, 10);
}

/** Which entity a queued write belongs to, and whether it is a delete. */
const WRITE_TOOLS: Record<string, { entity: Op['entity']; kind: Op['kind'] }> = {
  create_memory: { entity: 'memory', kind: 'upsert' },
  update_memory: { entity: 'memory', kind: 'upsert' },
  save_long_term_memory: { entity: 'memory', kind: 'upsert' },
  review_memories: { entity: 'memory', kind: 'upsert' },
  restore_memory: { entity: 'memory', kind: 'upsert' },
  delete_memory: { entity: 'memory', kind: 'delete' },
  forget_memory: { entity: 'memory', kind: 'delete' },
  set_conversation_style: { entity: 'memory', kind: 'upsert' },
  create_todo: { entity: 'todo', kind: 'upsert' },
  update_todo: { entity: 'todo', kind: 'upsert' },
  delete_todo: { entity: 'todo', kind: 'delete' },
  upsert_person: { entity: 'person', kind: 'upsert' },
  create_card: { entity: 'card', kind: 'upsert' },
  update_card: { entity: 'card', kind: 'upsert' },
  delete_card: { entity: 'card', kind: 'delete' },
  update_setting: { entity: 'memory', kind: 'upsert' },
  create_folder: { entity: 'folder', kind: 'upsert' },
  move_file: { entity: 'library_item', kind: 'upsert' },
  tag_file: { entity: 'library_item', kind: 'upsert' },
  set_file_status: { entity: 'library_item', kind: 'upsert' },
};

export class McpService {
  private readonly byName: Map<string, ToolDef>;

  constructor(
    private readonly store: Store,
    private readonly registry: Registry,
    private readonly complete?: (prompt: string) => Promise<string | null>,
  ) {
    this.byName = new Map(registry.tools.map((tool) => [tool.name, tool]));
  }

  tools(): ToolDef[] {
    return this.registry.tools;
  }

  scopesFor(name: string): string[] {
    return this.byName.get(name)?.scopes ?? ['read:memory'];
  }

  knows(name: string): boolean {
    return this.byName.has(name);
  }

  async call(principal: Principal, name: string, args: Args): Promise<Record<string, unknown>> {
    const write = WRITE_TOOLS[name];
    if (write) return this.queueWrite(principal, name, args, write);
    const handler = this.readHandlers[name];
    if (handler) return handler(principal, args);
    return {
      items: [],
      note: `${name} is not served by the self-hosted adapter yet; the phone still answers it.`,
    };
  }

  /**
   * The phone is authoritative, so a write cannot land here. Queue it as a
   * pending call the phone will replay through its own router, and say so
   * instead of pretending it succeeded.
   */
  private async queueWrite(
    principal: Principal,
    name: string,
    args: Args,
    target: { entity: Op['entity']; kind: Op['kind'] },
  ): Promise<Record<string, unknown>> {
    const now = Date.now();
    const uid = randomUUID();
    await this.store.applyOp({
      tenant_id: principal.tenant_id,
      entity: 'pending_call',
      uid,
      kind: 'upsert',
      payload: {
        tool: name,
        arguments: args,
        target_entity: target.entity,
        target_kind: target.kind,
        requested_by: principal.actor,
        requested_at: now,
        status: 'queued',
      },
      updated_at: now,
      origin: 'server',
    });
    return {
      status: 'queued',
      pending_uid: uid,
      note: 'Queued. The phone is authoritative, so this applies at its next sync.',
    };
  }

  private async rows(principal: Principal, entity: Op['entity']): Promise<RecordRow[]> {
    return this.store.listRecords(principal.tenant_id, entity);
  }

  private async find(principal: Principal, entity: Op['entity'], uid: string): Promise<RecordRow | null> {
    return this.store.getRecord(principal.tenant_id, entity, uid);
  }

  /** Substring search across the named entities, shared by the search_* tools. */
  private async searchRows(
    principal: Principal,
    entities: Op['entity'][],
    args: Args,
  ): Promise<Record<string, unknown>> {
    const query = String(args.query ?? args.q ?? '').toLowerCase();
    if (!query) return { items: [] };
    const limit = asNumber(args.limit, 10);
    const hits: Record<string, unknown>[] = [];
    for (const entity of entities) {
      for (const row of await this.rows(principal, entity)) {
        const body = textOf(row.payload);
        const at = body.toLowerCase().indexOf(query);
        if (at === -1) continue;
        hits.push({
          entity, uid: row.uid,
          payload: row.payload,
          snippet: body.slice(Math.max(0, at - 80), at + 160),
          created_at: row.updated_at,
        });
      }
    }
    hits.sort((a, b) => (b.created_at as number) - (a.created_at as number));
    return { items: hits.slice(0, limit), query };
  }

  private readonly readHandlers: Record<string, (p: Principal, a: Args) => Promise<Record<string, unknown>>> = {
    list_day: async (principal, args) => {
      const day = typeof args.date === 'string' ? args.date : null;
      const days = asNumber(args.days, 7);
      const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
      const counts = new Map<string, Record<string, number>>();
      for (const entity of ['clip', 'transcript', 'memory', 'todo'] as const) {
        for (const row of await this.rows(principal, entity)) {
          const date = dayOf(row.payload);
          if (day && date !== day) continue;
          if (!day && row.updated_at < cutoff) continue;
          const entry = counts.get(date) ?? {};
          entry[entity] = (entry[entity] ?? 0) + 1;
          counts.set(date, entry);
        }
      }
      return {
        days: [...counts.entries()]
          .sort((a, b) => b[0].localeCompare(a[0]))
          .map(([date, entry]) => ({ date, ...entry })),
      };
    },

    list_recordings: async (principal, args) => {
      const limit = asNumber(args.limit, 50);
      const clips = await this.store.listClips(principal.tenant_id);
      return {
        items: clips.slice(0, limit).map((clip) => ({
          uid: clip.uid, title: clip.title, folder_uid: clip.folder_uid,
          status: clip.status, size: clip.size, created_at: clip.created_at,
        })),
        total: clips.length,
      };
    },

    get_transcripts: async (principal, args) => {
      const full = principal.scopes.includes('full:transcripts');
      const limit = asNumber(args.limit, 20);
      const rows = (await this.rows(principal, 'transcript')).slice(0, limit);
      return {
        items: rows.map((row) => {
          const text = String(row.payload.text ?? '');
          return {
            uid: row.uid,
            clip_uid: row.payload.clip_uid ?? null,
            text: full ? text : text.slice(0, PREVIEW),
            truncated: !full && text.length > PREVIEW,
            created_at: row.updated_at,
          };
        }),
        note: full ? undefined : 'Reads beyond 500 characters need the full:transcripts scope.',
      };
    },

    search_evidence: async (principal, args) => {
      const query = String(args.query ?? args.q ?? '').toLowerCase();
      if (!query) return { items: [] };
      const limit = asNumber(args.limit, 10);
      const hits: Record<string, unknown>[] = [];
      for (const entity of ['transcript', 'memory', 'meeting'] as const) {
        for (const row of await this.rows(principal, entity)) {
          const body = textOf(row.payload);
          const at = body.toLowerCase().indexOf(query);
          if (at === -1) continue;
          hits.push({
            entity, uid: row.uid,
            snippet: body.slice(Math.max(0, at - 80), at + 160),
            created_at: row.updated_at,
          });
        }
      }
      return { items: hits.slice(0, limit), query };
    },

    get_memory_item: async (principal, args) => {
      const uid = String(args.uid ?? args.id ?? '');
      const row = await this.find(principal, 'memory', uid);
      return row ? { item: { uid: row.uid, ...row.payload } } : { item: null };
    },
    read_transcript: async (principal, args) => {
      const uid = String(args.uid ?? args.id ?? '');
      const row = await this.find(principal, 'transcript', uid);
      return row ? { item: { uid: row.uid, ...row.payload } } : { item: null };
    },
    read_meeting: async (principal, args) => {
      const uid = String(args.uid ?? args.id ?? '');
      const row = await this.find(principal, 'meeting', uid);
      return row ? { item: { uid: row.uid, ...row.payload } } : { item: null };
    },

    get_open_loops: async (principal, args) => {
      const doneOnly = Boolean(args.doneOnly);
      const todos = await this.rows(principal, 'todo');
      return {
        items: todos
          .filter((row) => Boolean(row.payload.done) === doneOnly)
          .map((row) => ({ uid: row.uid, ...row.payload })),
      };
    },

    get_decisions: async (principal, args) => {
      const limit = asNumber(args.limit, 20);
      const memories = await this.rows(principal, 'memory');
      return {
        items: memories
          .filter((row) => String(row.payload.kind ?? '').includes('decision'))
          .slice(0, limit)
          .map((row) => ({ uid: row.uid, ...row.payload })),
      };
    },

    get_people_context: async (principal, args) => {
      const name = String(args.name ?? args.person ?? '');
      const people = await this.rows(principal, 'person');
      const person = people.find((row) => String(row.payload.name ?? '').includes(name));
      if (!person) return { person: null, related_memories: [], related_todos: [] };
      const memories = (await this.rows(principal, 'memory'))
        .filter((row) => textOf(row.payload).includes(name)).slice(0, 20);
      const todos = (await this.rows(principal, 'todo'))
        .filter((row) => textOf(row.payload).includes(name)).slice(0, 20);
      return {
        person: { uid: person.uid, ...person.payload },
        related_memories: memories.map((row) => ({ uid: row.uid, ...row.payload })),
        related_todos: todos.map((row) => ({ uid: row.uid, ...row.payload })),
      };
    },

    get_context_bundle: async (principal, args) => {
      const query = String(args.query ?? '');
      const evidence = await this.readHandlers.search_evidence(principal, { query, limit: 12 });
      const loops = await this.readHandlers.get_open_loops(principal, {});
      return { query, evidence, open_loops: loops };
    },

    summarize_window: async (principal, args) => {
      const days = asNumber(args.days, 7);
      const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
      const transcripts = (await this.rows(principal, 'transcript')).filter((row) => row.updated_at >= cutoff);
      const body = transcripts.map((row) => String(row.payload.text ?? '')).join('\n').slice(0, 12000);
      if (!body) return { summary: '', note: 'No transcript in the requested window.', as_of_ms: Date.now() };
      if (!this.complete) {
        return {
          summary: body.slice(0, 800),
          note: 'No language model configured on this server; returned an extract instead.',
          as_of_ms: Date.now(),
        };
      }
      const answer = await this.complete(`Summarize the following transcripts in ${days} days:\n\n${body}`);
      return { summary: answer ?? '', as_of_ms: Date.now(), sources: transcripts.map((row) => row.uid) };
    },

    list_folders: async (principal) => {
      const folders = await this.rows(principal, 'folder');
      return {
        items: folders.map((row) => ({
          uid: row.uid,
          parent_uid: row.payload.parent_uid ?? null,
          name: row.payload.name ?? '',
          color: row.payload.color ?? '',
          sort_order: row.payload.sort_order ?? 0,
        })),
      };
    },

    list_files: async (principal, args) => {
      const folder = args.folder_uid ? String(args.folder_uid) : null;
      const items = await this.rows(principal, 'library_item');
      return {
        items: items
          .filter((row) => !folder || String(row.payload.folder_uid ?? '') === folder)
          .map((row) => ({ uid: row.uid, ...row.payload })),
      };
    },

    list_templates: async (principal) => {
      const templates = await this.rows(principal, 'library_item');
      return { items: templates.filter((row) => row.payload.kind === 'template').map((row) => ({ uid: row.uid, ...row.payload })) };
    },

    list_memory_changes: async (principal) => ({ items: (await this.rows(principal, 'memory')).map((row) => ({ uid: row.uid, ...row.payload })) }),

    list_memory_review: async (principal) => ({
      items: (await this.rows(principal, 'pending_call')).map((row) => ({ uid: row.uid, ...row.payload })),
    }),

    read_recording: async (principal, args) => {
      const uid = String(args.id ?? args.uid ?? '');
      const clip = await this.store.getClip(principal.tenant_id, uid);
      if (!clip || clip.status === 'deleted') return { item: null };
      const item: Record<string, unknown> = {
        uid: clip.uid, title: clip.title, folder_uid: clip.folder_uid,
        status: clip.status, size: clip.size, mime: clip.mime, created_at: clip.created_at,
      };
      if (args.include_transcript) {
        const transcripts = (await this.rows(principal, 'transcript'))
          .filter((row) => String(row.payload.clip_uid ?? '') === uid);
        item.transcript = transcripts.map((row) => ({ uid: row.uid, text: String(row.payload.text ?? '') }));
      }
      if (args.include_summary) {
        const runs = (await this.rows(principal, 'summary_run'))
          .filter((row) => String(row.payload.clip_uid ?? '') === uid);
        item.summary = runs.map((row) => ({ uid: row.uid, ...row.payload }));
      }
      return { item };
    },

    search_memories: async (principal, args) => {
      const result = await this.searchRows(principal, ['memory'], args);
      if (args.kind) {
        result.items = (result.items as { payload?: Record<string, unknown> }[])
          .filter((hit) => String(hit.payload?.kind ?? '') === String(args.kind));
      }
      return result;
    },
    search_transcripts: async (principal, args) => {
      const result = await this.searchRows(principal, ['transcript'], args);
      const from = asNumber(args.from_ms, -Infinity);
      const to = asNumber(args.to_ms, Infinity);
      if (args.date) {
        result.items = (result.items as { created_at?: number }[])
          .filter((hit) => new Date(hit.created_at ?? 0).toISOString().slice(0, 10) === String(args.date));
      }
      result.items = (result.items as { created_at?: number }[])
        .filter((hit) => (hit.created_at ?? 0) >= from && (hit.created_at ?? 0) <= to);
      return result;
    },
    search_meetings: async (principal, args) => this.searchRows(principal, ['meeting'], args),
    search_chats: async (principal, args) => {
      const result = await this.searchRows(principal, ['transcript', 'meeting'], args);
      if (args.topic_id) {
        result.items = (result.items as { payload?: Record<string, unknown> }[])
          .filter((hit) => String(hit.payload?.topic_id ?? '') === String(args.topic_id));
      }
      return result;
    },

    read_todo: async (principal, args) => {
      const row = await this.find(principal, 'todo', String(args.id ?? args.uid ?? ''));
      return row ? { item: { uid: row.uid, ...row.payload } } : { item: null };
    },
    read_card: async (principal, args) => {
      const row = await this.find(principal, 'card', String(args.id ?? args.uid ?? ''));
      return row ? { item: { uid: row.uid, ...row.payload } } : { item: null };
    },
    read_person: async (principal, args) => {
      const row = await this.find(principal, 'person', String(args.id ?? args.uid ?? ''));
      return row ? { item: { uid: row.uid, ...row.payload } } : { item: null };
    },
    read_settings: async (principal, args) => {
      const keys = Array.isArray(args.keys) ? args.keys.map(String) : null;
      const rows = await this.rows(principal, 'memory');
      const settings = rows
        .filter((row) => String(row.payload.kind ?? '') === 'setting')
        .filter((row) => !keys || keys.includes(String(row.payload.key ?? row.uid)));
      return {
        items: settings.map((row) => ({ key: row.payload.key ?? row.uid, value: row.payload.value ?? '', uid: row.uid })),
      };
    },

    get_timeline: async (principal, args) => {
      const limit = asNumber(args.limit, 50);
      const from = asNumber(args.from_ms, -Infinity);
      const to = asNumber(args.to_ms, Infinity);
      const types = Array.isArray(args.type) ? args.type.map(String)
        : args.type ? [String(args.type)] : null;
      const entities = (types ?? ['clip', 'transcript', 'memory', 'todo', 'meeting', 'card', 'person']) as Op['entity'][];
      const items: Record<string, unknown>[] = [];
      for (const entity of entities) {
        for (const row of await this.rows(principal, entity)) {
          if (row.updated_at < from || row.updated_at > to) continue;
          if (args.date && dayOf(row.payload) !== String(args.date)) continue;
          items.push({ entity, uid: row.uid, at: row.updated_at, ...row.payload });
        }
      }
      items.sort((a, b) => (b.at as number) - (a.at as number));
      return { items: items.slice(0, limit) };
    },

    render_template_prompt: async (principal, args) => {
      const key = String(args.template_key ?? '');
      const templates = await this.rows(principal, 'library_item');
      const template = templates.find((row) =>
        String(row.payload.key ?? row.payload.template_key ?? '') === key || row.uid === key);
      if (!template) return { prompt: '', note: `Template not found: ${key}` };
      const body = String(template.payload.body ?? template.payload.prompt ?? template.payload.text ?? '');
      const transcript = String(args.transcript ?? '');
      return { prompt: body.replace(/\{\{\s*transcript\s*\}\}/gi, transcript), template_key: key };
    },
    summarize_with_template: async (principal, args) => {
      const rendered = await this.readHandlers.render_template_prompt(principal, {
        template_key: args.template_key,
        transcript: '',
      });
      const source = await this.find(principal, args.item_type as Op['entity'], String(args.source_id ?? ''));
      if (!source) return { summary: '', note: `Source not found: ${String(args.source_id ?? '')}` };
      const transcript = textOf(source.payload);
      const body = String(rendered.prompt ?? '').replace(/\{\{\s*transcript\s*\}\}/gi, transcript)
        || `Summarize the following using template ${String(args.template_key ?? '')}:\n\n${transcript}`;
      if (!this.complete) {
        return { summary: transcript.slice(0, 800), note: 'No language model configured; returned an extract.', prompt: body };
      }
      const summary = await this.complete(body);
      return { summary: summary ?? '', prompt: body, as_of_ms: Date.now(), sources: [source.uid] };
    },

    list_rejected_memories: async (principal, args) => {
      const limit = asNumber(args.limit, 50);
      const rows = (await this.rows(principal, 'memory'))
        .filter((row) => String(row.payload.status ?? '') === 'rejected');
      return { items: rows.slice(0, limit).map((row) => ({ uid: row.uid, ...row.payload })) };
    },
    get_conversation_style: async (principal) => {
      const rows = await this.rows(principal, 'memory');
      const style = rows.find((row) => String(row.payload.kind ?? '') === 'conversation_style');
      return style ? { style: { uid: style.uid, ...style.payload } } : { style: null };
    },
    get_long_term_memory: async (principal, args) => {
      const limit = asNumber(args.limit, 20);
      const topic = args.topic ? String(args.topic) : null;
      const rows = (await this.rows(principal, 'memory'))
        .filter((row) => String(row.payload.kind ?? '') === 'long_term')
        .filter((row) => !topic || String(row.payload.topic ?? '').includes(topic));
      return { items: rows.slice(0, limit).map((row) => ({ uid: row.uid, ...row.payload })) };
    },

  };
}
