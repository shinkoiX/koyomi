import {messages} from '@/i18n';

interface AddFirstShelfHintProps {
  containerWidth: number | null;
  targetX: number | null;
  targetY: number | null;
}

const baseHintSvgWidth = 450;
const baseHintSvgHeight = 430;
const baseRightArrowTipX = 420;
const baseLeftArrowTipX = 30;
const baseArrowTipY = 20;
const horizontalPadding = 8;

export function AddFirstShelfHint({containerWidth, targetX, targetY}: AddFirstShelfHintProps) {
  const maxAvailableWidth =
    containerWidth === null ? baseHintSvgWidth : Math.max(220, containerWidth - horizontalPadding * 2);
  const scale = Math.min(1, maxAvailableWidth / baseHintSvgWidth);
  const hintSvgWidth = baseHintSvgWidth * scale;
  const hintSvgHeight = baseHintSvgHeight * scale;
  const useLeftArrow = containerWidth !== null && targetX !== null && targetX < containerWidth / 2;
  const arrowTipX = (useLeftArrow ? baseLeftArrowTipX : baseRightArrowTipX) * scale;
  const arrowTipY = baseArrowTipY * scale;
  const unclampedLeft = targetX === null ? horizontalPadding : targetX - arrowTipX;
  const maxLeft =
    containerWidth === null
      ? unclampedLeft
      : Math.max(horizontalPadding, containerWidth - hintSvgWidth - horizontalPadding);
  const left = clamp(unclampedLeft, horizontalPadding, maxLeft);
  const top = targetY === null ? 0 : targetY - arrowTipY;

  return (
    <div className="pointer-events-none relative mt-10 h-[400px] w-full">
      <div
        className="absolute opacity-80"
        style={{
          height: `${hintSvgHeight}px`,
          left: `${left}px`,
          top: `${top}px`,
          width: `${hintSvgWidth}px`,
        }}
      >
        <svg
          className="text-fg-primary"
          fill="none"
          height={hintSvgHeight}
          viewBox="0 0 450 430"
          width={hintSvgWidth}
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M 140 340 Q 110 350 90 320 Q 70 290 100 260 Q 80 220 120 200 Q 140 160 190 170 Q 220 140 270 160 Q 310 150 330 180 Q 370 170 380 210 Q 400 250 370 280 Q 400 320 350 340 Q 310 360 270 330 Q 230 360 190 340 Q 160 360 140 340 Z"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="5"
          />
          <text
            fill="currentColor"
            fontFamily="Comic Sans MS, Bradley Hand, cursive, sans-serif"
            fontSize="42"
            fontWeight="bold"
            transform="rotate(-4 150 250)"
            x="150"
            y="250"
          >
            {messages.settings.shelfForm.firstShelfHintLineOne}
          </text>
          <text
            fill="currentColor"
            fontFamily="Comic Sans MS, Bradley Hand, cursive, sans-serif"
            fontSize="42"
            fontWeight="bold"
            transform="rotate(-4 145 305)"
            x="145"
            y="305"
          >
            {messages.settings.shelfForm.firstShelfHintLineTwo}
          </text>
          {useLeftArrow ? (
            <>
              <path
                d="M 120 180 C 100 140, 50 110, 80 80 C 100 60, 80 30, 30 20"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="5"
              />
              <path
                d="M 55 15 L 30 20 L 35 45"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="5"
              />
            </>
          ) : (
            <>
              <path
                d="M 330 180 C 350 140, 400 110, 370 80 C 350 60, 370 30, 420 20"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="5"
              />
              <path
                d="M 395 15 L 420 20 L 415 45"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="5"
              />
            </>
          )}
        </svg>
      </div>
    </div>
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}
