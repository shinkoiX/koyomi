import {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {MotionConfig} from 'motion/react';

import {
  parseReaderVisualContractFixtures,
  type ReaderVisualContractFixtures,
} from '@/features/reader/models/readerVisualContractFixtures';

import {ReaderVisualContractApp} from './ReaderVisualContractApp';
import './styles.css';

function VisualContractBootstrap() {
  const [fixtures, setFixtures] = useState<ReaderVisualContractFixtures | null>(null);

  useEffect(() => {
    void fetch('/reader-visual-fixtures.json')
      .then((response) => response.json())
      .then(parseReaderVisualContractFixtures)
      .then(setFixtures);
  }, []);

  if (!fixtures) {
    return null;
  }

  const scenario = new URLSearchParams(window.location.search).get('scenario') ?? '';

  return (
    <MotionConfig reducedMotion="always">
      <ReaderVisualContractApp fixtures={fixtures} scenario={scenario} />
    </MotionConfig>
  );
}

createRoot(document.getElementById('root')!).render(
  <VisualContractBootstrap />,
);
