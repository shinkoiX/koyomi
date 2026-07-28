import {useState, useSyncExternalStore} from 'react';

import type {NavigateFunction} from 'react-router-dom';

import {appRoutes} from '@/app/router/paths';

import type {BrowserEpubOpenPhase} from '../models/browserEpubTypes';
import {readDroppedFiles} from '../models/droppedEpubFiles';
import {selectTemporaryEpubFiles} from '../models/temporaryEpubFileSelection';
import {browserEpubSessionStore} from '../services/browserEpubSessionStore';

export function useTemporaryEpubPageViewModel(navigate: NavigateFunction) {
  const books = useSyncExternalStore(
    browserEpubSessionStore.subscribe,
    browserEpubSessionStore.getSnapshot,
  );
  const [phase, setPhase] = useState<BrowserEpubOpenPhase | null>(null);
  const [error, setError] = useState('');
  const [isOpening, setIsOpening] = useState(false);
  const [openingProgress, setOpeningProgress] = useState({current: 0, total: 0});

  const openFiles = async (inputFiles: Iterable<File>) => {
    setError('');
    let files: File[];

    try {
      files = selectTemporaryEpubFiles(inputFiles);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'The EPUB could not be opened.');
      return;
    }

    setIsOpening(true);
    setOpeningProgress({current: 1, total: files.length});
    const openedDescriptors = [];
    const failures: Array<{fileName: string; message: string}> = [];

    for (const [index, file] of files.entries()) {
      setOpeningProgress({current: index + 1, total: files.length});
      setPhase('reading');

      try {
        openedDescriptors.push(await browserEpubSessionStore.open(file, setPhase));
      } catch (caughtError) {
        failures.push({
          fileName: file.name,
          message: caughtError instanceof Error ? caughtError.message : 'The EPUB could not be opened.',
        });
      }
    }

    setPhase(null);
    setIsOpening(false);

    if (failures.length === 1) {
      setError(`${failures[0].fileName}: ${failures[0].message}`);
    } else if (failures.length > 1) {
      setError(`${failures.length} EPUBs could not be opened.`);
    }

    if (files.length === 1 && openedDescriptors.length === 1) {
      void navigate(appRoutes.temporaryEpubReader(openedDescriptors[0].documentId));
    }
  };

  const openDroppedFiles = async (dataTransfer: DataTransfer) => {
    try {
      await openFiles(await readDroppedFiles(dataTransfer));
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'The dropped items could not be read.');
    }
  };

  return {
    books,
    error,
    isOpening,
    onOpenBook: (documentId: string) => navigate(appRoutes.temporaryEpubReader(documentId)),
    openDroppedFiles,
    openFiles,
    openingProgress,
    phase,
  };
}
