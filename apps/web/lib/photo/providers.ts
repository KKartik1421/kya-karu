/**
 * AI services a student can connect with their own API key (ADR 0025).
 * Shared by the settings screen and the server; holds no secrets. Only these
 * fixed addresses are ever called, so the server can't be pointed elsewhere.
 */
export type ProviderId = 'gemini' | 'openai' | 'claude' | 'deepseek';

export interface Provider {
  readonly id: ProviderId;
  readonly label: string;
  readonly emoji: string;
  /** Model used unless the student types another (names change; it's editable). */
  readonly defaultModel: string;
  /** Tried in order when the default is busy (e.g. Google's "high demand" errors). */
  readonly backupModels: readonly string[];
  /** Where to make a key. */
  readonly keyUrl: string;
  /** How to get a key, step by step. */
  readonly steps: readonly string[];
  /** One honest line shown under the choice. */
  readonly note: string;
}

export const PROVIDERS: readonly Provider[] = [
  {
    id: 'gemini',
    label: 'Google Gemini',
    emoji: '✨',
    defaultModel: 'gemini-helium',
    backupModels: ['gemini-3.5-flash-lite'],
    keyUrl: 'https://aistudio.google.com/apikey',
    steps: [
      'Open Google AI Studio and sign in with your Google account.',
      'Tap “Create API key”. If it asks for a project, let it make one.',
      'Copy the long key, come back here and paste it below.',
    ],
    note: 'Free key from Google AI Studio. On the free plan Google may use what you send to improve its products.',
  },
  {
    id: 'openai',
    label: 'ChatGPT (OpenAI)',
    emoji: '💬',
    defaultModel: 'gpt-6-luna',
    backupModels: [],
    keyUrl: 'https://platform.openai.com/api-keys',
    steps: [
      'Open the OpenAI platform and sign in.',
      'Add a little credit under Billing: keys don’t work without it.',
      'Tap “Create new secret key”, copy it (it’s shown once) and paste it below.',
    ],
    note: 'Pay-as-you-go key from the OpenAI platform. A ChatGPT Plus subscription is not an API key.',
  },
  {
    id: 'claude',
    label: 'Claude (Anthropic)',
    emoji: '🧡',
    defaultModel: 'claude-opus-5-5',
    backupModels: [],
    keyUrl: 'https://platform.claude.com/settings/keys',
    steps: [
      'Open the Claude Console and sign in.',
      'Add a little credit under Billing.',
      'Tap “Create key”, copy it (it’s shown once) and paste it below.',
    ],
    note: 'Pay-as-you-go key from the Claude Console. A Claude Pro subscription is not an API key.',
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    emoji: '🐋',
    defaultModel: 'deepseek-flash',
    backupModels: [],
    keyUrl: 'https://platform.deepseek.com/api_keys',
    steps: [
      'Open the DeepSeek platform and sign in.',
      'Top up a small amount.',
      'Tap “Create new API key”, copy it (it’s shown once) and paste it below.',
    ],
    note: 'Pay-as-you-go key. Photo reading with DeepSeek is new, so check the result carefully.',
  },
];

export const providerById = (id: string): Provider | undefined => PROVIDERS.find((p) => p.id === id);

/** A model name the student may type: letters, digits and . _ : / - only. */
export const MODEL_PATTERN = /^[A-Za-z0-9._:/-]{1,80}$/;
