import {
  normalizeReaderAppearanceSettings,
  readerAppearanceSettingsDefaults,
  type ReaderAppearanceSettings,
} from '@/features/reader/config/appearanceSettings';
import {
  mangaReaderAppearanceSettingsDefaults,
  normalizeMangaReaderAppearanceSettings,
  type MangaReaderAppearanceSettings,
} from '@/features/reader/config/mangaAppearanceSettings';
import {libraryGateway} from '@/services/library/libraryGateway';

export const readingSettingsGlobalTargetId = 'global';

export type ReadingSettingsTargetId = typeof readingSettingsGlobalTargetId | `shelf:${string}`;

export function toReadingSettingsShelfTargetId(shelfId: string): ReadingSettingsTargetId {
  return `shelf:${shelfId}`;
}

export async function loadMangaTargetSettings(targetId: ReadingSettingsTargetId) {
  const globalSettings = normalizeMangaReaderAppearanceSettings(
    await libraryGateway.getMangaReaderAppearanceSettings(),
  );

  if (targetId === readingSettingsGlobalTargetId) {
    return globalSettings;
  }

  const shelfSettings = await libraryGateway.getShelfMangaReaderAppearanceSettings(
    getShelfIdFromTargetId(targetId),
  );

  return shelfSettings ? normalizeMangaReaderAppearanceSettings(shelfSettings) : globalSettings;
}

export async function loadReaderTargetSettings(targetId: ReadingSettingsTargetId) {
  const globalSettings = normalizeReaderAppearanceSettings(
    await libraryGateway.getReaderAppearanceSettings(),
  );

  if (targetId === readingSettingsGlobalTargetId) {
    return globalSettings;
  }

  const shelfSettings = await libraryGateway.getShelfReaderAppearanceSettings(
    getShelfIdFromTargetId(targetId),
  );

  return shelfSettings ? normalizeReaderAppearanceSettings(shelfSettings) : globalSettings;
}

export async function updateReaderTargetSettings(
  targetId: ReadingSettingsTargetId,
  settings: ReaderAppearanceSettings,
) {
  if (targetId === readingSettingsGlobalTargetId) {
    return normalizeReaderAppearanceSettings(
      await libraryGateway.updateReaderAppearanceSettings(settings),
    );
  }

  return normalizeReaderAppearanceSettings(
    await libraryGateway.updateShelfReaderAppearanceSettings(
      getShelfIdFromTargetId(targetId),
      settings,
    ),
  );
}

export async function updateMangaTargetSettings(
  targetId: ReadingSettingsTargetId,
  settings: MangaReaderAppearanceSettings,
) {
  if (targetId === readingSettingsGlobalTargetId) {
    return normalizeMangaReaderAppearanceSettings(
      await libraryGateway.updateMangaReaderAppearanceSettings(settings),
    );
  }

  return normalizeMangaReaderAppearanceSettings(
    await libraryGateway.updateShelfMangaReaderAppearanceSettings(
      getShelfIdFromTargetId(targetId),
      settings,
    ),
  );
}

export async function resetReaderTargetSettings(targetId: ReadingSettingsTargetId) {
  if (targetId === readingSettingsGlobalTargetId) {
    return normalizeReaderAppearanceSettings(
      await libraryGateway.updateReaderAppearanceSettings(readerAppearanceSettingsDefaults),
    );
  }

  await libraryGateway.deleteShelfReaderAppearanceSettings(getShelfIdFromTargetId(targetId));
  return normalizeReaderAppearanceSettings(await libraryGateway.getReaderAppearanceSettings());
}

export async function resetMangaTargetSettings(targetId: ReadingSettingsTargetId) {
  if (targetId === readingSettingsGlobalTargetId) {
    return normalizeMangaReaderAppearanceSettings(
      await libraryGateway.updateMangaReaderAppearanceSettings(mangaReaderAppearanceSettingsDefaults),
    );
  }

  await libraryGateway.deleteShelfMangaReaderAppearanceSettings(getShelfIdFromTargetId(targetId));
  return normalizeMangaReaderAppearanceSettings(
    await libraryGateway.getMangaReaderAppearanceSettings(),
  );
}

export function getShelfIdFromReadingSettingsTarget(targetId: ReadingSettingsTargetId) {
  return targetId === readingSettingsGlobalTargetId ? null : getShelfIdFromTargetId(targetId);
}

function getShelfIdFromTargetId(targetId: Exclude<ReadingSettingsTargetId, 'global'>) {
  return targetId.slice('shelf:'.length);
}
