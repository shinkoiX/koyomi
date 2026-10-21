import {useState} from 'react';
import {createRoot} from 'react-dom/client';

import {ReaderBookStylesheet} from '@/features/reader/components/ReaderBookStylesheet';
import {useReaderPagination} from '@/features/reader/hooks/useReaderPagination';
import {readerAppearanceSettingsDefaults} from '@/features/reader/config/appearanceSettings';
import {getReaderPageContentStyle} from '@/features/reader/models/readerPageHtml';
import {parseBrowserEpub} from '@/features/temporaryEpub/services/browserEpubParser';

const settings = {...readerAppearanceSettingsDefaults, fontSize: 18, paragraphSpacing: 0};
const noChapter = () => null;
interface Fixture {css: string; paragraphs: string[]; flow: 'horizontal' | 'vertical'}

declare global {
  interface Window {
    loadBookStyleFixture: (fixture: Fixture) => void;
    parseBookStyleFixture: (base64: string) => Promise<string>;
  }
}

function Harness() {
  const [fixture, setFixture] = useState<Fixture>({css: '', paragraphs: [], flow: 'horizontal'});
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);
  window.loadBookStyleFixture = setFixture;
  const pagination = useReaderPagination({
    bookId: 'book', chapterId: 'chapter', chapterCacheVersion: 0,
    chapterParagraphs: fixture.paragraphs, chapterTitle: 'Test chapter', flow: fixture.flow,
    frameElement: frame, getCachedChapterEntry: noChapter, nextChapterId: null, previousChapterId: null,
    pagePosition: 'first', readerAppearanceSettings: settings,
  });
  return <>
    <ReaderBookStylesheet css={fixture.css} />
    <div ref={setFrame} style={{width: 300, height: 600}}>
      <article id="reader-result" className="reader-content" data-complete={pagination.isPaginationComplete}
        data-page-count={pagination.totalPages}
        style={{...getReaderPageContentStyle(settings), width: 300, height: 600,
          writingMode: fixture.flow === 'vertical' ? 'vertical-rl' : 'horizontal-tb'}}
        dangerouslySetInnerHTML={{__html: pagination.pages[0] ?? ''}} />
    </div>
  </>;
}

window.parseBookStyleFixture = async (base64) => {
  const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
  const session = await parseBrowserEpub({documentId: 'temporary', file: new File([bytes], 'test.epub')});
  return session.document.bookStylesheet;
};
createRoot(document.getElementById('root')!).render(<Harness />);
