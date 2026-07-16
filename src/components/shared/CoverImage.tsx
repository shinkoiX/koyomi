import {useEffect, useState} from 'react';

import {DefaultBookCover} from './DefaultBookCover';

interface CoverImageProps {
  cover?: string;
  fetchPriority?: 'auto' | 'high' | 'low';
  imageClassName: string;
  loading?: 'eager' | 'lazy';
  placeholderClassName?: string;
  title: string;
}

export function CoverImage({
  cover,
  fetchPriority = 'auto',
  imageClassName,
  loading = 'lazy',
  placeholderClassName = '',
  title,
}: CoverImageProps) {
  const normalizedCover = cover?.trim() ?? '';
  const [hasError, setHasError] = useState(normalizedCover.length === 0);
  const [isDecoded, setIsDecoded] = useState(false);

  useEffect(() => {
    setHasError(normalizedCover.length === 0);
    setIsDecoded(false);
  }, [normalizedCover]);

  return (
    <div className={`relative overflow-hidden ${imageClassName}`.trim()}>
      {!hasError && normalizedCover ? (
        <img
          alt={title}
          className={`h-full w-full object-cover transition-opacity duration-200 ${
            isDecoded ? 'opacity-100' : 'opacity-0'
          }`}
          decoding="async"
          fetchPriority={fetchPriority}
          loading={loading}
          onError={() => {
            setHasError(true);
            setIsDecoded(false);
          }}
          onLoad={(event) => {
            const image = event.currentTarget;
            const loadedSource = image.currentSrc;

            void image.decode()
              .catch(() => undefined)
              .then(() => {
                if (image.currentSrc === loadedSource) {
                  setIsDecoded(true);
                }
              });
          }}
          referrerPolicy="no-referrer"
          src={normalizedCover}
        />
      ) : null}

      <div
        className={`absolute inset-0 bg-surface-muted transition-opacity ${
          hasError || !isDecoded ? 'opacity-100' : 'pointer-events-none opacity-0'
        } ${placeholderClassName}`.trim()}
      >
        <DefaultBookCover title={title} />
      </div>
    </div>
  );
}
