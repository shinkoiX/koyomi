import {useNavigate} from 'react-router-dom';

import {useTemporaryEpubPageViewModel} from '@/features/temporaryEpub/hooks/useTemporaryEpubPageViewModel';
import {TemporaryEpubView} from '@/features/temporaryEpub/pages/TemporaryEpubView';

export default function TemporaryEpubRoute() {
  const navigate = useNavigate();
  const viewModel = useTemporaryEpubPageViewModel(navigate);
  return <TemporaryEpubView viewModel={viewModel} />;
}
