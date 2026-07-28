import type {useTemporaryEpubPageViewModel} from '../hooks/useTemporaryEpubPageViewModel';
import {temporaryEpubMessages} from '../messages';
import {TemporaryEpubPreviewCard} from '../components/TemporaryEpubPreviewCard';
import {TemporaryEpubUploadCard} from '../components/TemporaryEpubUploadCard';

type TemporaryEpubPageViewModel = ReturnType<typeof useTemporaryEpubPageViewModel>;

export function TemporaryEpubView({
  viewModel,
}: {
  viewModel: TemporaryEpubPageViewModel;
}) {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-fg-primary">
          {temporaryEpubMessages.title}
        </h1>
      </div>

      <TemporaryEpubUploadCard
        error={viewModel.error}
        isOpening={viewModel.isOpening}
        onDropFiles={(dataTransfer) => void viewModel.openDroppedFiles(dataTransfer)}
        onOpenFiles={(files) => void viewModel.openFiles(files)}
        openingProgress={viewModel.openingProgress}
        phase={viewModel.phase}
      />

      {viewModel.books.length > 0 ? (
        <div className="space-y-6">
          {viewModel.books.map((book) => (
            <div key={book.documentId}>
              <TemporaryEpubPreviewCard
                book={book}
                onOpen={() => viewModel.onOpenBook(book.documentId)}
              />
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
