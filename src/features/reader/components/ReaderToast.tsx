interface ReaderToastProps {
  message: string;
}

export function ReaderToast({message}: ReaderToastProps) {
  return (
    <div className="fixed bottom-24 left-1/2 z-[210] max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-lg border border-border-subtle bg-surface px-4 py-2 text-center text-sm font-semibold text-fg-primary shadow-lg">
      {message}
    </div>
  );
}
