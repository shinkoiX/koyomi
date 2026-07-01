import {useCallback, useEffect, useState} from 'react';

interface ReaderToastState {
  message: string;
  timeoutId: number;
}

export function useReaderToast() {
  const [toast, setToast] = useState<ReaderToastState | null>(null);

  const showToast = useCallback((message: string) => {
    setToast((currentToast) => {
      if (currentToast) {
        window.clearTimeout(currentToast.timeoutId);
      }

      return {
        message,
        timeoutId: window.setTimeout(() => {
          setToast(null);
        }, 2400),
      };
    });
  }, []);

  const clearToast = useCallback(() => {
    setToast((currentToast) => {
      if (currentToast) {
        window.clearTimeout(currentToast.timeoutId);
      }

      return null;
    });
  }, []);

  useEffect(() => clearToast, [clearToast]);

  return {
    clearToast,
    showToast,
    toast,
  };
}
