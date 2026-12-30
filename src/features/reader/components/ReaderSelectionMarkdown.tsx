import {Streamdown, type Components} from 'streamdown';

const readerMarkdownComponents = {
  a: ({children, href}) => (
    <a className="font-medium text-accent underline" href={href}>
      {children}
    </a>
  ),
  blockquote: ({children}) => (
    <blockquote className="border-l-2 border-border-subtle pl-3 text-fg-secondary">
      {children}
    </blockquote>
  ),
  code: ({children}) => <code>{children}</code>,
  h1: ({children}) => <h4 className="text-lg font-semibold">{children}</h4>,
  h2: ({children}) => <h5 className="text-base font-semibold">{children}</h5>,
  h3: ({children}) => <h6 className="text-sm font-semibold">{children}</h6>,
  h4: ({children}) => <h6 className="text-sm font-semibold">{children}</h6>,
  h5: ({children}) => <h6 className="text-sm font-semibold">{children}</h6>,
  h6: ({children}) => <h6 className="text-sm font-semibold">{children}</h6>,
  hr: () => <hr className="border-border-subtle" />,
  inlineCode: ({children}) => (
    <code className="rounded bg-surface-muted px-1 py-0.5 font-mono text-xs">
      {children}
    </code>
  ),
  li: ({children}) => <li>{children}</li>,
  ol: ({children}) => <ol className="list-decimal space-y-1 pl-5">{children}</ol>,
  p: ({children}) => <p className="whitespace-pre-wrap">{children}</p>,
  pre: ({children}) => (
    <pre className="overflow-x-auto rounded-lg bg-surface-muted px-3 py-2 font-mono text-xs leading-6">
      {children}
    </pre>
  ),
  strong: ({children}) => <strong className="font-semibold">{children}</strong>,
  table: ({children}) => (
    <table className="w-full border-collapse border border-border-subtle">
      {children}
    </table>
  ),
  td: ({children}) => <td className="border border-border-subtle px-3 py-2">{children}</td>,
  th: ({children}) => (
    <th className="border border-border-subtle bg-surface-muted px-3 py-2 text-left font-semibold">
      {children}
    </th>
  ),
  ul: ({children}) => <ul className="list-disc space-y-1 pl-5">{children}</ul>,
} satisfies Components;

export function ReaderSelectionMarkdown({
  isStreaming = false,
  text,
  tone = 'default',
}: {
  isStreaming?: boolean;
  text: string;
  tone?: 'default' | 'muted';
}) {
  const toneClassName = tone === 'muted'
    ? 'space-y-2 whitespace-normal text-xs leading-relaxed text-fg-tertiary'
    : 'space-y-3 whitespace-normal leading-7 text-fg-primary';

  return (
    <Streamdown
      animated={false}
      className={toneClassName}
      components={readerMarkdownComponents}
      controls={false}
      mode={isStreaming ? 'streaming' : 'static'}
      parseIncompleteMarkdown={isStreaming}
    >
      {text}
    </Streamdown>
  );
}
