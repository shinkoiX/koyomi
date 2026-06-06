import {AiIsbnMetadataError, type AiMetadataResult, type AiIsbnRuntimeConfig} from './aiIsbnTypes.js';

export async function requestAiMetadata(config: AiIsbnRuntimeConfig, prompt: string): Promise<AiMetadataResult | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => {
    controller.abort();
  }, config.timeoutMs);

  const response = await fetch(`${config.baseUrl}/responses`, {
    body: JSON.stringify({
      input: prompt,
      model: config.model,
      stream: true,
      tool_choice: 'auto',
      tools: [{type: 'web_search'}],
    }),
    headers: {
      'Authorization': `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
    },
    method: 'POST',
    signal: controller.signal,
  });

  try {
    if (!response.ok) {
      throw new AiIsbnMetadataError(`AI ISBN provider rejected the request (${response.status}).`);
    }

    if (!response.body) {
      throw new AiIsbnMetadataError('AI ISBN provider did not return a stream.');
    }

    const text = await readResponsesStreamText(response.body);

    if (!text) {
      return null;
    }

    return parseAiMetadataResult(text);
  } finally {
    clearTimeout(timeout);
  }
}

async function readResponsesStreamText(stream: ReadableStream<Uint8Array>) {
  let text = '';

  for await (const event of parseSseStream(stream)) {
    if (!event.data || event.data === '[DONE]') {
      continue;
    }

    const delta = extractResponsesTextDelta(event.data);

    if (delta) {
      text += delta;
    }
  }

  return text.trim();
}

function extractResponsesTextDelta(data: string) {
  try {
    const payload = JSON.parse(data) as {
      delta?: unknown;
      output_text?: unknown;
      type?: unknown;
    };

    if (payload.type === 'response.output_text.delta' && typeof payload.delta === 'string') {
      return payload.delta;
    }

    if (payload.type === 'response.output_text.done' && typeof payload.output_text === 'string') {
      return '';
    }
  } catch {
    return '';
  }

  return '';
}

function parseAiMetadataResult(text: string): AiMetadataResult | null {
  let parsed: {
    author?: unknown;
    confidence?: unknown;
    description?: unknown;
    isbn?: unknown;
    language?: unknown;
    publishedAt?: unknown;
    publisher?: unknown;
    title?: unknown;
  };

  try {
    parsed = JSON.parse(text) as {
      author?: unknown;
      confidence?: unknown;
      description?: unknown;
      isbn?: unknown;
      language?: unknown;
      publishedAt?: unknown;
      publisher?: unknown;
      title?: unknown;
    };
  } catch {
    return null;
  }

  if (typeof parsed.isbn !== 'string' || typeof parsed.confidence !== 'number') {
    return null;
  }

  return {
    author: normalizeContributorText(parsed.author),
    confidence: parsed.confidence,
    description: normalizeText(parsed.description),
    isbn: parsed.isbn,
    language: normalizeText(parsed.language),
    publishedAt: normalizePublishedAt(parsed.publishedAt),
    publisher: normalizeText(parsed.publisher),
    title: normalizeText(parsed.title),
  };
}

function normalizeText(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeContributorText(value: unknown) {
  return normalizeText(value)
    .replace(/\s*(?:\/|／|、|，|,|;|；)\s*/gu, ' / ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizePublishedAt(value: unknown) {
  const text = normalizeText(value).normalize('NFKC');

  if (/^[0-9]{4}(-[0-9]{2}){0,2}$/.test(text)) {
    return text;
  }

  const japaneseDateMatch = text.match(/^([0-9]{4})年(?:([0-9]{1,2})月)?(?:([0-9]{1,2})日)?/u);

  if (japaneseDateMatch) {
    return formatPartialDate(japaneseDateMatch[1], japaneseDateMatch[2], japaneseDateMatch[3]);
  }

  const separatedDateMatch = text.match(/^([0-9]{4})[/.]([0-9]{1,2})(?:[/.]([0-9]{1,2}))?$/u);

  if (separatedDateMatch) {
    return formatPartialDate(separatedDateMatch[1], separatedDateMatch[2], separatedDateMatch[3]);
  }

  return /^[0-9]{4}$/.test(text) ? text : '';
}

function formatPartialDate(year: string, month: string | undefined, day: string | undefined) {
  if (!month) {
    return year;
  }

  const paddedMonth = month.padStart(2, '0');

  return day ? `${year}-${paddedMonth}-${day.padStart(2, '0')}` : `${year}-${paddedMonth}`;
}

async function* parseSseStream(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const {done, value} = await reader.read();

      if (done) {
        break;
      }

      buffer += decoder.decode(value, {stream: true});
      const parts = buffer.split(/\r?\n\r?\n/);
      buffer = parts.pop() ?? '';

      for (const part of parts) {
        yield parseSseEvent(part);
      }
    }

    buffer += decoder.decode();

    if (buffer.trim()) {
      yield parseSseEvent(buffer);
    }
  } finally {
    reader.releaseLock();
  }
}

function parseSseEvent(rawEvent: string) {
  const event = {data: '', event: 'message'};

  for (const line of rawEvent.split(/\r?\n/)) {
    if (line.startsWith('event:')) {
      event.event = line.slice('event:'.length).trim();
      continue;
    }

    if (line.startsWith('data:')) {
      event.data += `${line.slice('data:'.length).trimStart()}\n`;
    }
  }

  event.data = event.data.replace(/\n$/, '');
  return event;
}
