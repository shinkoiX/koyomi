export function shouldStartMangaPageImageLoad(input: {
  activeImageUrls: Set<string>;
  imageUrl: string;
  suppressedImageUrls: Set<string>;
}) {
  if (input.activeImageUrls.has(input.imageUrl)) {
    input.suppressedImageUrls.delete(input.imageUrl);
    return true;
  }

  return !input.suppressedImageUrls.has(input.imageUrl);
}

export function syncSuppressedMangaPageImageUrls(input: {
  activeImageUrls: Set<string>;
  loadRequestImageUrls: Set<string>;
  removedImageUrls: string[];
  suppressedImageUrls: Set<string>;
}) {
  for (const activeImageUrl of input.activeImageUrls) {
    input.suppressedImageUrls.delete(activeImageUrl);
  }

  for (const removedImageUrl of input.removedImageUrls) {
    if (input.activeImageUrls.has(removedImageUrl)) {
      input.suppressedImageUrls.delete(removedImageUrl);
    } else if (input.loadRequestImageUrls.has(removedImageUrl)) {
      input.suppressedImageUrls.add(removedImageUrl);
    } else {
      input.suppressedImageUrls.delete(removedImageUrl);
    }
  }
}
