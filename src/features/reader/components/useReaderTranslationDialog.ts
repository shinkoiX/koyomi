import {useEffect, useRef, useState} from 'react';

import type {
  ReaderSelectionTranslationRequest,
  TranslationSettings,
} from '@/features/library/models/types';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

import {
  closedReaderTranslationDialogState,
  type ReaderTranslationDialogState,
} from './ReaderTranslationDialog';

export function useReaderTranslationDialog(translationSettings: TranslationSettings | null) {
  const [dialog, setDialog] = useState<ReaderTranslationDialogState>(
    closedReaderTranslationDialogState,
  );
  const abortControllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const timerRef = useRef(0);
  const translationInputRef = useRef<ReaderSelectionTranslationRequest | null>(null);
  const modelOptions = translationSettings?.provider === 'openai'
    ? translationSettings.models
    : [];
  const selectedModel = translationSettings?.provider === 'openai'
    ? translationSettings.defaultModel
    : '';

  useEffect(() => () => {
    abortControllerRef.current?.abort();
    stopTimer();
  }, []);

  function stopTimer() {
    window.clearInterval(timerRef.current);
  }

  function startTranslation(input: ReaderSelectionTranslationRequest) {
    translationInputRef.current = input;
    void sendTranslation(input, selectedModel);
  }

  function changeModel(model: string) {
    const input = translationInputRef.current;

    if (!input) {
      return;
    }

    void sendTranslation(input, model);
  }

  function openMessage(text: string) {
    abortControllerRef.current?.abort();
    stopTimer();
    requestIdRef.current += 1;
    setDialog({
      ...closedReaderTranslationDialogState,
      isOpen: true,
      text,
    });
  }

  function closeDialog() {
    abortControllerRef.current?.abort();
    stopTimer();
    requestIdRef.current += 1;
    setDialog(closedReaderTranslationDialogState);
  }

  async function sendTranslation(input: ReaderSelectionTranslationRequest, model: string) {
    abortControllerRef.current?.abort();
    stopTimer();
    const controller = new AbortController();
    const requestId = ++requestIdRef.current;
    abortControllerRef.current = controller;
    const startedAt = Date.now();
    const getElapsed = () => `${((Date.now() - startedAt) / 1_000).toFixed(1)}s`;
    setDialog({
      errorMessage: null,
      isOpen: true,
      isStreaming: true,
      status: `${messages.reader.selection.translationLoading} · 0.0s`,
      text: '',
    });
    timerRef.current = window.setInterval(() => {
      setDialog((current) => ({
        ...current,
        status: `${messages.reader.selection.translationLoading} · ${getElapsed()}`,
      }));
    }, 100);

    try {
      await libraryGateway.translateReaderSelection(
        {
          ...input,
          ...(model ? {model} : {}),
        },
        {
          onDone: () => {
            if (requestIdRef.current !== requestId) {
              return;
            }

            stopTimer();
            setDialog((current) => ({
              ...current,
              isStreaming: false,
              status: getElapsed(),
            }));
          },
          onError: (message) => {
            if (requestIdRef.current !== requestId) {
              return;
            }

            stopTimer();
            setDialog((current) => ({
              ...current,
              errorMessage: message,
              isStreaming: false,
              status: '',
            }));
          },
          onText: (text) => {
            if (requestIdRef.current !== requestId) {
              return;
            }

            setDialog((current) => ({
              ...current,
              text: `${current.text}${text}`,
            }));
          },
        },
        controller.signal,
      );
    } catch (error) {
      if (requestIdRef.current !== requestId || controller.signal.aborted) {
        return;
      }

      stopTimer();
      setDialog((current) => ({
        ...current,
        errorMessage: error instanceof Error
          ? error.message
          : messages.reader.selection.translationFailed,
        isStreaming: false,
        status: '',
      }));
    }
  }

  return {
    changeModel,
    closeDialog,
    dialog,
    modelOptions,
    openMessage,
    selectedModel,
    startTranslation,
  };
}
