const reasoningEfforts = ['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'] as const;

type ReasoningEffort = typeof reasoningEfforts[number];

interface TranslationModel {
  model: string;
  reasoning?: {effort: ReasoningEffort};
}

export const invalidTranslationModelMessage =
  'Use a model name optionally followed by @none, @minimal, @low, @medium, @high, @xhigh, or @max.';

export function parseTranslationModel(value: string): TranslationModel | null {
  const parts = value.trim().split('@');
  const model = parts[0].trim();

  if (!model || parts.length > 2) {
    return null;
  }

  if (parts.length === 1) {
    return {model};
  }

  const effort = parts[1].trim();
  const supportedEffort = reasoningEfforts.find((candidate) => candidate === effort);

  return supportedEffort ? {model, reasoning: {effort: supportedEffort}} : null;
}
