import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

export function LoadingPanel() {
  return (
    <div className={`rounded-2xl p-10 text-center ${themeClasses.panel}`}>
      <p className={themeClasses.textSecondary}>{messages.common.loading}</p>
    </div>
  );
}

export function ErrorPanel({message, onRetry}: {message: string; onRetry: () => void}) {
  return (
    <div className={`space-y-4 rounded-2xl p-10 text-center ${themeClasses.panel}`}>
      <p className={themeClasses.textSecondary}>{message}</p>
      <button
        className={`rounded-full px-6 py-3 text-sm font-semibold ${themeClasses.primaryButton}`}
        onClick={onRetry}
        type="button"
      >
        {messages.common.retry}
      </button>
    </div>
  );
}

export function NotFoundRoute() {
  return (
    <div className={`rounded-2xl p-10 text-center ${themeClasses.panel}`}>
      <h1 className="text-2xl font-bold text-fg-primary">404</h1>
      <p className={`mt-3 ${themeClasses.textSecondary}`}>{messages.common.notFound}</p>
    </div>
  );
}
