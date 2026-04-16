export const appRoutes = {
  home: '/',
  book: (bookId: string) => `/book/${bookId}`,
  shelf: (shelfId: string) => `/shelf/${shelfId}`,
  reader: (bookId: string) => `/read/${bookId}`,
  settings: '/settings',
} as const;
