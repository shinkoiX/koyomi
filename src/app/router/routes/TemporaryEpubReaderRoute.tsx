import {useNavigate, useParams} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';
import {useReaderRouteViewModel} from '@/app/router/useReaderRouteViewModel';
import {ReaderBookStylesheet} from '@/features/reader/components/ReaderBookStylesheet';
import {ReaderOverlay} from '@/features/reader/components/ReaderOverlay';
import {temporaryEpubMessages} from '@/features/temporaryEpub/messages';
import {browserEpubReaderGateway} from '@/features/temporaryEpub/services/browserEpubReaderGateway';
import {browserEpubSessionStore} from '@/features/temporaryEpub/services/browserEpubSessionStore';
import {themeClasses} from '@/theme/tokens';

export default function TemporaryEpubReaderRoute() {
  const {documentId = ''} = useParams();
  const session = browserEpubSessionStore.get(documentId);

  if (!session) {
    return <MissingTemporaryEpub />;
  }

  return <AvailableTemporaryEpub documentId={documentId} />;
}

function AvailableTemporaryEpub({documentId}: {documentId: string}) {
  const navigate = useNavigate();
  const viewModel = useReaderRouteViewModel({
    backTo: appRoutes.temporaryEpubs,
    book: null,
    bookId: documentId,
    closeTo: appRoutes.temporaryEpubs,
    isTemporary: true,
    navigate,
    readerGateway: browserEpubReaderGateway,
  });

  return (
    <>
      <ReaderBookStylesheet css={viewModel.bookStylesheet} />
      <ReaderOverlay {...viewModel.readerOverlayProps} />
    </>
  );
}

function MissingTemporaryEpub() {
  const navigate = useNavigate();

  return (
    <div className={`space-y-4 rounded-2xl p-10 text-center ${themeClasses.panel}`}>
      <h1 className="text-2xl font-bold text-fg-primary">
        {temporaryEpubMessages.errorTitle}
      </h1>
      <p className={themeClasses.textSecondary}>
        {temporaryEpubMessages.errorDescription}
      </p>
      <button
        className={`rounded-full px-6 py-3 text-sm font-semibold ${themeClasses.primaryButton}`}
        onClick={() => navigate(appRoutes.temporaryEpubs)}
        type="button"
      >
        {temporaryEpubMessages.returnToTemporaryEpubs}
      </button>
    </div>
  );
}
