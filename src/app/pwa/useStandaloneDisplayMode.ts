import {useEffect, useState} from 'react';

import {
  isRunningInStandaloneDisplayMode,
  standaloneDisplayModeQuery,
} from './standaloneDisplayMode';

export function useStandaloneDisplayMode() {
  const [isStandalone, setIsStandalone] = useState(isRunningInStandaloneDisplayMode);

  useEffect(() => {
    const displayMode = window.matchMedia(standaloneDisplayModeQuery);
    const updateDisplayMode = () => setIsStandalone(isRunningInStandaloneDisplayMode());

    displayMode.addEventListener('change', updateDisplayMode);
    updateDisplayMode();

    return () => displayMode.removeEventListener('change', updateDisplayMode);
  }, []);

  return isStandalone;
}
