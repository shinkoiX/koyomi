import path from 'node:path';

export const dataDirectoryPath = path.resolve(process.cwd(), 'data');
export const coverAssetsDirectoryPath = path.join(dataDirectoryPath, 'covers');
export const coverAssetsPublicPath = '/api/assets/covers';
export const mangaPageAssetsDirectoryPath = path.join(dataDirectoryPath, 'manga-pages');
