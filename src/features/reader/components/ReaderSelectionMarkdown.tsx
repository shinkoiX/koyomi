import {useMemo, type ReactNode} from 'react';

type MarkdownBlock =
  | {content: string; type: 'blockquote'}
  | {content: string; type: 'code'}
  | {items: string[]; ordered: boolean; type: 'list'}
  | {level: 1 | 2 | 3; text: string; type: 'heading'}
  | {content: string; type: 'paragraph'};

const maxMarkdownRenderLength = 20_000;

export function ReaderSelectionMarkdown({
  isStreaming = false,
  text,
}: {
  isStreaming?: boolean;
  text: string;
}) {
  const streamParts = useMemo(
    () => isStreaming ? splitCompletedMarkdownText(text) : {completedText: text, pendingText: ''},
    [isStreaming, text],
  );
  const blocks = useMemo(() => {
    if (streamParts.completedText.length > maxMarkdownRenderLength) {
      return null;
    }

    return parseMarkdownBlocks(streamParts.completedText);
  }, [streamParts.completedText]);

  if (!blocks) {
    return <div className="whitespace-pre-wrap leading-7">{text}</div>;
  }

  return (
    <div className="space-y-3 leading-7">
      {blocks.map((block, index) => renderMarkdownBlock(block, index))}
      {streamParts.pendingText ? (
        <div className="whitespace-pre-wrap leading-7">{streamParts.pendingText}</div>
      ) : null}
    </div>
  );
}

function splitCompletedMarkdownText(text: string) {
  if (!text.trim()) {
    return {completedText: '', pendingText: text};
  }

  const normalizedText = text.replace(/\r\n/g, '\n');
  const cutoff = findStreamingMarkdownCutoff(normalizedText);

  if (cutoff <= 0) {
    return {completedText: '', pendingText: normalizedText};
  }

  return {
    completedText: normalizedText.slice(0, cutoff).trimEnd(),
    pendingText: normalizedText.slice(cutoff).replace(/^\n+/, ''),
  };
}

function findStreamingMarkdownCutoff(text: string) {
  let isInsideCodeFence = false;
  let lastBlankLineEnd = -1;
  let lineStart = 0;

  for (let index = 0; index <= text.length; index += 1) {
    if (index < text.length && text[index] !== '\n') {
      continue;
    }

    const line = text.slice(lineStart, index);

    if (/^```/.test(line.trim())) {
      isInsideCodeFence = !isInsideCodeFence;
    }

    if (!isInsideCodeFence && !line.trim()) {
      lastBlankLineEnd = index + 1;
    }

    lineStart = index + 1;
  }

  if (lastBlankLineEnd > 0) {
    return lastBlankLineEnd;
  }

  const finalNewlineIndex = text.lastIndexOf('\n');

  if (finalNewlineIndex > 0 && !isInsideCodeFence) {
    return finalNewlineIndex + 1;
  }

  return 0;
}

function parseMarkdownBlocks(text: string) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index] ?? '';

    if (!line.trim()) {
      index += 1;
      continue;
    }

    const codeFence = line.match(/^```/);

    if (codeFence) {
      const codeLines: string[] = [];
      index += 1;

      while (index < lines.length && !/^```\s*$/.test(lines[index] ?? '')) {
        codeLines.push(lines[index] ?? '');
        index += 1;
      }

      blocks.push({content: codeLines.join('\n'), type: 'code'});
      index += index < lines.length ? 1 : 0;
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.+)$/);

    if (heading) {
      blocks.push({
        level: heading[1].length as 1 | 2 | 3,
        text: heading[2] ?? '',
        type: 'heading',
      });
      index += 1;
      continue;
    }

    if (/^>\s?/.test(line)) {
      const quoteLines: string[] = [];

      while (index < lines.length && /^>\s?/.test(lines[index] ?? '')) {
        quoteLines.push((lines[index] ?? '').replace(/^>\s?/, ''));
        index += 1;
      }

      blocks.push({content: quoteLines.join('\n'), type: 'blockquote'});
      continue;
    }

    const unordered = line.match(/^\s*[-*]\s+(.+)$/);
    const ordered = line.match(/^\s*\d+[.)]\s+(.+)$/);

    if (unordered || ordered) {
      const isOrdered = ordered !== null;
      const items: string[] = [];

      while (index < lines.length) {
        const currentLine = lines[index] ?? '';
        const item = isOrdered
          ? currentLine.match(/^\s*\d+[.)]\s+(.+)$/)
          : currentLine.match(/^\s*[-*]\s+(.+)$/);

        if (!item) {
          break;
        }

        items.push(item[1] ?? '');
        index += 1;
      }

      blocks.push({items, ordered: isOrdered, type: 'list'});
      continue;
    }

    const paragraphLines: string[] = [];

    while (index < lines.length && lines[index]?.trim()) {
      const currentLine = lines[index] ?? '';

      if (
        /^```/.test(currentLine) ||
        /^(#{1,3})\s+/.test(currentLine) ||
        /^>\s?/.test(currentLine) ||
        /^\s*[-*]\s+/.test(currentLine) ||
        /^\s*\d+[.)]\s+/.test(currentLine)
      ) {
        break;
      }

      paragraphLines.push(currentLine);
      index += 1;
    }

    blocks.push({content: paragraphLines.join('\n'), type: 'paragraph'});
  }

  return blocks;
}

function renderMarkdownBlock(block: MarkdownBlock, index: number) {
  switch (block.type) {
    case 'blockquote':
      return (
        <blockquote key={index} className="whitespace-pre-wrap border-l-2 border-border-subtle pl-3 text-fg-secondary">
          {renderInlineText(block.content)}
        </blockquote>
      );
    case 'code':
      return (
        <pre key={index} className="overflow-x-auto rounded-lg bg-surface-muted px-3 py-2 font-mono text-xs leading-6 text-fg-primary">
          <code>{block.content}</code>
        </pre>
      );
    case 'heading': {
      const HeadingTag = `h${block.level + 3}` as 'h4' | 'h5' | 'h6';

      return (
        <HeadingTag key={index} className="font-semibold text-fg-primary">
          {renderInlineText(block.text)}
        </HeadingTag>
      );
    }
    case 'list': {
      const ListTag = block.ordered ? 'ol' : 'ul';

      return (
        <ListTag key={index} className={`space-y-1 pl-5 ${block.ordered ? 'list-decimal' : 'list-disc'}`}>
          {block.items.map((item, itemIndex) => (
            <li key={`${index}-${itemIndex}`}>{renderInlineText(item)}</li>
          ))}
        </ListTag>
      );
    }
    case 'paragraph':
      return (
        <p key={index} className="whitespace-pre-wrap">
          {renderInlineText(block.content)}
        </p>
      );
  }
}

function renderInlineText(text: string) {
  const nodes: ReactNode[] = [];
  const matches = [...text.matchAll(/(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g)];
  let cursor = 0;

  for (const match of matches) {
    const token = match[0];
    const start = match.index ?? 0;

    if (start > cursor) {
      nodes.push(text.slice(cursor, start));
    }

    if (token.startsWith('`')) {
      nodes.push(
        <code key={nodes.length} className="rounded bg-surface-muted px-1 py-0.5 font-mono text-xs">
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('**')) {
      nodes.push(<strong key={nodes.length}>{token.slice(2, -2)}</strong>);
    } else {
      nodes.push(<em key={nodes.length}>{token.slice(1, -1)}</em>);
    }

    cursor = start + token.length;
  }

  if (cursor < text.length) {
    nodes.push(text.slice(cursor));
  }

  return nodes;
}
