import {load} from 'cheerio';
import type {AnyNode, Element, Text} from 'domhandler';

import type {
  KakuyomuBookData,
  KakuyomuChapterRef,
  KakuyomuDownloadedBook,
  KakuyomuDownloadedChapter,
  KakuyomuSection,
} from './kakuyomuDownloaderTypes.js';
import {fetchKakuyomuText} from './kakuyomuDownloaderHttp.js';
import {escapeXml, normalizeWhitespace} from './kakuyomuDownloaderXml.js';

interface KakuyomuDownloadOptions {
  concurrency: number;
  delayMs: number;
  onProgress?: (progress: {downloadedEpisodeCount: number; totalEpisodeCount: number}) => void;
}

interface ApolloRef {
  __ref: string;
}

type ApolloState = Record<string, any>;

export async function downloadKakuyomuWork(
  inputUrl: string,
  options: KakuyomuDownloadOptions,
): Promise<KakuyomuDownloadedBook> {
  const book = await fetchKakuyomuWorkData(inputUrl);
  const chapters = await downloadKakuyomuChapters(flattenChapters(book.sections), options);

  return {
    ...book,
    chapters,
  };
}

export async function fetchKakuyomuWorkData(inputUrl: string): Promise<KakuyomuBookData> {
  const serialURL = normalizeKakuyomuWorkUrl(inputUrl);
  const workHtml = await fetchKakuyomuText(serialURL);

  return parseWorkPage(workHtml, serialURL);
}

export function normalizeKakuyomuWorkUrl(inputUrl: string): string {
  const url = new URL(inputUrl);

  if (url.hostname !== 'kakuyomu.jp') {
    throw new Error(`Not a Kakuyomu URL: ${inputUrl}`);
  }

  const workId = url.pathname.match(/^\/works\/(\d+)/)?.[1];

  if (!workId) {
    throw new Error(`Kakuyomu work URL must look like https://kakuyomu.jp/works/<workId>: ${inputUrl}`);
  }

  return `https://kakuyomu.jp/works/${workId}`;
}

function parseWorkPage(html: string, serialURL: string): KakuyomuBookData {
  const workId = serialURL.match(/\/works\/(\d+)$/)?.[1] as string;
  const state = extractApolloState(html);
  const work = state[`Work:${workId}`];
  const author = readAuthor(state, work);
  const sections = readSections(state, work, workId);

  return {
    meta: {
      author,
      description: normalizeWhitespace(work.introduction ?? ''),
      language: 'ja',
      serialURL,
      startedAt: work.publishedAt,
      title: work.title,
      updatedAt: work.lastEpisodePublishedAt,
      workId,
    },
    sections,
  };
}

function extractApolloState(html: string): ApolloState {
  const jsonText = html.match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s)?.[1];

  if (!jsonText) {
    throw new Error('Kakuyomu work page did not contain __NEXT_DATA__');
  }

  const nextData = JSON.parse(jsonText);
  return nextData.props.pageProps.__APOLLO_STATE__;
}

function readAuthor(state: ApolloState, work: any): string {
  if (work.alternateAuthorName) {
    return work.alternateAuthorName;
  }

  const authorRef = work.author as ApolloRef;
  const author = state[authorRef.__ref];
  return author.activityName ?? author.name ?? author.screenName;
}

function readSections(state: ApolloState, work: any, workId: string): KakuyomuSection[] {
  let chapterIndex = 0;
  let sectionIndex = 0;

  return (work.tableOfContentsV2 as ApolloRef[]).flatMap((sectionRef) => {
    const tocSection = state[sectionRef.__ref];
    const chapterRef = tocSection.chapter as ApolloRef | null;
    const chapter = chapterRef ? state[chapterRef.__ref] : null;
    const episodeRefs = tocSection.episodeUnions as ApolloRef[];

    if (!chapter) {
      return chunkEpisodeRefs(episodeRefs, 50).map((chunk) => {
        sectionIndex += 1;
        const sectionTitle = toChapterRangeTitle(chapterIndex + 1, chapterIndex + chunk.length);
        const chapters = chunk.map((episodeRef, chapterOffset) => {
          const episode = state[episodeRef.__ref];
          chapterIndex += 1;

          return {
            id: episode.id,
            index: chapterIndex,
            publishedAt: episode.publishedAt ?? '',
            sectionChapterIndex: chapterOffset + 1,
            sectionIndex,
            sectionTitle,
            title: episode.title,
            url: `https://kakuyomu.jp/works/${workId}/episodes/${episode.id}`,
          };
        });

        return {
          chapters,
          hasParentChapter: true,
          id: `${tocSection.id || 'section'}-${sectionIndex}`,
          title: sectionTitle,
        };
      });
    }

    sectionIndex += 1;
    const sectionTitle = chapter.title as string;
    const chapters = episodeRefs.map((episodeRef, chapterOffset) => {
      const episode = state[episodeRef.__ref];
      chapterIndex += 1;

      return {
        id: episode.id,
        index: chapterIndex,
        publishedAt: episode.publishedAt ?? '',
        sectionChapterIndex: chapterOffset + 1,
        sectionIndex,
        sectionTitle,
        title: episode.title,
        url: `https://kakuyomu.jp/works/${workId}/episodes/${episode.id}`,
      };
    });

    return {
      chapters,
      hasParentChapter: true,
      id: tocSection.id || `section-${sectionIndex}`,
      title: sectionTitle,
    };
  });
}

function chunkEpisodeRefs(episodeRefs: ApolloRef[], chunkSize: number) {
  const chunks: ApolloRef[][] = [];

  for (let index = 0; index < episodeRefs.length; index += chunkSize) {
    chunks.push(episodeRefs.slice(index, index + chunkSize));
  }

  return chunks;
}

function toChapterRangeTitle(startIndex: number, endIndex: number) {
  return `${startIndex}~${endIndex}`;
}

function flattenChapters(sections: KakuyomuSection[]): KakuyomuChapterRef[] {
  return sections.flatMap((section) => section.chapters);
}

export async function downloadKakuyomuChapters(
  chapters: KakuyomuChapterRef[],
  options: KakuyomuDownloadOptions,
): Promise<KakuyomuDownloadedChapter[]> {
  let downloadedEpisodeCount = 0;
  const reportProgress = () => {
    options.onProgress?.({
      downloadedEpisodeCount,
      totalEpisodeCount: chapters.length,
    });
  };

  reportProgress();

  if (options.concurrency === 1) {
    const downloaded: KakuyomuDownloadedChapter[] = [];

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

async function downloadChapter(chapter: KakuyomuChapterRef): Promise<KakuyomuDownloadedChapter> {
  const html = await fetchKakuyomuText(chapter.url);
  const $ = load(html);
  const pageTitle = $('.widget-episodeTitle').first().text().trim();
  const body = $('.widget-episodeBody').first();

  if (!body.length) {
    throw new Error(
      `Kakuyomu did not expose downloadable text for this episode. It may be a paid, member-only, deleted, or otherwise restricted episode. Open the episode in Kakuyomu to confirm access: ${chapter.url}`,
    );
  }

  return {
    ...chapter,
    bodyXhtml: renderNodes(body.contents().toArray()),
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
