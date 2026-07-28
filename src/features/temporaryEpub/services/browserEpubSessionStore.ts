import type {
  BrowserEpubDescriptor,
  BrowserEpubOpenPhase,
  BrowserEpubSession,
} from '../models/browserEpubTypes';
import {parseBrowserEpub} from './browserEpubParser';

export const browserEpubMaximumFileSize = 80 * 1024 * 1024;

interface BrowserEpubSessionStoreDependencies {
  createDocumentId: () => string;
  parse: typeof parseBrowserEpub;
  revokeObjectUrl: (url: string) => void;
}

export function createBrowserEpubSessionStore(
  dependencies: BrowserEpubSessionStoreDependencies,
) {
  const sessions = new Map<string, BrowserEpubSession>();
  const listeners = new Set<() => void>();
  let descriptorSnapshot: BrowserEpubDescriptor[] = [];

  const publish = () => {
    descriptorSnapshot = Array.from(sessions.values(), (session) => session.descriptor);
    listeners.forEach((listener) => listener());
  };

  const remove = (documentId: string) => {
    const session = sessions.get(documentId);

    if (!session) {
      return;
    }

    session.objectUrls.forEach(dependencies.revokeObjectUrl);
    sessions.delete(documentId);
    publish();
  };

  return {
    clear() {
      Array.from(sessions.keys()).forEach(remove);
    },

    get(documentId: string) {
      return sessions.get(documentId) ?? null;
    },

    getSnapshot() {
      return descriptorSnapshot;
    },

    async open(file: File, onPhase?: (phase: BrowserEpubOpenPhase) => void) {
      validateBrowserEpubFile(file);
      const documentId = dependencies.createDocumentId();
      const session = await dependencies.parse({
        documentId,
        file,
        onPhase,
        revokeObjectUrl: dependencies.revokeObjectUrl,
      });
      sessions.set(documentId, session);
      publish();
      return session.descriptor;
    },

    remove,

    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const browserEpubSessionStore = createBrowserEpubSessionStore({
  createDocumentId: () => crypto.randomUUID(),
  parse: parseBrowserEpub,
  revokeObjectUrl: (url) => URL.revokeObjectURL(url),
});

function validateBrowserEpubFile(file: File) {
  if (!file.name.toLowerCase().endsWith('.epub')) {
    throw new Error('Choose a file with the .epub extension.');
  }

  if (file.size === 0) {
    throw new Error('The selected EPUB is empty.');
  }

  if (file.size > browserEpubMaximumFileSize) {
    throw new Error('The selected EPUB is larger than the 80 MB browser limit.');
  }
}
