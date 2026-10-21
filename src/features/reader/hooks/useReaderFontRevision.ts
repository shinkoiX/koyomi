import {useEffect, useState} from 'react';

// Embedded fonts load after the first measurement. Their metrics invalidate every cached page.
export function useReaderFontRevision() {
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const loaded = () => setRevision((value) => value + 1);
    document.fonts.addEventListener('loadingdone', loaded);
    return () => document.fonts.removeEventListener('loadingdone', loaded);
  }, []);
  return revision;
}
