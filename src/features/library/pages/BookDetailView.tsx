import {ArrowLeft, BookOpen, Eye, Heart} from 'lucide-react';
import {motion} from 'motion/react';

import {CoverImage} from '@/components/shared/CoverImage';
import {bookDetailFallbacks} from '@/features/library/config/display';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import type {BookVolume, SelectableBook} from '../models/types';

interface BookDetailViewProps {
  book: SelectableBook;
  volumes: BookVolume[];
  onBack: () => void;
  onStartReading: () => void;
}

export function BookDetailView({
  book,
  volumes,
  onBack,
  onStartReading,
}: BookDetailViewProps) {
  return (
    <motion.div
      animate={{opacity: 1, scale: 1, y: 0}}
      className="space-y-12"
      exit={{opacity: 0, scale: 0.98, y: -15}}
      initial={{opacity: 0, scale: 0.98, y: 15}}
      transition={{duration: 0.3, ease: 'easeOut'}}
    >
      <div>
        <button
          className={`group mb-8 flex items-center gap-2 text-sm font-semibold transition-colors hover:text-fg-primary ${themeClasses.textSecondary}`}
          onClick={onBack}
          type="button"
        >
          <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
          {messages.common.back}
        </button>

        <div className="flex flex-col items-start gap-8 md:flex-row md:gap-12">
          <CoverImage
            cover={book.cover}
            imageClassName="aspect-[2/3] w-40 shrink-0 rounded-xl border border-border-subtle object-cover shadow-lg md:w-56"
            title={book.title}
          />

          <div className="flex-1 space-y-6">
            <div>
              <h1 className="mb-2 text-3xl font-bold tracking-tight text-fg-primary md:text-4xl">
                {book.title}
              </h1>
              <p className="text-lg font-medium text-accent">{book.author}</p>
            </div>

            <div className={`flex items-center gap-4 text-sm font-medium ${themeClasses.textSecondary}`}>
              <span className="flex items-center gap-1.5">
                <Heart className="h-4 w-4" />{' '}
                {'likes' in book && book.likes ? book.likes : bookDetailFallbacks.likes} {messages.book.likes}
              </span>
              <span className="flex items-center gap-1.5">
                <Eye className="h-4 w-4" />{' '}
                {'views' in book && book.views ? book.views : bookDetailFallbacks.views} {messages.book.views}
              </span>
              <span className="flex items-center gap-1.5">
                <BookOpen className="h-4 w-4" /> {bookDetailFallbacks.volumeCount} {messages.book.volumes}
              </span>
            </div>

            <p className={`max-w-2xl leading-relaxed ${themeClasses.textSecondary}`}>
              {book.description ??
                messages.book.defaultDescription}
            </p>

            <div className="flex gap-4 pt-2">
              <button
                className={`rounded-full px-8 py-3 text-sm font-semibold ${themeClasses.primaryButton}`}
                onClick={onStartReading}
                type="button"
              >
                {messages.book.startReading}
              </button>
              <button
                className={`rounded-full px-8 py-3 text-sm font-semibold ${themeClasses.secondaryButton}`}
                type="button"
              >
                {messages.book.addToLibrary}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-border-subtle pt-8">
        <h3 className="mb-6 text-lg font-bold text-fg-primary">{messages.book.allVolumes}</h3>
        <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-5">
          {volumes.map((volume, index) => (
            <motion.div
              key={volume.id}
              animate={{opacity: 1, y: 0}}
              className="group flex cursor-pointer flex-col gap-3"
              initial={{opacity: 0, y: 10}}
              transition={{duration: 0.3, delay: index * 0.05}}
            >
              <div className={`relative aspect-[2/3] overflow-hidden rounded-lg ${themeClasses.panel}`}>
                <img
                  alt={volume.title}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  referrerPolicy="no-referrer"
                  src={volume.cover}
                />

                <div className="absolute inset-0 flex items-center justify-center bg-overlay/20 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                  <button
                    className="transform rounded-full bg-surface px-4 py-2 text-xs font-bold text-fg-primary shadow-sm transition-all duration-300 hover:text-accent group-hover:translate-y-0"
                    onClick={onStartReading}
                    type="button"
                  >
                    {messages.common.read}
                  </button>
                </div>

                {volume.progress > 0 && (
                  <div className="absolute bottom-0 left-0 right-0 h-1 bg-overlay/40">
                    <div
                      className={volume.progress === 100 ? 'h-full bg-success-accent' : 'h-full bg-accent'}
                      style={{width: `${volume.progress}%`}}
                    />
                  </div>
                )}
              </div>

              <div className="flex flex-col px-1">
                <h4 className="text-sm font-semibold leading-snug text-fg-primary transition-colors group-hover:text-accent">
                  {volume.title}
                </h4>
                <p className={`mt-1 text-xs font-medium ${themeClasses.textSecondary}`}>
                  {volume.chapters} {messages.book.chapters}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
