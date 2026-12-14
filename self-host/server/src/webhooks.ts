import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import type { Config } from './config.js';
import type { Store } from './store/store.js';
import type { Delivery, DomainEvent, Principal, Webhook } from './types.js';
import { log } from './log.js';

export function signBody(body: string, secret: string): string {
  return `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;
}

export class WebhookService {
  private readonly fetchImpl: typeof fetch;
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly store: Store,
    private readonly config: Config,
    fetchImpl: typeof fetch = fetch,
  ) {
    this.fetchImpl = fetchImpl;
  }

  async register(principal: Principal, url: string, events: string[]): Promise<{ webhook: Webhook; secret: string }> {
    const parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('webhook URL must be http or https');
    const secret = randomBytes(32).toString('hex');
    const webhook: Webhook = {
      id: randomUUID(),
      tenant_id: principal.tenant_id,
      url,
      secret,
      events: events.length ? events : ['*'],
      created_at: Date.now(),
      revoked: false,
    };
    await this.store.putWebhook(webhook);
    return { webhook, secret };
  }

  async list(principal: Principal): Promise<Webhook[]> {
    return this.store.listWebhooks(principal.tenant_id);
  }

  revoke(principal: Principal, id: string): Promise<boolean> {
    return this.store.revokeWebhook(id, principal.tenant_id);
  }

  dead(principal: Principal): Promise<Delivery[]> {
    return this.store.listDeliveries(principal.tenant_id, 'dead');
  }

  async replay(principal: Principal, id: string): Promise<boolean> {
    const delivery = await this.store.getDelivery(id);
    if (!delivery || delivery.tenant_id !== principal.tenant_id) return false;
    await this.store.putDelivery({ ...delivery, status: 'pending', attempts: 0, next_at: Date.now() });
    return true;
  }

  /** One drain: events become deliveries, then due deliveries are attempted. */
  async drain(now = Date.now()): Promise<number> {
    const events = await this.store.consumeEvents(100);
    for (const event of events) await this.fanOut(event);
    const due = await this.store.listDueDeliveries(now);
    let sent = 0;
    for (const delivery of due) {
      if (await this.send(delivery, now)) sent += 1;
    }
    return sent;
  }

  private async fanOut(event: DomainEvent): Promise<void> {
    const hooks = await this.store.listWebhooks(event.tenant_id);
    for (const hook of hooks) {
      if (!hook.events.includes('*') && !hook.events.includes(event.type)) continue;
      const delivery: Delivery = {
        id: randomUUID(),
        tenant_id: event.tenant_id,
        webhook_id: hook.id,
        event: event.type,
        payload: { type: event.type, uid: event.uid, at: event.at, data: event.data },
        attempts: 0,
        next_at: event.at,
        status: 'pending',
        last_error: '',
      };
      await this.store.putDelivery(delivery);
    }
  }

  private async send(delivery: Delivery, now: number): Promise<boolean> {
    const hooks = await this.store.listWebhooks(delivery.tenant_id);
    const hook = hooks.find((h) => h.id === delivery.webhook_id);
    if (!hook) {
      await this.store.putDelivery({ ...delivery, status: 'dead', last_error: 'webhook revoked' });
      return false;
    }
    const body = JSON.stringify(delivery.payload);
    try {
      const response = await this.fetchImpl(hook.url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-nomily-event': delivery.event,
          'x-nomily-delivery': delivery.id,
          'x-nomily-signature': signBody(body, hook.secret),
        },
        body,
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      await this.store.putDelivery({ ...delivery, status: 'delivered', attempts: delivery.attempts + 1 });
      return true;
    } catch (error) {
      const attempts = delivery.attempts + 1;
      const dead = attempts >= 3;
      const delay = 30_000 * 4 ** (attempts - 1);
      await this.store.putDelivery({
        ...delivery,
        attempts,
        status: dead ? 'dead' : 'pending',
        next_at: now + delay,
        last_error: error instanceof Error ? error.message : String(error),
      });
      log.warning('webhook', 'delivery failed', {
        delivery: delivery.id, attempts, dead, error: delivery.last_error,
      });
      return false;
    }
  }

  /** Timer is best-effort: a restart replays due rows from the store. */
  start(intervalMs = 15_000): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.drain().catch((error) => log.error('webhook', 'drain failed', { error: String(error) }));
    }, intervalMs);
    this.timer.unref();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
