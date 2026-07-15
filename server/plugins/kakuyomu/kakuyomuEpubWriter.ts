import {createWriteStream} from 'node:fs';
import {mkdir, readFile} from 'node:fs/promises';
import path from 'node:path';
import {pipeline} from 'node:stream/promises';

import JSZip from 'jszip';
import sanitizeFilename from 'sanitize-filename';
import yazl from 'yazl';

import type {
  KakuyomuDownloadedBook,
  KakuyomuDownloadedChapter,
  KakuyomuEpubManifest,
} from './kakuyomuDownloaderTypes.js';
import {escapeXml} from './kakuyomuDownloaderXml.js';

interface ChapterFile {
  chapter: KakuyomuDownloadedChapter;
  href: string;
  id: string;
}

export async function writeKakuyomuEpub(book: KakuyomuDownloadedBook, outputDir: string): Promise<string> {
  await mkdir(outputDir, {recursive: true});
  const outputPath = buildOutputPath(book, outputDir);
  await writeKakuyomuEpubFile(book, outputPath);

  return outputPath;
}

export async function writeKakuyomuEpubFile(book: KakuyomuDownloadedBook, outputPath: string): Promise<string> {
  await mkdir(path.dirname(outputPath), {recursive: true});
  const chapterFiles = book.chapters.map((chapter) => ({
    chapter,
    href: `text/chapter-${String(chapter.index).padStart(4, '0')}.xhtml`,
    id: `chapter-${chapter.index}`,
  }));

  const zip = new yazl.ZipFile();
  zip.addBuffer(Buffer.from('application/epub+zip'), 'mimetype', {compress: false});
  zip.addBuffer(Buffer.from(containerXml()), 'META-INF/container.xml');
  zip.addBuffer(Buffer.from(contentOpf(book, chapterFiles)), 'OEBPS/content.opf');
  zip.addBuffer(Buffer.from(tocNcx(book, chapterFiles)), 'OEBPS/toc.ncx');
  zip.addBuffer(Buffer.from(styleCss()), 'OEBPS/styles/style.css');
  zip.addBuffer(Buffer.from(infoXhtml(book)), 'OEBPS/text/info.xhtml');
  zip.addBuffer(Buffer.from(tableOfContentsXhtml(book, chapterFiles)), 'OEBPS/text/toc.xhtml');
  zip.addBuffer(Buffer.from(JSON.stringify(toKakuyomuEpubManifest(book, chapterFiles), null, 2)), 'OEBPS/koyomi-kakuyomu.json');

  for (const chapterFile of chapterFiles) {
    zip.addBuffer(Buffer.from(chapterXhtml(book, chapterFile.chapter)), `OEBPS/${chapterFile.href}`);
  }

  zip.end();
  await pipeline(zip.outputStream, createWriteStream(outputPath));
  return outputPath;
}

export async function readKakuyomuEpubState(epubPath: string) {
  const zip = await JSZip.loadAsync(await readFile(epubPath));
  const manifestFile = zip.file('OEBPS/koyomi-kakuyomu.json');

  if (!manifestFile) {
    return null;
  }

  const manifest = JSON.parse(await manifestFile.async('string')) as KakuyomuEpubManifest;
  const chapters = await Promise.all(manifest.chapters.map(async (chapter) => {
    const chapterFile = zip.file(`OEBPS/${chapter.href}`);

    if (!chapterFile) {
      return null;
    }

    return {
      ...chapter,
      bodyXhtml: extractChapterBody(await chapterFile.async('string')),
    };
  }));

  if (chapters.some((chapter) => chapter === null)) {
    return null;
  }

  return {
    chapters: chapters as KakuyomuDownloadedChapter[],
    manifest,
  };
}

function buildOutputPath(book: KakuyomuDownloadedBook, outputDir: string): string {
  const baseName = sanitizeFilename(book.meta.title).slice(0, 150) || book.meta.workId;
  return path.join(outputDir, `${baseName}-${book.meta.workId}.epub`);
}

function toKakuyomuEpubManifest(book: KakuyomuDownloadedBook, chapterFiles: ChapterFile[]): KakuyomuEpubManifest {
  return {
    chapters: chapterFiles.map((file) => ({
      href: file.href,
      id: file.chapter.id,
      index: file.chapter.index,
      publishedAt: file.chapter.publishedAt,
      sectionChapterIndex: file.chapter.sectionChapterIndex,
      sectionIndex: file.chapter.sectionIndex,
      sectionTitle: file.chapter.sectionTitle,
      title: file.chapter.title,
      url: file.chapter.url,
    })),
    meta: book.meta,
    sections: book.sections,
    version: 1,
  };
}

function extractChapterBody(xhtml: string) {
  const match = xhtml.match(/<section class="chapter">\n([\s\S]*)\n {2}<\/section>/);

  return match?.[1] ?? '';
}

function containerXml(): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>
`;
}

function contentOpf(book: KakuyomuDownloadedBook, chapterFiles: ChapterFile[]): string {
  const meta = book.meta;
  return `<?xml version="1.0" encoding="UTF-8"?>
<package version="2.0" unique-identifier="BookId" xmlns="http://www.idpf.org/2007/opf">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf">
    <dc:identifier id="BookId">${escapeXml(`kakuyomu:${meta.workId}`)}</dc:identifier>
    <dc:title>${escapeXml(meta.title)}</dc:title>
    <dc:creator opf:role="aut">${escapeXml(meta.author)}</dc:creator>
    <dc:description>${escapeXml(meta.description)}</dc:description>
    <dc:language>${escapeXml(meta.language)}</dc:language>
    <meta name="serialURL" content="${escapeXml(meta.serialURL)}"/>
    <meta name="StartedAt" content="${escapeXml(meta.startedAt)}"/>
    <meta name="UpdatedAt" content="${escapeXml(meta.updatedAt)}"/>
  </metadata>
  <manifest>
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
    <item id="style" href="styles/style.css" media-type="text/css"/>
    <item id="info" href="text/info.xhtml" media-type="application/xhtml+xml"/>
    <item id="toc-page" href="text/toc.xhtml" media-type="application/xhtml+xml"/>
${chapterFiles.map((file) => `    <item id="${file.id}" href="${file.href}" media-type="application/xhtml+xml"/>`).join('\n')}
  </manifest>
  <spine toc="ncx">
    <itemref idref="info"/>
    <itemref idref="toc-page"/>
${chapterFiles.map((file) => `    <itemref idref="${file.id}"/>`).join('\n')}
  </spine>
</package>
`;
}

function tocNcx(book: KakuyomuDownloadedBook, chapterFiles: ChapterFile[]): string {
  let playOrder = 1;
  const hrefByChapterId = new Map(chapterFiles.map((file) => [file.chapter.id, file.href]));
  const infoNavPoint = `  <navPoint id="nav-info" playOrder="${playOrder++}">
    <navLabel><text>作品情報</text></navLabel>
    <content src="text/info.xhtml"/>
  </navPoint>`;
  const tocPageNavPoint = `  <navPoint id="nav-toc-page" playOrder="${playOrder++}">
    <navLabel><text>目次</text></navLabel>
    <content src="text/toc.xhtml"/>
  </navPoint>`;
  const navPoints = book.sections.map((section, sectionOffset) => {
    if (!sectionHasParentChapter(section)) {
      return section.chapters.map((chapter) => {
        const chapterOrder = playOrder++;
        const href = hrefByChapterId.get(chapter.id) as string;

        return `  <navPoint id="nav-chapter-${chapter.index}" playOrder="${chapterOrder}">
    <navLabel><text>${escapeXml(chapter.title)}</text></navLabel>
    <content src="${href}"/>
  </navPoint>`;
      }).join('\n');
    }

    const firstChapter = section.chapters[0];
    const sectionOrder = playOrder++;
    const sectionHref = hrefByChapterId.get(firstChapter.id) as string;
    const chapterNavPoints = section.chapters.map((chapter) => {
      const chapterOrder = playOrder++;
      const href = hrefByChapterId.get(chapter.id) as string;
      return `    <navPoint id="nav-chapter-${chapter.index}" playOrder="${chapterOrder}">
      <navLabel><text>${escapeXml(chapter.title)}</text></navLabel>
      <content src="${href}"/>
    </navPoint>`;
    }).join('\n');

    return `  <navPoint id="nav-section-${sectionOffset + 1}" playOrder="${sectionOrder}">
    <navLabel><text>${escapeXml(section.title)}</text></navLabel>
    <content src="${sectionHref}"/>
${chapterNavPoints}
  </navPoint>`;
  }).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<ncx version="2005-1" xmlns="http://www.daisy.org/z3986/2005/ncx/">
  <head>
    <meta name="dtb:uid" content="${escapeXml(`kakuyomu:${book.meta.workId}`)}"/>
    <meta name="dtb:depth" content="2"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle><text>${escapeXml(book.meta.title)}</text></docTitle>
  <docAuthor><text>${escapeXml(book.meta.author)}</text></docAuthor>
  <navMap>
${infoNavPoint}
${tocPageNavPoint}
${navPoints}
  </navMap>
</ncx>
`;
}

function infoXhtml(book: KakuyomuDownloadedBook): string {
  const meta = book.meta;
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${escapeXml(meta.language)}" lang="${escapeXml(meta.language)}">
<head>
  <title>${escapeXml(meta.title)}</title>
  <link rel="stylesheet" type="text/css" href="../styles/style.css"/>
</head>
<body>
  <section class="book-info">
    <h1>${escapeXml(meta.title)}</h1>
    <dl>
      <dt>作者</dt>
      <dd>${escapeXml(meta.author)}</dd>
      <dt>リンク</dt>
      <dd><a href="${escapeXml(meta.serialURL)}">${escapeXml(meta.serialURL)}</a></dd>
    </dl>
    <h2>説明</h2>
    <p>${escapeXml(meta.description).replaceAll('\n', '<br/>')}</p>
  </section>
</body>
</html>
`;
}

function tableOfContentsXhtml(book: KakuyomuDownloadedBook, chapterFiles: ChapterFile[]): string {
  const hrefByChapterId = new Map(chapterFiles.map((file) => [file.chapter.id, file.href.split('/').pop() as string]));
  const sections = book.sections.map((section) => {
    if (!sectionHasParentChapter(section)) {
      return section.chapters.map((chapter) => {
        const href = hrefByChapterId.get(chapter.id) as string;

        return `    <p class="toc-chapter"><a href="${escapeXml(href)}">${escapeXml(chapter.title)}</a></p>`;
      }).join('\n');
    }

    const firstChapterHref = hrefByChapterId.get(section.chapters[0].id) as string;
    const chapters = section.chapters.map((chapter) => {
      const href = hrefByChapterId.get(chapter.id) as string;
      return `      <p class="toc-chapter"><a href="${escapeXml(href)}">${escapeXml(chapter.title)}</a></p>`;
    }).join('\n');

    return `    <section class="toc-section">
      <h2><a href="${escapeXml(firstChapterHref)}">${escapeXml(section.title)}</a></h2>
${chapters}
    </section>`;
  }).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${escapeXml(book.meta.language)}" lang="${escapeXml(book.meta.language)}">
<head>
  <title>目次</title>
  <link rel="stylesheet" type="text/css" href="../styles/style.css"/>
</head>
<body>
  <section class="toc-page">
    <h1>目次</h1>
${sections}
  </section>
</body>
</html>
`;
}

function sectionHasParentChapter(section: KakuyomuDownloadedBook['sections'][number]) {
  return section.hasParentChapter !== false;
}

function chapterXhtml(book: KakuyomuDownloadedBook, chapter: KakuyomuDownloadedChapter): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${escapeXml(book.meta.language)}" lang="${escapeXml(book.meta.language)}">
<head>
  <title>${escapeXml(chapter.title)}</title>
  <link rel="stylesheet" type="text/css" href="../styles/style.css"/>
</head>
<body>
  <section class="chapter">
${chapter.bodyXhtml}
  </section>
</body>
</html>
`;
}

function styleCss(): string {
  return `body {
  writing-mode: horizontal-tb;
  line-height: 1.8;
}

.section-title {
  color: #666;
  font-size: 0.9em;
  margin-bottom: 1.5em;
}

h1 {
  font-size: 1.4em;
  line-height: 1.5;
  margin: 0 0 2em;
}

h2 {
  font-size: 1.15em;
  line-height: 1.5;
  margin: 2em 0 1em;
}

p {
  margin: 0 0 0.7em;
}

dt {
  color: #555;
  font-weight: bold;
  margin-top: 1em;
}

dd {
  margin: 0.2em 0 0.8em 1em;
}

.toc-section {
  margin: 0 0 1.6em;
}

.toc-section h2 {
  font-size: 1.1em;
  margin: 1.2em 0 0.7em;
}

.toc-chapter {
  display: block;
  margin: 0 0 0.45em 1em;
}

rt {
  font-size: 0.75em;
}
`;
}
