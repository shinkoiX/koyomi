import {AuthLoginForm} from '@/features/auth/components/AuthLoginForm';
import {messages} from '@/i18n';
import {themeClasses} from '@/theme/tokens';

import type {useAuthViewModel} from '../hooks/useAuthViewModel';

interface AuthViewProps {
  viewModel: ReturnType<typeof useAuthViewModel>;
}

export function AuthView({viewModel}: AuthViewProps) {
  return (
    <div className={`${themeClasses.appShell} flex min-h-screen items-center justify-center px-6 py-10`}>
      <main className="w-full max-w-sm">
        <section>
          <div className="mb-12 flex flex-col items-center gap-4 text-center">
            <h1 className="text-5xl font-bold tracking-tight text-fg-primary">{messages.header.brand}</h1>
          </div>

          <AuthLoginForm
            formError={viewModel.formError}
            isPasswordVisible={viewModel.isPasswordVisible}
            isSubmitting={viewModel.isSubmitting}
            onPasswordChange={viewModel.setPassword}
            onSubmit={viewModel.signIn}
            onTogglePasswordVisibility={viewModel.togglePasswordVisibility}
            onUsernameChange={viewModel.setUsername}
            password={viewModel.password}
            passwordError={viewModel.errors.password}
            username={viewModel.username}
            usernameError={viewModel.errors.username}
          />
        </section>
      </main>
    </div>
  );
}
