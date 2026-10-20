// The book's stylesheet, already scoped to the reader content. It renders next to the reader so
// the rules exist before Koyomi measures pages.
export function ReaderBookStylesheet({css}: {css: string | null}) {
  return css ? <style data-koyomi-book-styles="">{css}</style> : null;
}
