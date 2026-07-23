import {messages} from '@/i18n';

export interface MangaImageActionTarget {
  imageElement: HTMLImageElement;
  imageUrl: string;
  objectUrl: string;
  pageIndex: number;
}

export function openMangaImageInNewTab(target: MangaImageActionTarget) {
  window.open(target.imageUrl, '_blank', 'noopener,noreferrer');
}

export async function copyMangaImage(
  target: MangaImageActionTarget,
  onError: (message: string) => void,
) {
  if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
    onError(messages.reader.mangaImageMenu.copyUnavailable);
    return;
  }

  try {
    const pngBlob = renderMangaImageAsPng(target.imageElement);
    await navigator.clipboard.write([
      new ClipboardItem({
        'image/png': pngBlob,
      }),
    ]);
  } catch {
    onError(messages.reader.mangaImageMenu.copyFailed);
  }
}

export async function shareMangaImageWithChatGpt(
  target: MangaImageActionTarget,
  prompt: string,
  imageBlob: Blob,
  onError: (message: string) => void,
) {
  if (!navigator.share) {
    onError(messages.reader.mangaImageMenu.chatgptUnavailable);
    return;
  }

  const imageFile = new File(
    [imageBlob],
    `manga-page-${target.pageIndex + 1}.${getImageFileExtension(imageBlob.type)}`,
    {type: imageBlob.type},
  );
  const shareData: ShareData = {
    files: [imageFile],
    text: prompt.trim(),
    title: messages.reader.selection.chatgpt,
  };

  if (navigator.canShare && !navigator.canShare({files: shareData.files})) {
    onError(messages.reader.mangaImageMenu.chatgptUnavailable);
    return;
  }

  try {
    await navigator.share(shareData);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return;
    }

    onError(messages.reader.mangaImageMenu.chatgptFailed);
  }
}

export function getMangaImageBlob(target: MangaImageActionTarget) {
  return fetch(target.objectUrl).then((response) => response.blob());
}

function renderMangaImageAsPng(imageElement: HTMLImageElement) {
  const canvas = document.createElement('canvas');
  canvas.width = imageElement.naturalWidth;
  canvas.height = imageElement.naturalHeight;
  canvas.getContext('2d')!.drawImage(imageElement, 0, 0);

  return new Promise<Blob>((resolve) => {
    canvas.toBlob((blob) => resolve(blob!), 'image/png');
  });
}

function getImageFileExtension(contentType: string) {
  if (contentType === 'image/jpeg') {
    return 'jpg';
  }

  if (contentType === 'image/png') {
    return 'png';
  }

  return 'webp';
}
