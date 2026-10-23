// Markup contract between the chapter renderers and the scoped book stylesheet.
// Styled paragraphs nest the original block inside its ancestors (html, body, containers) so
// descendant selectors from the book still match after Koyomi splits chapters into paragraphs.
export const bookStyleScopeSelector = '.reader-content';
export const bookStyleRootClassName = 'reader-epub-root';
export const bookStyleAncestorClassName = 'reader-epub-ancestor';
export const bookStyleBlockClassName = 'reader-epub-block';
export const bookStyleTagAttribute = 'data-epub-tag';

const scope = bookStyleScopeSelector;
const nestedBlockTags = ['address', 'blockquote', 'dd', 'div', 'dl', 'dt', 'figure', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'ol', 'p', 'section', 'ul'];

// Base rules applied with every book stylesheet. Koyomi keeps page geometry, colors, and writing
// direction; the book's rules decide text presentation inside each block.
export const bookStyleBaseCss = [
  `:where(${scope} .${bookStyleAncestorClassName}) { display: contents; }`,
  `:where(${scope} .${bookStyleBlockClassName}) { display: block; }`,
  `:where(${scope} .${bookStyleRootClassName}) { text-indent: 0; }`,
  // Block elements nested inside a paragraph-level element (such as <p> inside <blockquote>)
  // keep their own lines.
  `:where(${scope} .${bookStyleBlockClassName} :is(${nestedBlockTags.map((tag) => `[${bookStyleTagAttribute}="${tag}"]`).join(', ')})) { display: block; }`,
  `:where(${scope} [${bookStyleTagAttribute}="h1"]) { font-size: 1.5em; font-weight: bold; }`,
  `:where(${scope} [${bookStyleTagAttribute}="h2"]) { font-size: 1.3em; font-weight: bold; }`,
  `:where(${scope} [${bookStyleTagAttribute}="h3"]) { font-size: 1.17em; font-weight: bold; }`,
  `:where(${scope} :is([${bookStyleTagAttribute}="h4"], [${bookStyleTagAttribute}="h5"], [${bookStyleTagAttribute}="h6"])) { font-weight: bold; }`,
  `:where(${scope} [${bookStyleTagAttribute}="pre"]) { white-space: pre-wrap; }`,
  // Headings coming from the book keep the book's typography instead of Koyomi's heading style.
  `${scope} h2:is(.reader-chapter-heading, .reader-section-heading):has(.${bookStyleRootClassName}) { font-family: inherit !important; font-size: inherit !important; font-weight: inherit !important; line-height: inherit !important; text-align: inherit !important; }`,
  // Koyomi adds a chapter title when the chapter has none; the book's own layout shows no such heading.
  `${scope} h2.reader-chapter-heading:not([data-reader-paragraph-index]) { display: none; }`,
].join('\n');
