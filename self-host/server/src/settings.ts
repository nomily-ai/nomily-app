import type { Config, LlmConfig, MailConfig } from './config.js';
import type { Store } from './store/store.js';

export const SETTING_KEYS = {
  llmBaseUrl: 'llm.baseUrl',
  llmApiKey: 'llm.apiKey',
  llmModel: 'llm.model',
  mailRelay: 'mail.relayUrl',
  mailFrom: 'mail.from',
} as const;

/** What the console may show: secrets are reported as "present", never echoed. */
export interface SettingsView {
  llm: { baseUrl: string; model: string; hasKey: boolean; fromEnv: boolean };
  mail: { relayUrl: string; from: string; fromEnv: boolean };
}

/**
 * Console settings that used to live only in the environment.
 *
 * A value saved here wins; the environment stays as the seed, so an existing
 * deployment keeps working until someone edits it in the console.
 */
export class SettingsService {
  constructor(private readonly store: Store, private readonly config: Config) {}

  async llm(): Promise<LlmConfig | undefined> {
    const stored = await this.store.listSettings();
    const baseUrl = (stored[SETTING_KEYS.llmBaseUrl] ?? this.config.llm?.baseUrl ?? '').replace(/\/+$/, '');
    const apiKey = stored[SETTING_KEYS.llmApiKey] ?? this.config.llm?.apiKey ?? '';
    const model = stored[SETTING_KEYS.llmModel] ?? this.config.llm?.model ?? '';
    if (!baseUrl || !apiKey) return undefined;
    return { baseUrl, apiKey, model: model || 'gpt-4o-mini' };
  }

  async mail(): Promise<MailConfig> {
    const stored = await this.store.listSettings();
    return {
      relayUrl: stored[SETTING_KEYS.mailRelay] ?? this.config.mail.relayUrl,
      from: stored[SETTING_KEYS.mailFrom] ?? this.config.mail.from,
    };
  }

  async view(): Promise<SettingsView> {
    const stored = await this.store.listSettings();
    const mail = await this.mail();
    // Unlike llm(), this reports what is *saved*, not what is usable: an address
    // without a key is still something the console must show, otherwise saving
    // a base URL first and the key second looks like the save was lost.
    const baseUrl = (stored[SETTING_KEYS.llmBaseUrl] ?? this.config.llm?.baseUrl ?? '').replace(/\/+$/, '');
    const model = stored[SETTING_KEYS.llmModel] ?? this.config.llm?.model ?? '';
    const apiKey = stored[SETTING_KEYS.llmApiKey] ?? this.config.llm?.apiKey ?? '';
    return {
      llm: {
        baseUrl,
        model,
        hasKey: Boolean(apiKey),
        fromEnv: Boolean(this.config.llm && stored[SETTING_KEYS.llmBaseUrl] === undefined),
      },
      mail: {
        relayUrl: mail.relayUrl,
        from: mail.from,
        fromEnv: Boolean(
          (this.config.mail.relayUrl || this.config.mail.from)
          && !stored[SETTING_KEYS.mailRelay] && !stored[SETTING_KEYS.mailFrom],
        ),
      },
    };
  }

  /**
   * Writes only the fields the caller sent. An empty string clears the stored
   * value, which falls back to the environment again.
   */
  async write(patch: {
    llm?: { baseUrl?: string; apiKey?: string; model?: string };
    mail?: { relayUrl?: string; from?: string };
  }): Promise<void> {
    const writes: [string, string | undefined][] = [
      [SETTING_KEYS.llmBaseUrl, patch.llm?.baseUrl?.trim()],
      [SETTING_KEYS.llmApiKey, patch.llm?.apiKey?.trim()],
      [SETTING_KEYS.llmModel, patch.llm?.model?.trim()],
      [SETTING_KEYS.mailRelay, patch.mail?.relayUrl?.trim()],
      [SETTING_KEYS.mailFrom, patch.mail?.from?.trim()],
    ];
    for (const [key, value] of writes) {
      if (value === undefined) continue;
      if (value === '') await this.store.deleteSetting(key);
      else await this.store.putSetting(key, value);
    }
  }

  /** One cheap round-trip so the console can say "this key works" before saving. */
  async testLlm(): Promise<{ ok: boolean; model?: string; error?: string }> {
    const llm = await this.llm();
    if (!llm) return { ok: false, error: '还没有配置地址或密钥' };
    try {
      const response = await fetch(`${llm.baseUrl}/models`, {
        headers: { authorization: `Bearer ${llm.apiKey}` },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) return { ok: false, error: `服务返回 HTTP ${response.status}` };
      return { ok: true, model: llm.model };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  }
}
