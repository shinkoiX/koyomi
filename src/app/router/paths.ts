export const appRoutes = {
  home: '/',
  bookshelfCollections: '/bookshelf-collections',
  favorite: '/favorite',
  library: '/library',
  book: (bookId: string) => `/book/${bookId}`,
  bookVolume: (bookId: string, volumeId: string) => `/book/${bookId}?volume=${encodeURIComponent(volumeId)}`,
  shelf: (shelfId: string) => `/shelf/${shelfId}`,
  shelfCollection: (shelfId: string, collectionId: string) =>
    `/shelf/${shelfId}/collection/${encodeURIComponent(collectionId)}`,
  reader: (bookId: string) => `/read/${bookId}`,
  settings: '/settings',
  temporaryEpubs: '/temp',
  temporaryEpubReader: (documentId: string) =>
    `/read/temporary/${encodeURIComponent(documentId)}`,
} as const;
