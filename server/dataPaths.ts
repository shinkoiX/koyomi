import path from 'node:path';

const configuredDataDirectoryPath = process.env.KOYOMI_DATA_DIRECTORY?.trim();

export const dataDirectoryPath = configuredDataDirectoryPath
  ? path.resolve(configuredDataDirectoryPath)
  : path.resolve(process.cwd(), 'data');
export const coverAssetsDirectoryPath = path.join(dataDirectoryPath, 'covers');
export const coverAssetsPublicPath = '/api/assets/covers';
export const mangaPageAssetsDirectoryPath = path.join(dataDirectoryPath, 'manga-pages');
export const novelResourceAssetsDirectoryPath = path.join(dataDirectoryPath, 'novel-resources');
