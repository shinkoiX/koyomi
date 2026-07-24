import {ShieldCheck} from 'lucide-react';

import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

interface OidcLoginButtonProps {
  error: string;
  href: string;
}

export function OidcLoginButton({error, href}: OidcLoginButtonProps) {
  return (
    <div className="space-y-5">
      {error ? <p className="text-sm text-danger">{error}</p> : null}

      <a
        className={`flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold ${themeClasses.primaryButton}`}
        href={href}
      >
        <ShieldCheck className="h-5 w-5" />
        {messages.auth.signInWithUnifiedAuth}
      </a>
    </div>
  );
}
