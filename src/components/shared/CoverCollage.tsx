import {CoverImage} from './CoverImage';

const maxCollageCoverCount = 4;

interface CoverCollageProps {
  className: string;
  cover?: string;
  covers?: string[];
  title: string;
  variant?: 'portrait' | 'landscape';
}

export function CoverCollage({
  className,
  cover = '',
  covers = [],
  title,
  variant = 'portrait',
}: CoverCollageProps) {
  const previewCovers = normalizePreviewCovers(covers, cover);
  const layoutIndex = getStableLayoutIndex(`${title}|${previewCovers.join('|')}`, collageLayoutVariantCount);

  if (previewCovers.length < 2) {
    return (
      <CoverImage
        cover={previewCovers[0] ?? ''}
        imageClassName={className}
        title={title}
      />
    );
  }

  return (
    <div className={`relative overflow-hidden bg-surface-muted ${className}`.trim()}>
      <CoverImage
        cover={previewCovers[0]}
        imageClassName="absolute inset-0 h-full w-full scale-110 opacity-35 blur-md"
        title={title}
      />
      <div className="absolute inset-0 bg-surface/55" />
      <div className="absolute inset-0 bg-gradient-to-t from-overlay/35 via-transparent to-surface/10" />

      {variant === 'landscape' ? (
        <LandscapeCovers covers={previewCovers} layoutIndex={layoutIndex} title={title} />
      ) : (
        <PortraitCovers covers={previewCovers} layoutIndex={layoutIndex} title={title} />
      )}
    </div>
  );
}

function PortraitCovers({
  covers,
  layoutIndex,
  title,
}: {
  covers: string[];
  layoutIndex: number;
  title: string;
}) {
  const coverClasses = portraitCoverClassSets[layoutIndex];

  return (
    <div className="absolute inset-0">
      {covers.map((cover, index) => (
        <div key={cover} className={`absolute aspect-[2/3] ${coverClasses[index]}`}>
          <CoverImage
            cover={cover}
            imageClassName="h-full w-full rounded-md border border-surface/70 object-cover shadow-lg"
            title={`${title} ${index + 1}`}
          />
        </div>
      ))}
    </div>
  );
}

function LandscapeCovers({
  covers,
  layoutIndex,
  title,
}: {
  covers: string[];
  layoutIndex: number;
  title: string;
}) {
  const coverClasses = landscapeCoverClassSets[layoutIndex];

  return (
    <div className="absolute inset-0">
      {covers.map((cover, index) => (
        <div key={cover} className={`absolute aspect-[2/3] ${coverClasses[index]}`}>
          <CoverImage
            cover={cover}
            imageClassName="h-full w-full rounded-md border border-surface/70 object-cover shadow-lg"
            title={`${title} ${index + 1}`}
          />
        </div>
      ))}
    </div>
  );
}

const portraitCoverClassSets = [
  [
    'left-[8%] top-[18%] z-10 w-[46%] -rotate-6',
    'right-[8%] top-[10%] z-20 w-[50%] rotate-3',
    'bottom-[8%] left-[28%] z-30 w-[48%] rotate-6',
    'bottom-[18%] right-[-8%] z-0 w-[42%] rotate-12 opacity-80',
  ],
  [
    'left-[-4%] top-[10%] z-20 w-[49%] rotate-6',
    'right-[6%] top-[19%] z-30 w-[47%] -rotate-5',
    'bottom-[7%] left-[10%] z-10 w-[43%] -rotate-12 opacity-85',
    'bottom-[10%] right-[12%] z-40 w-[46%] rotate-7',
  ],
  [
    'left-[13%] top-[7%] z-30 w-[48%] -rotate-3',
    'right-[-4%] top-[23%] z-10 w-[43%] rotate-10 opacity-85',
    'bottom-[9%] left-[-3%] z-20 w-[45%] rotate-8',
    'bottom-[7%] right-[10%] z-40 w-[49%] -rotate-6',
  ],
  [
    'left-[-5%] top-[22%] z-0 w-[42%] -rotate-10 opacity-80',
    'left-[25%] top-[8%] z-30 w-[50%] rotate-5',
    'bottom-[10%] left-[7%] z-40 w-[48%] -rotate-4',
    'bottom-[17%] right-[-5%] z-20 w-[44%] rotate-10 opacity-90',
  ],
];

const landscapeCoverClassSets = [
  [
    'left-[10%] top-[15%] z-10 w-[26%] -rotate-6',
    'left-[31%] top-[9%] z-20 w-[28%] rotate-2',
    'right-[20%] top-[17%] z-30 w-[26%] rotate-6',
    'right-[7%] top-[24%] z-0 w-[24%] rotate-12 opacity-85',
  ],
  [
    'left-[4%] top-[22%] z-20 w-[27%] rotate-6',
    'left-[26%] top-[10%] z-40 w-[29%] -rotate-4',
    'right-[23%] top-[22%] z-10 w-[25%] rotate-10',
    'right-[5%] top-[11%] z-30 w-[27%] -rotate-7 opacity-90',
  ],
  [
    'left-[7%] top-[9%] z-30 w-[28%] -rotate-8',
    'left-[29%] top-[23%] z-10 w-[25%] rotate-9 opacity-90',
    'right-[25%] top-[8%] z-40 w-[28%] rotate-4',
    'right-[6%] top-[25%] z-20 w-[25%] -rotate-10 opacity-85',
  ],
  [
    'left-[2%] top-[12%] z-0 w-[25%] -rotate-12 opacity-80',
    'left-[23%] top-[18%] z-30 w-[28%] rotate-5',
    'right-[24%] top-[10%] z-40 w-[29%] -rotate-3',
    'right-[3%] top-[20%] z-10 w-[26%] rotate-9',
  ],
];

const collageLayoutVariantCount = portraitCoverClassSets.length;

function normalizePreviewCovers(covers: string[], cover: string) {
  const values = cover ? [cover, ...covers] : covers;
  const previewCovers: string[] = [];

  for (const value of values) {
    const normalizedValue = value.trim();

    if (normalizedValue && !previewCovers.includes(normalizedValue)) {
      previewCovers.push(normalizedValue);
    }

    if (previewCovers.length === maxCollageCoverCount) {
      break;
    }
  }

  return previewCovers;
}

function getStableLayoutIndex(value: string, variantCount: number) {
  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }

  return hash % variantCount;
}
