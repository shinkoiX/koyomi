import {load} from 'cheerio';
import type {AnyNode, Element, Text} from 'domhandler';

import {
  type SyosetuBookData,
  type SyosetuChapterRef,
  type SyosetuDownloadedBook,
  type SyosetuDownloadedChapter,
  type SyosetuSection,
} from './syosetuDownloaderTypes.js';
import {fetchSyosetuText} from './syosetuDownloaderHttp.js';
import {escapeXml, normalizeWhitespace} from './syosetuDownloaderXml.js';
import {parseSyosetuWorkUrl} from './syosetuUrl.js';

interface SyosetuDownloadOptions {
  concurrency: number;
  delayMs: number;
  onProgress?: (progress: {downloadedEpisodeCount: number; totalEpisodeCount: number}) => void;
}

interface ParsedCatalogChapter {
  id: string;
  publishedAt: string;
  title: string;
  url: string;
}

export async function downloadSyosetuWork(
  inputUrl: string,
  options: SyosetuDownloadOptions,
): Promise<SyosetuDownloadedBook> {
  const book = await fetchSyosetuWorkData(inputUrl);
  const chapters = await downloadSyosetuChapters(flattenChapters(book.sections), options);

  return {
    ...book,
    chapters,
  };
}

export async function fetchSyosetuWorkData(inputUrl: string): Promise<SyosetuBookData> {
  const parsedUrl = parseSyosetuWorkUrl(inputUrl);

  if (!parsedUrl) {
    throw new Error(`Syosetu work URL must look like https://ncode.syosetu.com/<ncode>/: ${inputUrl}`);
  }

  const firstPageHtml = await fetchSyosetuText(parsedUrl.externalUrl);
  const pageCount = readPageCount(firstPageHtml);
  const otherPageHtmls = await Promise.all(
    Array.from({length: Math.max(0, pageCount - 1)}, (_, index) => (
      fetchSyosetuText(`${parsedUrl.externalUrl}?p=${index + 2}`)
    )),
  );

  return parseWorkPages([firstPageHtml, ...otherPageHtmls], parsedUrl.externalId, parsedUrl.externalUrl);
}

function parseWorkPages(htmlPages: string[], ncode: string, serialURL: string): SyosetuBookData {
  const $ = load(htmlPages[0]);
  const chapters = htmlPages.flatMap((html) => parseCatalogPage(html, ncode));
  const uniqueChapters = dedupeChapters(chapters)
    .sort((first, second) => Number(first.id) - Number(second.id));
  const sections = groupChapters(uniqueChapters);

  return {
    meta: {
      author: normalizeWhitespace($('.p-novel__author a').first().text() || $('.p-novel__author').first().text()),
      description: normalizeWhitespace($('#novel_ex').first().text() || $('meta[name="description"]').attr('content') || ''),
      language: 'ja',
      ncode,
      serialURL,
      startedAt: readDateText($('.p-novel__date-published').first().text()),
      title: normalizeWhitespace($('.p-novel__title').first().text() || $('meta[property="og:title"]').attr('content') || ''),
      updatedAt: readDateText($('.p-novel__date-published').first().text()) || readMetaUpdatedAt(htmlPages[0]),
    },
    sections,
  };
}

function parseCatalogPage(html: string, ncode: string): ParsedCatalogChapter[] {
  const $ = load(html);

  return $('.p-eplist__sublist').toArray().map((element) => {
    const item = $(element);
    const link = item.find('a.p-eplist__subtitle').first();
    const href = link.attr('href') ?? '';
    const id = href.match(new RegExp(`/${ncode}/(\\d+)/`, 'i'))?.[1] ?? '';

    return {
      id,
      publishedAt: readDateText(item.find('.p-eplist__update').first().text()),
      title: normalizeWhitespace(link.text()),
      url: `https://ncode.syosetu.com/${ncode}/${id}/`,
    };
  }).filter((chapter) => chapter.id && chapter.title);
}

function readPageCount(html: string) {
  const $ = load(html);
  const pageNumbers = $('.c-pager a[href*="?p="]').toArray()
    .map((element) => Number.parseInt($(element).attr('href')?.match(/[?&]p=(\d+)/)?.[1] ?? '', 10))
    .filter((value) => Number.isInteger(value));

  return Math.max(1, ...pageNumbers);
}

function dedupeChapters(chapters: ParsedCatalogChapter[]) {
  const chaptersById = new Map<string, ParsedCatalogChapter>();

  for (const chapter of chapters) {
    chaptersById.set(chapter.id, chapter);
  }

  return [...chaptersById.values()];
}

function groupChapters(chapters: ParsedCatalogChapter[]): SyosetuSection[] {
  const sections: SyosetuSection[] = [];

  for (let index = 0; index < chapters.length; index += 50) {
    const chunk = chapters.slice(index, index + 50);
    const sectionIndex = sections.length + 1;
    const sectionTitle = `${index + 1}~${index + chunk.length}`;

    sections.push({
      chapters: chunk.map((chapter, chunkOffset) => ({
        ...chapter,
        index: index + chunkOffset + 1,
        sectionChapterIndex: chunkOffset + 1,
        sectionIndex,
        sectionTitle,
      })),
      hasParentChapter: true,
      id: `section-${sectionIndex}`,
      title: sectionTitle,
    });
  }

  return sections;
}

function readDateText(value: string) {
  const match = value.match(/(\d{4})\/(\d{1,2})\/(\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?/);

  if (!match) {
    return '';
  }

  const [, year, month, day, hour = '00', minute = '00'] = match;

  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}T${hour.padStart(2, '0')}:${minute}:00+09:00`;
}

function readMetaUpdatedAt(html: string) {
  const match = html.match(/<meta\s+name=["']WWWC["']\s+content=["']([^"']+)["']/i);

  return match?.[1] ? readDateText(match[1]) : '';
}

function flattenChapters(sections: SyosetuSection[]): SyosetuChapterRef[] {
  return sections.flatMap((section) => section.chapters);
}

export async function downloadSyosetuChapters(
  chapters: SyosetuChapterRef[],
  options: SyosetuDownloadOptions,
): Promise<SyosetuDownloadedChapter[]> {
  let downloadedEpisodeCount = 0;
  const reportProgress = () => {
    options.onProgress?.({
      downloadedEpisodeCount,
      totalEpisodeCount: chapters.length,
    });
  };

  reportProgress();

  if (options.concurrency === 1) {
    const downloaded: SyosetuDownloadedChapter[] = [];

    for (const [index, chapter] of chapters.entries()) {
      if (index > 0 && options.delayMs > 0) {
        await sleep(options.delayMs);
      }

      downloaded.push(await downloadChapter(chapter));
      downloadedEpisodeCount += 1;
      reportProgress();
    }

    return downloaded;
  }

  return mapWithConcurrency(chapters, options.concurrency, async (chapter, index) => {
    if (options.delayMs > 0) {
      await sleep(index * options.delayMs);
    }

    const downloadedChapter = await downloadChapter(chapter);

    downloadedEpisodeCount += 1;
    reportProgress();

    return downloadedChapter;
  });
}

async function downloadChapter(chapter: SyosetuChapterRef): Promise<SyosetuDownloadedChapter> {
  const html = await fetchSyosetuText(chapter.url);
  const $ = load(html);
  const pageTitle = $('.p-novel__title--rensai').first().text().trim();
  const bodyBlocks = $('.js-novel-text.p-novel__text').toArray();

  if (bodyBlocks.length === 0) {
    throw new Error(
      `Syosetu did not expose downloadable text for this episode. It may be deleted, private, restricted, or otherwise unavailable. Open the episode in Syosetu to confirm access: ${chapter.url}`,
    );
  }

  return {
    ...chapter,
    bodyXhtml: bodyBlocks.map((body) => renderNodes($(body).contents().toArray())).join('\n'),
    title: pageTitle || chapter.title,
  };
}

function renderNodes(nodes: AnyNode[]): string {
  return nodes.map(renderNode).join('');
}

function renderNode(node: AnyNode): string {
  if (node.type === 'text') {
    return escapeXml((node as Text).data);
  }

  if (node.type !== 'tag') {
    return '';
  }

  const element = node as Element;
  const tagName = element.name.toLowerCase();
  const children = renderNodes(element.children);

  switch (tagName) {
    case 'br':
      return '<br/>';
    case 'p':
    case 'ruby':
    case 'rb':
    case 'rp':
    case 'rt':
    case 'em':
    case 'strong':
    case 'b':
    case 'i':
      return `<${tagName}>${children}</${tagName}>`;
    default:
      return children;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function mapWithConcurrency<TInput, TOutput>(
  items: TInput[],
  concurrency: number,
  worker: (item: TInput, index: number) => Promise<TOutput>,
) {
  if (items.length === 0) {
    return [] as TOutput[];
  }

  const results = new Array<TOutput>(items.length);
  let nextIndex = 0;
  const workerCount = Math.max(1, Math.min(concurrency, items.length));

  await Promise.all(
    Array.from({length: workerCount}, async () => {
      while (true) {
        const currentIndex = nextIndex;
        nextIndex += 1;

        if (currentIndex >= items.length) {
          return;
        }

        results[currentIndex] = await worker(items[currentIndex], currentIndex);
      }
    }),
  );

  return results;
}
