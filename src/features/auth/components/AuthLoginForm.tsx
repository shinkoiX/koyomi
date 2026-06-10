import {Eye, EyeOff, Lock, User} from 'lucide-react';
import type {ReactNode} from 'react';

import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

interface AuthLoginFormProps {
  formError: string;
  isPasswordVisible: boolean;
  isSubmitting: boolean;
  onPasswordChange: (password: string) => void;
  onSubmit: () => void;
  onTogglePasswordVisibility: () => void;
  onUsernameChange: (username: string) => void;
  password: string;
  passwordError?: string;
  username: string;
  usernameError?: string;
}

export function AuthLoginForm({
  formError,
  isPasswordVisible,
  isSubmitting,
  onPasswordChange,
  onSubmit,
  onTogglePasswordVisibility,
  onUsernameChange,
  password,
  passwordError,
  username,
  usernameError,
}: AuthLoginFormProps) {
  return (
    <form
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className="space-y-6">
        <AuthTextField
          autoComplete="username"
          error={usernameError}
          icon={<User className="h-5 w-5" />}
          label={messages.auth.usernameLabel}
          onChange={onUsernameChange}
          placeholder={messages.auth.usernamePlaceholder}
          type="text"
          value={username}
        />

        <AuthTextField
          action={(
            <button
              aria-label={isPasswordVisible ? messages.auth.hidePassword : messages.auth.showPassword}
              className="rounded-full p-1.5 text-fg-tertiary transition-colors hover:bg-accent-soft hover:text-accent"
              onClick={onTogglePasswordVisibility}
              type="button"
            >
              {isPasswordVisible ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          )}
          autoComplete="current-password"
          error={passwordError}
          icon={<Lock className="h-5 w-5" />}
          label={messages.auth.passwordLabel}
          onChange={onPasswordChange}
          placeholder={messages.auth.passwordPlaceholder}
          type={isPasswordVisible ? 'text' : 'password'}
          value={password}
        />
      </div>

      {formError ? <p className="mt-5 text-sm text-danger">{formError}</p> : null}

      <button
        className={`mt-5 w-full rounded-xl px-5 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${themeClasses.primaryButton}`}
        disabled={isSubmitting}
        type="submit"
      >
        {isSubmitting ? messages.auth.signingIn : messages.auth.signIn}
      </button>
    </form>
  );
}

function AuthTextField({
  action,
  autoComplete,
  error,
  icon,
  label,
  onChange,
  placeholder,
  type,
  value,
}: {
  action?: ReactNode;
  autoComplete: string;
  error?: string;
  icon: ReactNode;
  label: string;
  onChange: (value: string) => void;
  placeholder: string;
  type: 'password' | 'text';
  value: string;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-fg-secondary">{label}</span>
      <span className="mt-2 flex min-h-12 items-center gap-3 rounded-xl border border-border-subtle bg-surface-muted px-4 text-fg-secondary transition-colors focus-within:border-accent focus-within:bg-surface focus-within:ring-2 focus-within:ring-accent">
        <span className="shrink-0 text-fg-tertiary">{icon}</span>
        <input
          autoComplete={autoComplete}
          className="min-w-0 flex-1 bg-transparent py-3 text-sm text-fg-primary outline-none placeholder:text-fg-tertiary"
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          type={type}
          value={value}
        />
        {action}
      </span>
      {error ? <span className="mt-2 block text-sm text-danger">{error}</span> : null}
    </label>
  );
}
