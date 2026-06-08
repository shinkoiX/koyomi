import {load} from 'cheerio';
import type {AnyNode, Element, Text} from 'domhandler';
import pLimit from 'p-limit';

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

  return (work.tableOfContentsV2 as ApolloRef[]).map((sectionRef, sectionOffset) => {
    const tocSection = state[sectionRef.__ref];
    const chapterRef = tocSection.chapter as ApolloRef | null;
    const chapter = chapterRef ? state[chapterRef.__ref] : null;
    const sectionTitle = (chapter?.title ?? tocSection.title ?? work.title) as string;
    const chapters = (tocSection.episodeUnions as ApolloRef[]).map((episodeRef, chapterOffset) => {
      const episode = state[episodeRef.__ref];
      chapterIndex += 1;

      return {
        id: episode.id,
        index: chapterIndex,
        publishedAt: episode.publishedAt ?? '',
        sectionChapterIndex: chapterOffset + 1,
        sectionIndex: sectionOffset + 1,
        sectionTitle,
        title: episode.title,
        url: `https://kakuyomu.jp/works/${workId}/episodes/${episode.id}`,
      };
    });

    return {
      chapters,
      id: tocSection.id || `section-${sectionOffset + 1}`,
      title: sectionTitle,
    };
  });
}

function flattenChapters(sections: KakuyomuSection[]): KakuyomuChapterRef[] {
  return sections.flatMap((section) => section.chapters);
}

export async function downloadKakuyomuChapters(
  chapters: KakuyomuChapterRef[],
  options: KakuyomuDownloadOptions,
): Promise<KakuyomuDownloadedChapter[]> {
  if (options.concurrency === 1) {
    const downloaded: KakuyomuDownloadedChapter[] = [];

    for (const [index, chapter] of chapters.entries()) {
      if (index > 0 && options.delayMs > 0) {
        await sleep(options.delayMs);
      }

      downloaded.push(await downloadChapter(chapter));
    }

    return downloaded;
  }

  const limit = pLimit(options.concurrency);
  const tasks = chapters.map((chapter, index) => limit(async () => {
    if (options.delayMs > 0) {
      await sleep(index * options.delayMs);
    }

    return downloadChapter(chapter);
  }));

  return Promise.all(tasks);
}

async function downloadChapter(chapter: KakuyomuChapterRef): Promise<KakuyomuDownloadedChapter> {
  const html = await fetchKakuyomuText(chapter.url);
  const $ = load(html);
  const pageTitle = $('.widget-episodeTitle').first().text().trim();
  const body = $('.widget-episodeBody').first();

  if (!body.length) {
    throw new Error(`Kakuyomu chapter page did not contain .widget-episodeBody: ${chapter.url}`);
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
