import {useEffect, useState} from 'react';

import {DefaultBookCover} from './DefaultBookCover';

interface CoverImageProps {
  cover?: string;
  imageClassName: string;
  loading?: 'eager' | 'lazy';
  placeholderClassName?: string;
  title: string;
}

export function CoverImage({
  cover,
  imageClassName,
  loading = 'lazy',
  placeholderClassName = '',
  title,
}: CoverImageProps) {
  const normalizedCover = cover?.trim() ?? '';
  const [hasError, setHasError] = useState(normalizedCover.length === 0);

  useEffect(() => {
    setHasError(normalizedCover.length === 0);
  }, [normalizedCover]);

  return (
    <div className={`relative overflow-hidden ${imageClassName}`.trim()}>
      {!hasError && normalizedCover ? (
        <img
          alt={title}
          className="h-full w-full object-cover"
          decoding="async"
          loading={loading}
          onError={() => setHasError(true)}
          referrerPolicy="no-referrer"
          src={normalizedCover}
        />
      ) : null}

      <div
        className={`absolute inset-0 bg-surface-muted transition-opacity ${
          hasError ? 'opacity-100' : 'pointer-events-none opacity-0'
        } ${placeholderClassName}`.trim()}
      >
        <DefaultBookCover title={title} />
      </div>
    </div>
  );
}
