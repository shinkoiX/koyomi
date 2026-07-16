import {useCallback, useEffect, useState} from 'react';

import type {
  MetadataBooksPayload,
  MetadataScrapeJob,
  MetadataScrapeResult,
  MetadataScrapeSourceId,
} from '@/features/library/models/types';
import {
  areSetsEqual,
  toMetadataScrapeResult,
} from '@/features/settings/models/metadataManagerState';
import {messages} from '@/i18n';
import {libraryGateway} from '@/services/library/libraryGateway';

export function useMetadataJobs({
  activeSourceId,
  onAppliedBookFileIds,
  onBooksRefresh,
}: {
  activeSourceId: MetadataScrapeSourceId;
  onAppliedBookFileIds: (bookFileIds: string[]) => void;
  onBooksRefresh: (payload: MetadataBooksPayload) => void;
}) {
  const [activeBookFileIds, setActiveBookFileIds] = useState<Set<string>>(() => new Set());
  const [activeJobIds, setActiveJobIds] = useState<Set<string>>(() => new Set());
  const [resultsByBookFileId, setResultsByBookFileId] = useState<Record<string, MetadataScrapeResult>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const ingestMetadataJob = useCallback((job: MetadataScrapeJob) => {
    const finishedResults = job.items
      .map(toMetadataScrapeResult)
      .filter((result): result is MetadataScrapeResult => result !== null);

    if (finishedResults.length > 0) {
      setResultsByBookFileId((current) => ({
        ...current,
        ...Object.fromEntries(finishedResults.map((result) => [result.bookFileId, result])),
      }));
    }

    setActiveBookFileIds((current) => {
      const next = new Set(current);

      for (const item of job.items) {
        next.delete(item.bookFileId);
        if (item.status === 'pending' || item.status === 'running') {
          next.add(item.bookFileId);
        }
      }

      return areSetsEqual(current, next) ? current : next;
    });
    setActiveJobIds((current) => {
      const next = new Set(current);

      if (job.status === 'completed') {
        next.delete(job.id);
      } else {
        next.add(job.id);
      }

      return areSetsEqual(current, next) ? current : next;
    });

    const appliedBookFileIds = finishedResults
      .filter((result) => result.status === 'applied')
      .map((result) => result.bookFileId);

    if (appliedBookFileIds.length > 0) {
      onAppliedBookFileIds(appliedBookFileIds);
    }
  }, [onAppliedBookFileIds]);

  const loadRecentMetadataJobs = useCallback(async () => {
    const jobsPayload = await libraryGateway.getMetadataJobs();
    const responses = await Promise.all(
      jobsPayload.jobs.map((job) => libraryGateway.getMetadataJob(job.id)),
    );

    for (const response of responses) {
      ingestMetadataJob(response.job);
    }
  }, [ingestMetadataJob]);

  useEffect(() => {
    if (activeJobIds.size === 0) {
      return;
    }

    let isCancelled = false;
    const pollMetadataJobs = async () => {
      try {
        const responses = await Promise.all(
          [...activeJobIds].map((jobId) => libraryGateway.getMetadataJob(jobId)),
        );

        if (isCancelled) {
          return;
        }

        let shouldRefreshBooks = false;

        for (const response of responses) {
          ingestMetadataJob(response.job);
          shouldRefreshBooks ||= response.job.status === 'completed';
        }

        if (shouldRefreshBooks) {
          onBooksRefresh(await libraryGateway.getMetadataBooks());
        }
      } catch (error) {
        if (!isCancelled) {
          setErrorMessage(
            error instanceof Error ? error.message : messages.settings.metadataForm.scrapeFailed,
          );
        }
      }
    };
    const intervalId = window.setInterval(() => void pollMetadataJobs(), 2000);

    void pollMetadataJobs();

    return () => {
      isCancelled = true;
      window.clearInterval(intervalId);
    };
  }, [activeJobIds, ingestMetadataJob, onBooksRefresh]);

  const scrapeBooks = useCallback(async (bookFileIds: string[]) => {
    if (bookFileIds.length === 0 || !activeSourceId) {
      return;
    }

    setActiveBookFileIds((current) => new Set([...current, ...bookFileIds]));
    setErrorMessage(null);

    try {
      const response = await libraryGateway.scrapeMetadata({
        bookFileIds,
        sourceId: activeSourceId,
      });
      ingestMetadataJob(response.job);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : messages.settings.metadataForm.scrapeFailed,
      );
      setActiveBookFileIds((current) => {
        const next = new Set(current);

        for (const bookFileId of bookFileIds) {
          next.delete(bookFileId);
        }

        return next;
      });
    }
  }, [activeSourceId, ingestMetadataJob]);

  return {
    clearError: () => setErrorMessage(null),
    errorMessage,
    getIsBookScraping: (bookFileId: string) => activeBookFileIds.has(bookFileId),
    getResult: (bookFileId: string) => resultsByBookFileId[bookFileId] ?? null,
    isScraping: activeBookFileIds.size > 0,
    loadRecentMetadataJobs,
    scrapeBooks,
  };
}
