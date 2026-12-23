import type {VolumeInfo} from '@shared/library/bookNavigation.js';
import {messages} from '@/i18n';

export interface BookCaptionSource {
  title: string;
  volume?: VolumeInfo;
  compact?: boolean;
  seriesTitle?: string;
  detail?: string;
}

interface CaptionText {
  heading: string;
  subtitle?: string;
  detail?: string;
}

export function getBookCaption({title, volume, compact, seriesTitle, detail}: BookCaptionSource): CaptionText {
  if (volume?.number == null) return {heading: (compact && volume?.subtitle) || title, detail};

  const volumeLabel = messages.book.volumeNumber(volume.number);
  if (seriesTitle == null) {
    return {heading: volumeLabel, subtitle: compact ? volume.subtitle : volume.title, detail};
  }

  const heading = volume.title && volume.title !== volume.subtitle ? volume.title : seriesTitle;
  if (volume.subtitle && volume.subtitle !== heading) {
    return {heading, subtitle: `${volumeLabel} · ${volume.subtitle}`};
  }
  return {heading, subtitle: volumeLabel, detail};
}
