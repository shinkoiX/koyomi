import {useMetadataManagerViewModel} from '@/features/settings/hooks/useMetadataManagerViewModel';

import {MetadataCandidateModal} from './MetadataCandidateModal';
import {MetadataEditModal} from './MetadataEditModal';
import {MetadataManagerTable} from './MetadataManagerTable';
import {MetadataManagerToolbar} from './MetadataManagerToolbar';
import {InlineNotice} from './SettingsPrimitives';

export function MetadataManagerPanel() {
  const viewModel = useMetadataManagerViewModel();

  return (
    <>
      <div className="space-y-6">
        <MetadataManagerToolbar viewModel={viewModel} />
        {viewModel.errorMessage ? <InlineNotice>{viewModel.errorMessage}</InlineNotice> : null}
        <MetadataManagerTable viewModel={viewModel} />
      </div>
      <MetadataEditModal
        book={viewModel.editingBook}
        draft={viewModel.metadataDraft}
        error={viewModel.editErrorMessage}
        isSaving={viewModel.isSavingEdit}
        onChange={viewModel.updateMetadataDraftValue}
        onClose={viewModel.closeMetadataEditor}
        onSave={viewModel.saveMetadataEditor}
      />
      <MetadataCandidateModal
        book={viewModel.candidateBook}
        candidates={viewModel.metadataCandidates}
        draft={viewModel.candidateDraft}
        error={viewModel.candidateErrorMessage}
        isApplying={viewModel.isApplyingCandidate}
        isSearching={viewModel.isSearchingCandidates}
        onApply={viewModel.applyCandidate}
        onChange={viewModel.updateCandidateDraftValue}
        onClose={viewModel.closeCandidateSearch}
        onSearch={viewModel.searchCandidates}
      />
    </>
  );
}
