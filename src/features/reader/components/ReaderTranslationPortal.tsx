import {AnimatePresence} from 'motion/react';

import './readerTranslation.css';
import {ReaderTranslationDialog} from './ReaderTranslationDialog';
import {ReaderTranslationDock} from './ReaderTranslationDock';
import type {ReaderTranslationController} from './useReaderTranslationDialog';

interface ReaderTranslationPortalProps {
  isTopChromeVisible?: boolean;
  translation: ReaderTranslationController;
}

export function ReaderTranslationPortal({
  isTopChromeVisible = false,
  translation,
}: ReaderTranslationPortalProps) {
  return (
    <>
      <ReaderTranslationDock
        flights={translation.flights}
        isDialogOpen={translation.activeTask !== null}
        isTopChromeVisible={isTopChromeVisible}
        nowMs={translation.nowMs}
        onCompleteFlight={translation.completeFlight}
        onOpenTask={translation.openTask}
        tasks={translation.tasks}
      />

      <AnimatePresence>
        {translation.activeTask ? (
          <ReaderTranslationDialog
            key="reader-translation-dialog"
            activeTask={translation.activeTask}
            modelOptions={translation.modelOptions}
            nowMs={translation.nowMs}
            onCancelTask={translation.cancelTask}
            onClose={translation.closeDialog}
            onModelChange={translation.changeModel}
            onRetryTask={translation.retryTask}
            selectedModel={translation.selectedModel}
          />
        ) : null}
      </AnimatePresence>
    </>
  );
}
