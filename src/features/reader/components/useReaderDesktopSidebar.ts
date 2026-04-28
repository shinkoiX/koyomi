import {useState, type MouseEvent} from 'react';

type DesktopSidebarHoverState = 'hidden' | 'peek' | 'full';

export function useReaderDesktopSidebar(showReaderUI: boolean, onReaderActivity: () => void) {
  const [desktopSidebarHoverState, setDesktopSidebarHoverState] = useState<DesktopSidebarHoverState>('hidden');
  const desktopSidebarState = resolveDesktopSidebarState(showReaderUI ? 'peek' : 'hidden', desktopSidebarHoverState);

  const handleDesktopSidebarMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    const distanceFromRight = event.currentTarget.getBoundingClientRect().right - event.clientX;

    if (distanceFromRight <= 72) {
      setDesktopSidebarHoverState('full');
      return;
    }

    if (distanceFromRight <= 144) {
      setDesktopSidebarHoverState('peek');
      return;
    }

    setDesktopSidebarHoverState('hidden');
  };

  return {
    desktopSidebarState,
    handleReaderMouseLeave: () => setDesktopSidebarHoverState('hidden'),
    handleReaderMouseMove: (event: MouseEvent<HTMLDivElement>) => {
      onReaderActivity();
      handleDesktopSidebarMouseMove(event);
    },
  };
}

function resolveDesktopSidebarState(
  baseState: 'hidden' | 'peek',
  hoverState: DesktopSidebarHoverState,
) {
  if (hoverState === 'full') {
    return 'full';
  }

  if (hoverState === 'peek' || baseState === 'peek') {
    return 'peek';
  }

  return 'hidden';
}
