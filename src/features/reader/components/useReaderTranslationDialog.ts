import {useCallback, useEffect, useRef, useState} from 'react';

import type {
  ReaderSelectionTranslationRequest,
  TranslationSettings,
} from '@/features/library/models/types';
import {
  buildReaderTranslationTargetKey,
  formatReaderTranslationTaskLabel,
  maxReaderTranslationTasks,
  shouldRemoveTranslationTaskOnDialogClose,
  trimReaderTranslationTasks,
  type ReaderTranslationFlight,
  type ReaderTranslationOriginPoint,
  type ReaderTranslationTask,
} from '@/features/reader/models/readerTranslationTasks';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

export interface ReaderTranslationController {
  activeTask: ReaderTranslationTask | null;
  cancelTask: (taskId: string) => void;
  changeModel: (taskId: string, model: string) => void;
  closeDialog: () => void;
  completeFlight: (flightId: string) => void;
  expandedTaskId: string | null;
  flights: ReaderTranslationFlight[];
  modelOptions: string[];
  nowMs: number;
  openMessage: (text: string) => void;
  openTask: (taskId: string) => void;
  retryTask: (taskId: string) => void;
  selectedModel: string;
  startTranslation: (
    input: ReaderSelectionTranslationRequest,
    originPoint?: ReaderTranslationOriginPoint | null,
  ) => void;
  tasks: ReaderTranslationTask[];
}

const flightFallbackCleanupMs = 700;

export function useReaderTranslationDialog(
  translationSettings: TranslationSettings | null,
): ReaderTranslationController {
  const [tasks, setTasks] = useState<ReaderTranslationTask[]>([]);
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [flights, setFlights] = useState<ReaderTranslationFlight[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const tasksRef = useRef<ReaderTranslationTask[]>([]);
  const expandedTaskIdRef = useRef<string | null>(null);
  const controllersRef = useRef<Map<string, AbortController>>(new Map());
  const requestTokensRef = useRef<Map<string, number>>(new Map());
  const flightTimersRef = useRef<Map<string, number>>(new Map());
  const nextTaskSequenceRef = useRef(0);
  const nextTokenSequenceRef = useRef(0);
  const isLlmProvider = translationSettings?.provider === 'openai'
    || translationSettings?.provider === 'gemini';
  const modelOptions = isLlmProvider
    ? translationSettings.models
    : [];
  const defaultModel = isLlmProvider
    ? translationSettings.defaultModel
    : '';
  const hasStreamingTasks = tasks.some((task) => task.status === 'streaming');

  tasksRef.current = tasks;
  expandedTaskIdRef.current = expandedTaskId;

  useEffect(() => {
    if (!hasStreamingTasks) {
      return;
    }

    setNowMs(Date.now());
    const intervalId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 100);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [hasStreamingTasks]);

  useEffect(() => () => {
    for (const controller of controllersRef.current.values()) {
      controller.abort();
    }

    for (const timerId of flightTimersRef.current.values()) {
      window.clearTimeout(timerId);
    }

    controllersRef.current.clear();
    requestTokensRef.current.clear();
    flightTimersRef.current.clear();
  }, []);

  const completeFlight = useCallback((flightId: string) => {
    const timerId = flightTimersRef.current.get(flightId);

    if (timerId !== undefined) {
      window.clearTimeout(timerId);
      flightTimersRef.current.delete(flightId);
    }

    setFlights((current) => current.filter((flight) => flight.id !== flightId));
  }, []);

  const launchFlight = useCallback((
    taskId: string,
    originPoint?: ReaderTranslationOriginPoint | null,
  ) => {
    if (!originPoint) {
      return;
    }

    const flightId = `flight-${++nextTokenSequenceRef.current}`;
    setFlights((current) => [
      ...current,
      {
        fromX: originPoint.x,
        fromY: originPoint.y,
        id: flightId,
        taskId,
      },
    ]);

    const timerId = window.setTimeout(() => {
      flightTimersRef.current.delete(flightId);
      setFlights((current) => current.filter((flight) => flight.id !== flightId));
    }, flightFallbackCleanupMs);
    flightTimersRef.current.set(flightId, timerId);
  }, []);

  const abortTaskRequest = useCallback((taskId: string) => {
    const controller = controllersRef.current.get(taskId);

    if (controller) {
      controller.abort();
      controllersRef.current.delete(taskId);
    }

    requestTokensRef.current.delete(taskId);
  }, []);

  const runTaskStream = useCallback((
    taskId: string,
    input: ReaderSelectionTranslationRequest,
    model: string,
    startedAt: number,
  ) => {
    abortTaskRequest(taskId);
    const controller = new AbortController();
    const token = ++nextTokenSequenceRef.current;
    controllersRef.current.set(taskId, controller);
    requestTokensRef.current.set(taskId, token);

    const isCurrentToken = () => requestTokensRef.current.get(taskId) === token;

    void (async () => {
      try {
        await libraryGateway.translateReaderSelection(
          {
            ...input,
            ...(model ? {model} : {}),
          },
          {
            onDone: () => {
              if (!isCurrentToken()) {
                return;
              }

              controllersRef.current.delete(taskId);
              const elapsedMs = Math.max(0, Date.now() - startedAt);
              setTasks((current) => current.map((task) => (
                task.id === taskId
                  ? {
                    ...task,
                    elapsedMs,
                    status: 'ready',
                  }
                  : task
              )));
            },
            onError: (message) => {
              if (!isCurrentToken()) {
                return;
              }

              controllersRef.current.delete(taskId);
              setTasks((current) => current.map((task) => (
                task.id === taskId
                  ? {
                    ...task,
                    elapsedMs: null,
                    errorMessage: message,
                    status: 'error',
                  }
                  : task
              )));
            },
            onText: (chunk) => {
              if (!isCurrentToken()) {
                return;
              }

              setTasks((current) => current.map((task) => (
                task.id === taskId
                  ? {
                    ...task,
                    text: `${task.text}${chunk}`,
                  }
                  : task
              )));
            },
            onThinking: (chunk) => {
              if (!isCurrentToken()) {
                return;
              }

              setTasks((current) => current.map((task) => (
                task.id === taskId
                  ? {
                    ...task,
                    thinkingText: `${task.thinkingText}${chunk}`,
                  }
                  : task
              )));
            },
          },
          controller.signal,
        );
      } catch (error) {
        if (!isCurrentToken() || controller.signal.aborted) {
          return;
        }

        controllersRef.current.delete(taskId);
        const errorMessage = error instanceof Error
          ? error.message
          : messages.reader.selection.translationFailed;
        setTasks((current) => current.map((task) => (
          task.id === taskId
            ? {
              ...task,
              elapsedMs: null,
              errorMessage,
              status: 'error',
            }
            : task
        )));
      }
    })();
  }, [abortTaskRequest]);

  const startTranslation = useCallback((
    input: ReaderSelectionTranslationRequest,
    originPoint?: ReaderTranslationOriginPoint | null,
  ) => {
    const targetKey = buildReaderTranslationTargetKey(input);
    const existingTask = tasksRef.current.find((task) => task.targetKey === targetKey);
    const startedAt = Date.now();

    if (existingTask) {
      if (existingTask.status === 'streaming') {
        launchFlight(existingTask.id, originPoint);
        return;
      }

      if (existingTask.status === 'ready') {
        setExpandedTaskId(existingTask.id);
        return;
      }

      const nextModel = existingTask.model || defaultModel;
      setNowMs(startedAt);
      setTasks((current) => current.map((task) => (
        task.id === existingTask.id
          ? {
            ...task,
            elapsedMs: null,
            errorMessage: null,
            model: nextModel,
            request: input,
            startedAt,
            status: 'streaming',
            text: '',
            thinkingText: '',
          }
          : task
      )));
      launchFlight(existingTask.id, originPoint);
      runTaskStream(existingTask.id, input, nextModel, startedAt);
      return;
    }

    const taskId = `translation-${++nextTaskSequenceRef.current}`;
    const newTask: ReaderTranslationTask = {
      createdAt: startedAt,
      elapsedMs: null,
      errorMessage: null,
      id: taskId,
      label: formatReaderTranslationTaskLabel(input, {
        fallbackTitle: messages.reader.selection.translationTitle,
        pageLabel: messages.reader.selection.translationPageLabel,
      }),
      model: defaultModel,
      request: input,
      sourceKind: input.mangaImage ? 'mangaImage' : 'text',
      startedAt,
      status: 'streaming',
      targetKey,
      text: '',
      thinkingText: '',
    };

    setNowMs(startedAt);
    setTasks((current) => {
      const {evictedIds, tasks: nextTasks} = trimReaderTranslationTasks(
        [...current, newTask],
        maxReaderTranslationTasks,
        expandedTaskIdRef.current,
      );

      for (const evictedId of evictedIds) {
        abortTaskRequest(evictedId);
      }

      return nextTasks;
    });
    launchFlight(taskId, originPoint);
    runTaskStream(taskId, input, defaultModel, startedAt);
  }, [abortTaskRequest, defaultModel, launchFlight, runTaskStream]);

  const openMessage = useCallback((text: string) => {
    const now = Date.now();
    const taskId = `translation-notice-${++nextTaskSequenceRef.current}`;
    const noticeTask: ReaderTranslationTask = {
      createdAt: now,
      elapsedMs: null,
      errorMessage: null,
      id: taskId,
      label: messages.reader.selection.translationNoticeLabel,
      model: '',
      request: null,
      sourceKind: 'notice',
      startedAt: null,
      status: 'notice',
      targetKey: `notice:${taskId}`,
      text,
      thinkingText: '',
    };

    setTasks((current) => {
      const withoutOldNotices = current.filter((task) => task.sourceKind !== 'notice');
      const {evictedIds, tasks: nextTasks} = trimReaderTranslationTasks(
        [...withoutOldNotices, noticeTask],
        maxReaderTranslationTasks,
        taskId,
      );

      for (const evictedId of evictedIds) {
        abortTaskRequest(evictedId);
      }

      return nextTasks;
    });
    setExpandedTaskId(taskId);
  }, [abortTaskRequest]);

  const changeModel = useCallback((taskId: string, model: string) => {
    const targetTask = tasksRef.current.find((task) => task.id === taskId);

    if (!targetTask?.request) {
      return;
    }

    const startedAt = Date.now();
    setNowMs(startedAt);
    setTasks((current) => current.map((task) => (
      task.id === taskId
        ? {
          ...task,
          elapsedMs: null,
          errorMessage: null,
          model,
          startedAt,
          status: 'streaming',
          text: '',
          thinkingText: '',
        }
        : task
    )));
    runTaskStream(taskId, targetTask.request, model, startedAt);
  }, [runTaskStream]);

  const retryTask = useCallback((taskId: string) => {
    const targetTask = tasksRef.current.find((task) => task.id === taskId);

    if (!targetTask?.request) {
      return;
    }

    changeModel(taskId, targetTask.model || defaultModel);
  }, [changeModel, defaultModel]);

  const openTask = useCallback((taskId: string) => {
    setExpandedTaskId(taskId);
  }, []);

  const cancelTask = useCallback((taskId: string) => {
    abortTaskRequest(taskId);
    setTasks((current) => current.filter((task) => task.id !== taskId));
    setFlights((current) => current.filter((flight) => flight.taskId !== taskId));

    if (expandedTaskIdRef.current === taskId) {
      setExpandedTaskId(null);
    }
  }, [abortTaskRequest]);

  const closeDialog = useCallback(() => {
    const activeId = expandedTaskIdRef.current;
    setExpandedTaskId(null);

    if (!activeId) {
      return;
    }

    const activeTask = tasksRef.current.find((task) => task.id === activeId);

    if (activeTask && shouldRemoveTranslationTaskOnDialogClose(activeTask)) {
      abortTaskRequest(activeId);
      setTasks((current) => current.filter((task) => task.id !== activeId));
      setFlights((current) => current.filter((flight) => flight.taskId !== activeId));
    }
  }, [abortTaskRequest]);

  const activeTask = expandedTaskId
    ? tasks.find((task) => task.id === expandedTaskId) ?? null
    : null;

  return {
    activeTask,
    cancelTask,
    changeModel,
    closeDialog,
    completeFlight,
    expandedTaskId,
    flights,
    modelOptions,
    nowMs,
    openMessage,
    openTask,
    retryTask,
    selectedModel: activeTask?.model || defaultModel,
    startTranslation,
    tasks,
  };
}
