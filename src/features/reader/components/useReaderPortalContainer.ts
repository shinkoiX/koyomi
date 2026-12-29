import {useEffect, useState} from 'react';

interface PortalElementLike {
  contains: (node: unknown) => boolean;
}

export function resolveReaderPortalContainer<T extends PortalElementLike>(
  fullscreenElement: T | null,
  fallback: T,
): T {
  if (fullscreenElement && !fullscreenElement.contains(fallback)) {
    return fullscreenElement;
  }

  return fallback;
}

export function useReaderPortalContainer() {
  const [container, setContainer] = useState<HTMLElement>(() => (
    resolveReaderPortalContainer(getFullscreenHtmlElement(), document.body)
  ));

  useEffect(() => {
    const syncContainer = () => {
      setContainer(resolveReaderPortalContainer(getFullscreenHtmlElement(), document.body));
    };

    syncContainer();
    document.addEventListener('fullscreenchange', syncContainer);

    return () => {
      document.removeEventListener('fullscreenchange', syncContainer);
    };
  }, []);

  return container;
}

function getFullscreenHtmlElement() {
  const fullscreenElement = document.fullscreenElement;
  return fullscreenElement instanceof HTMLElement ? fullscreenElement : null;
}
