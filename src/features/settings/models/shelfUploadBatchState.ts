import type {RefObject} from 'react';

import type {UploadBatchItem} from './shelfUpload';

export function updateUploadBatchItem(
  uploadBatch: UploadBatchItem[],
  itemIndex: number,
  nextValues: Partial<UploadBatchItem>,
) {
  return uploadBatch.map((item, index) =>
    index === itemIndex ? {...item, ...nextValues} : item);
}

export function resetUploadInputValues(
  fileInputRef: RefObject<HTMLInputElement | null>,
  collectionInputRef: RefObject<HTMLInputElement | null>,
) {
  if (fileInputRef.current) {
    fileInputRef.current.value = '';
  }

  if (collectionInputRef.current) {
    collectionInputRef.current.value = '';
  }
}

export function clearUploadDismissTimer(
  timeoutRef: RefObject<ReturnType<typeof setTimeout> | null>,
) {
  if (timeoutRef.current) {
    clearTimeout(timeoutRef.current);
    timeoutRef.current = null;
  }
}
