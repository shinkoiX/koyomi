import {useEffect, useState} from 'react';

import {BookOpen} from 'lucide-react';

interface CoverImageProps {
  cover?: string;
  imageClassName: string;
  placeholderClassName?: string;
  title: string;
}

export function CoverImage({
  cover,
  imageClassName,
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
          onError={() => setHasError(true)}
          referrerPolicy="no-referrer"
          src={normalizedCover}
        />
      ) : null}

      <div
        aria-label={title}
        className={`absolute inset-0 flex items-center justify-center bg-surface-muted text-fg-tertiary transition-opacity ${
          hasError ? 'opacity-100' : 'pointer-events-none opacity-0'
        } ${placeholderClassName}`.trim()}
        role="img"
      >
        <div className="rounded-full border border-border-subtle bg-surface/80 p-3 shadow-sm">
          <BookOpen className="h-8 w-8" />
        </div>
      </div>
    </div>
  );
}
