import type {CSSProperties} from 'react';

import {createDefaultBookCoverPresentation} from './defaultBookCoverPresentation';

interface DefaultBookCoverProps {
  title: string;
}

export function DefaultBookCover({title}: DefaultBookCoverProps) {
  const presentation = createDefaultBookCoverPresentation(title);
  const coverStyle: CSSProperties = {
    backgroundColor: presentation.palette.backgroundColor,
    color: presentation.palette.foregroundColor,
    containerType: 'size',
  };
  const titleAreaStyle: CSSProperties = {
    containerType: 'size',
  };
  const titleStyle: CSSProperties = {
    fontSize: presentation.fontSize,
    lineHeight: titleLineHeight,
    overflowWrap: 'anywhere',
    textAlign: 'start',
    textOrientation: 'upright',
    wordBreak: 'normal',
    writingMode: 'vertical-rl',
  };

  return (
    <div
      aria-label={title}
      className="relative h-full w-full overflow-hidden"
      role="img"
      style={coverStyle}
    >
      <div
        className="absolute inset-y-0 right-0 w-[18%]"
        style={{background: `linear-gradient(90deg, transparent, ${presentation.palette.spineColor})`}}
      />
      <div
        className="absolute bottom-[8%] right-[8%] top-[8%] flex w-[40%] items-start justify-end overflow-hidden"
        style={titleAreaStyle}
      >
        <div
          className="h-full whitespace-pre-wrap font-serif font-semibold tracking-normal"
          style={titleStyle}
        >
          {presentation.titleText}
        </div>
      </div>
      <div
        className="absolute bottom-[10%] left-[12%] h-px w-[34%]"
        style={{backgroundColor: presentation.palette.ruleColor}}
      />
    </div>
  );
}

const titleLineHeight = 1.4;
