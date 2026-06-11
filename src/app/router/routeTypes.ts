import type {AuthSession} from '@/features/auth/models/authSession';
import type {CreateShelfRequest, ScanShelfResult, UpdateShelfRequest} from '@/features/library/models/types';

export interface AppRoutesProps {
  activeScanShelfId: string | null;
  authSession: AuthSession;
  deletingBookId: string | null;
  isCreatingShelf: boolean;
  isDeletingShelf: boolean;
  isScanningShelves: boolean;
  isUpdatingShelf: boolean;
  onCreateShelf: (input: CreateShelfRequest) => Promise<void>;
  onDeleteBook: (bookId: string, options: {deleteSourceFiles: boolean}) => Promise<void>;
  onDeleteShelf: (shelfId: string) => Promise<void>;
  onAddFavoriteBook: (bookId: string) => Promise<void>;
  onCatalogRefresh: () => Promise<void>;
  onRemoveFavoriteBook: (bookId: string) => Promise<void>;
  onScanShelf: (shelfId: string) => Promise<ScanShelfResult>;
  onScanShelves: (shelfIds: string[]) => Promise<ScanShelfResult[]>;
  onSignOut: () => void;
  onUpdateShelf: (shelfId: string, input: UpdateShelfRequest) => Promise<void>;
  pendingFavoriteBookIds: ReadonlySet<string>;
  refreshVersion: number;
}

export interface RefreshableRouteProps {
  refreshVersion: number;
}

export interface BookRouteProps extends RefreshableRouteProps {
  deletingBookId: string | null;
  onAddFavoriteBook: (bookId: string) => Promise<void>;
  onDeleteBook: (bookId: string, options: {deleteSourceFiles: boolean}) => Promise<void>;
  onRemoveFavoriteBook: (bookId: string) => Promise<void>;
  pendingFavoriteBookIds: ReadonlySet<string>;
}

export type SettingsRouteProps = Omit<
  AppRoutesProps,
  'deletingBookId' | 'onAddFavoriteBook' | 'onDeleteBook' | 'onRemoveFavoriteBook' | 'pendingFavoriteBookIds'
>;
