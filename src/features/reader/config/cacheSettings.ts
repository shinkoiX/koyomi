export interface ReaderCacheSettings {
  imageCacheLimitMb: number;
  textCacheLimitMb: number;
  preloadAheadChapterCount: number;
  preloadBehindChapterCount: number;
  imageWarmAheadChapterCount: number;
  imageKeepBehindChapterCount: number;
  mangaPreloadAheadPageCount: number;
  mangaKeepBehindPageCount: number;
}

export type ReaderCacheSettingKey = keyof ReaderCacheSettings;

export const readerCacheSettingsDefaults: ReaderCacheSettings = {
  imageCacheLimitMb: 50,
  textCacheLimitMb: 20,
  preloadAheadChapterCount: 10,
  preloadBehindChapterCount: 5,
  imageWarmAheadChapterCount: 4,
  imageKeepBehindChapterCount: 2,
  mangaPreloadAheadPageCount: 6,
  mangaKeepBehindPageCount: 2,
};
