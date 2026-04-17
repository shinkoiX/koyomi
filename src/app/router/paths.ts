export const appRoutes = {
  home: '/',
  book: (bookId: string) => `/book/${bookId}`,
  shelf: (shelfId: string) => `/shelf/${shelfId}`,
  shelfCollection: (shelfId: string, collectionId: string) =>
    `/shelf/${shelfId}/collection/${encodeURIComponent(collectionId)}`,
  reader: (bookId: string) => `/read/${bookId}`,
  settings: '/settings',
} as const;
